/* ============================================================
   香江文脉 · 「我的世界」：多人世界 + 动漫化贴图
   - 世界：8×8 街区网格，读牌解锁建筑，可存档/分享世界码
   - 动漫化：浏览器端图像风格化（色彩量化 + 线稿 + 暖调 + 暗角），零外部依赖
   - 后端：/api/auth/anon、/api/world、/api/world/:code、/api/ugc（见 server/world.js）
   ============================================================ */
window.HKI = window.HKI || {};

HKI.world = (function () {
  "use strict";

  var W = 8, H = 8;
  var ST = {
    grid: [],            // [ {t:'cha', x, y, tex?} ]
    base: null,          // server version for optimistic lock
    code: "",
    token: "",
    placed: 0,
    dirty: false,
    sel: null,           // selected building type
    ugc: [],
    busy: false
  };

  var TYPES = {
    chaacaanteng: { name: "茶餐廳", color: "#2FD3BE", icon: "丝" },
    dongpo: { name: "押", color: "#E3B75A", icon: "押" },
    siduo: { name: "士多", color: "#8FD6C8", icon: "士" },
    joengjyun: { name: "醬園", color: "#F2766B", icon: "醬" },
    loengcaa: { name: "涼茶", color: "#3FBFCF", icon: "涼" },
    hoimei: { name: "海味", color: "#C9A24A", icon: "海" },
    guli: { name: "咕喱", color: "#6B7F7C", icon: "咕" },
    daapaidong: { name: "大牌檔", color: "#A7E8DD", icon: "牌" }
  };

  function api() {
    var c = (window.HKI_SITE && window.HKI_SITE.worldApiUrl) || "";
    return c ? c.replace(/\/+$/, "") : "";
  }
  function ready() { return !!api(); }
  function tk() { try { return localStorage.getItem("hki_world_token") || ""; } catch (e) { return ""; } }
  function setTk(t) { try { localStorage.setItem("hki_world_token", t); } catch (e) {} }

  async function ensureToken() {
    var t = tk();
    if (t) { ST.token = t; return t; }
    var r = await fetch(api() + "/auth/anon", { method: "POST" });
    if (!r.ok) throw new Error("世界账号创建失败（" + r.status + "）");
    var j = await r.json();
    setTk(j.token); ST.token = j.token;
    return j.token;
  }
  function authHeaders() { return { "Content-Type": "application/json", "Authorization": "Bearer " + (ST.token || tk()) }; }

  /* ---------------- 解锁规则：读牌/走站越多，可建越多 ---------------- */
  function unlocked() {
    var d = null;
    try { d = JSON.parse(localStorage.getItem("hki_passport_v1") || "null"); } catch (e) {}
    var out = [];
    if (!d) return out;
    var signText = (d.signs || []).map(function (s) { return typeof s === "string" ? s : s.text; });
    (HKI.signs || []).forEach(function (s) {
      if (signText.indexOf(s.text) >= 0 && TYPES[s.id]) out.push(s.id);
    });
    return out;
  }

  /* ---------------- 本地世界（离线也能画） ---------------- */
  var LS = "hki_world_v1";
  function loadLocal() {
    try { var o = JSON.parse(localStorage.getItem(LS) || "null"); if (o && o.grid) { ST.grid = o.grid; ST.code = o.code || ""; ST.base = o.base || null; } } catch (e) {}
    if (!ST.grid.length) buildDefault();
  }
  function saveLocal() {
    try { localStorage.setItem(LS, JSON.stringify({ grid: ST.grid, code: ST.code, base: ST.base })); } catch (e) {}
  }
  function buildDefault() {
    ST.grid = [];
    // 用已读过的牌匾放初始建筑
    var un = unlocked();
    var pool = un.length ? un : ["chaacaanteng"];
    for (var i = 0; i < Math.min(pool.length, 6); i++) {
      ST.grid.push({ t: pool[i], x: 2 + (i % 3), y: 3 + Math.floor(i / 3) });
    }
  }

  /* ---------------- 绘制 ---------------- */
  var cv, ctx, DPR = 1;
  function initCanvas() {
    cv = document.getElementById("worldCanvas");
    if (!cv) return;
    DPR = window.devicePixelRatio || 1;
    var box = cv.parentElement.getBoundingClientRect();
    var w = Math.max(320, box.width), h = Math.round(w * 0.62);
    cv.style.height = h + "px";
    cv.width = Math.round(w * DPR); cv.height = Math.round(h * DPR);
    ctx = cv.getContext("2d");
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    draw();
  }

  function tileRect(x, y, w, h) {
    var pad = 10, tw = (w - pad * (W + 1)) / W, th = (h - pad * (H + 1)) / H;
    return { x: pad + x * (tw + pad), y: pad + y * (th + pad), w: tw, h: th };
  }

  function draw() {
    if (!ctx) return;
    var w = cv.width / DPR, h = cv.height / DPR;
    ctx.clearRect(0, 0, w, h);
    // 天空
    var sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#0B1826"); sky.addColorStop(1, "#081019");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    // 网格
    var pad = 10;
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var r = tileRect(x, y, w, h);
      ctx.fillStyle = (x + y) % 2 ? "rgba(47,211,190,.05)" : "rgba(255,255,255,.03)";
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = "rgba(47,211,190,.10)"; ctx.lineWidth = 1;
      ctx.strokeRect(r.x, r.y, r.w, r.h);
    }
    // 建筑
    ST.grid.forEach(function (b) {
      var r = tileRect(b.x, b.y, w, h);
      var t = TYPES[b.t] || { name: "?", color: "#2FD3BE", icon: "?" };
      var bh = r.h * (0.62 + (b.t === "cheng" ? 0.2 : 0));
      var bx = r.x + r.w * 0.1, bw = r.w * 0.8, by = r.y + r.h - bh - 2;
      var g = ctx.createLinearGradient(0, by, 0, by + bh);
      g.addColorStop(0, t.color + "CC"); g.addColorStop(1, t.color + "22");
      ctx.fillStyle = g;
      ctx.beginPath();
      roundRect(ctx, bx, by, bw, bh, 6);
      ctx.fill();
      ctx.strokeStyle = t.color; ctx.lineWidth = 1.2; ctx.stroke();
      // 贴图（动漫化）
      if (b.tex) {
        var im = getTex(b.tex);
        if (im && im.complete) {
          ctx.save(); roundRect(ctx, bx, by, bw, bh, 6); ctx.clip();
          var scale = Math.max(bw / im.width, bh / im.height);
          ctx.drawImage(im, bx + (bw - im.width * scale) / 2, by + (bh - im.height * scale) / 2, im.width * scale, im.height * scale);
          ctx.restore();
        }
      }
      // 门牌字
      ctx.fillStyle = "#EAF0EE"; ctx.font = "600 " + Math.max(10, r.w * 0.16) + "px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(t.icon, r.x + r.w / 2, r.y + r.h * 0.22);
    });
    ctx.textAlign = "left";
  }
  function roundRect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  var _texCache = {};
  function getTex(dataUrl) {
    if (!_texCache[dataUrl]) { var im = new Image(); im.src = dataUrl; _texCache[dataUrl] = im; }
    return _texCache[dataUrl];
  }

  /* ---------------- 交互：放置 / 选择 ---------------- */
  function onClick(e) {
    var r = cv.getBoundingClientRect();
    var px = e.clientX - r.left, py = e.clientY - r.top;
    var w = cv.width / DPR, h = cv.height / DPR;
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var t = tileRect(x, y, w, h);
      if (px > t.x && px < t.x + t.w && py > t.y && py < t.y + t.h) return placeAt(x, y);
    }
  }
  function placeAt(x, y) {
    var un = unlocked();
    var type = ST.sel || (un[0] || "chaacaanteng");
    if (ST.sel && un.indexOf(ST.sel) < 0) { toast("先在「读招牌」里读到这块牌，才能建它"); return; }
    var exist = ST.grid.filter(function (b) { return b.x === x && b.y === y; })[0];
    if (exist) { // 点击已有建筑 = 卸下
      ST.grid = ST.grid.filter(function (b) { return b !== exist; });
    } else {
      ST.grid.push({ t: type, x: x, y: y });
      ST.placed++;
    }
    ST.dirty = true; saveLocal(); draw(); renderUnlocks();
  }

  function renderUnlocks() {
    var box = document.getElementById("worldPalette");
    if (!box) return;
    var un = unlocked();
    var all = Object.keys(TYPES);
    box.innerHTML = all.map(function (k) {
      var t = TYPES[k], has = un.indexOf(k) >= 0;
      return '<button class="wt' + (ST.sel === k ? " on" : "") + (has ? "" : " off") + '" data-k="' + k + '">' +
        '<span style="background:' + t.color + '"></span>' + t.name + (has ? "" : '<i>未解锁</i>') + "</button>";
    }).join("");
    box.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-k]"); if (!b) return;
      var k = b.getAttribute("data-k");
      if (unlocked().indexOf(k) < 0) { toast("在「读招牌」读到「" + TYPES[k].name + "」即可解锁"); return; }
      ST.sel = (ST.sel === k ? null : k);
      renderUnlocks();
    }, { once: true });
  }

  /* ---------------- 动漫化：色彩量化 + 线稿 + 暖调 + 暗角 ---------------- */
  function stylize(srcDataUrl, opts) {
    opts = opts || {};
    var levels = opts.levels || 6, edge = opts.edge === false ? 0 : 1;
    return new Promise(function (resolve, reject) {
      var im = new Image();
      im.onload = function () {
        var max = 1200;
        var sc = Math.min(1, max / Math.max(im.width, im.height));
        var w = Math.round(im.width * sc), h = Math.round(im.height * sc);
        var c = document.createElement("canvas"); c.width = w; c.height = h;
        var g = c.getContext("2d");
        g.drawImage(im, 0, 0, w, h);
        var d = g.getImageData(0, 0, w, h), p = d.data;
        var gray = new Float32Array(w * h);
        var step = 255 / (levels - 1);
        for (var i = 0, k = 0; i < p.length; i += 4, k++) {
          // 暖调整体
          p[i] = Math.min(255, p[i] * 1.06 + 8);
          p[i + 1] = Math.min(255, p[i + 1] * 0.98 + 4);
          p[i + 2] = Math.min(255, p[i + 2] * 0.9 + 2);
          // 色彩量化（动画赛璐璐感）
          p[i] = Math.round(Math.round(p[i] / step) * step);
          p[i + 1] = Math.round(Math.round(p[i + 1] / step) * step);
          p[i + 2] = Math.round(Math.round(p[i + 2] / step) * step);
          gray[k] = (p[i] * .299 + p[i + 1] * .587 + p[i + 2] * .114);
        }
        if (edge) {
          for (var y = 1; y < h - 1; y++) for (var x = 1; x < w - 1; x++) {
            var i2 = (y * w + x) * 4, k2 = y * w + x;
            var gx = gray[k2 + 1] - gray[k2 - 1] + gray[k2 + w + 1] - gray[k2 - w - 1];
            var gy = gray[k2 + w] - gray[k2 - w] + gray[k2 + w + 1] - gray[k2 + w - 1];
            var mag = Math.abs(gx) + Math.abs(gy);
            if (mag > 60) { p[i2] = p[i2] * .25 + 12; p[i2 + 1] = p[i2 + 1] * .25 + 14; p[i2 + 2] = p[i2 + 2] * .25 + 20; }
          }
        }
        // 暗角
        var vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .35, w / 2, h / 2, Math.max(w, h) * .75);
        vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(4,10,16,.42)");
        g.putImageData(d, 0, 0);
        g.fillStyle = vg; g.fillRect(0, 0, w, h);
        resolve({ dataUrl: c.toDataURL("image/jpeg", .86), w: w, h: h });
      };
      im.onerror = function () { reject(new Error("图片读取失败")); };
      im.src = srcDataUrl;
    });
  }

  /* ---------------- 与服务器同步 ---------------- */
  async function syncSave() {
    if (!ready()) return toast("世界服务未配置（site.config.worldApiUrl）");
    if (ST.busy) return;
    ST.busy = true;
    try {
      await ensureToken();
      var r = await fetch(api() + "/world", {
        method: "POST", headers: authHeaders(),
        body: JSON.stringify({ base: ST.base, world: { grid: ST.grid, name: worldName(), ts: Date.now() } })
      });
      if (r.status === 409) {
        var j = await r.json();
        ST.base = j.v;
        ST.grid = (j.world && j.world.grid) || ST.grid;
        saveLocal(); draw();
        toast("检测到另一台设备的更新，已合并最新世界");
        return;
      }
      if (!r.ok) throw new Error("保存失败 " + r.status);
      var ok = await r.json();
      ST.base = ok.v; ST.code = ok.code; saveLocal();
      renderCode();
      toast("世界已保存 · 世界码 " + ok.code);
    } catch (e) { toast(e.message || "保存失败"); }
    finally { ST.busy = false; }
  }

  async function syncLoadByCode(code) {
    if (!ready()) return toast("世界服务未配置");
    try {
      var r = await fetch(api() + "/world/" + encodeURIComponent(code));
      if (!r.ok) throw new Error("找不到这个世界码");
      var j = await r.json();
      if (!confirm("载入世界 " + code + "？当前本地世界会被替换（不可撤销）")) return;
      ST.grid = (j.world && j.world.grid) || [];
      ST.code = code; ST.base = null;
      saveLocal(); draw(); renderUnlocks(); toast("已载入世界 " + code);
    } catch (e) { toast(e.message || "载入失败"); }
  }

  async function loadUgc() {
    var box = document.getElementById("ugcWall");
    if (!box || !ready()) return;
    try {
      var r = await fetch(api() + "/ugc?limit=12");
      var j = await r.json();
      ST.ugc = j.items || [];
      box.innerHTML = ST.ugc.length
        ? ST.ugc.map(function (it) {
            return '<figure class="ugc-item"><img src="' + it.data + '" alt=""><figcaption>' +
              (it.title ? esc(it.title) : "未命名") + (it.tag ? " · " + esc(it.tag) : "") + "</figcaption></figure>";
          }).join("")
        : '<p class="muted">还没有人上传作品——做一张自己的动漫化香港，第一个挂上去。</p>';
    } catch (e) { box.innerHTML = '<p class="muted">图库暂时不可用</p>'; }
  }
  async function uploadUgc(dataUrl, title, tag) {
    if (!ready()) return toast("世界服务未配置");
    try {
      await ensureToken();
      var r = await fetch(api() + "/ugc", { method: "POST", headers: authHeaders(), body: JSON.stringify({ data: dataUrl, title: title, tag: tag }) });
      if (!r.ok) throw new Error("上传失败 " + r.status);
      toast("已上传到世界图库");
      loadUgc();
    } catch (e) { toast(e.message || "上传失败"); }
  }

  /* ---------------- 视图生命周期 ---------------- */
  function worldName() {
    var d = null; try { d = JSON.parse(localStorage.getItem("hki_passport_v1") || "null"); } catch (e) {}
    var n = d && d.signs ? d.signs.length : 0;
    return "我的香江 · " + n + " 个语义节点";
  }
  function renderCode() {
    var el = document.getElementById("worldCode");
    if (!el) return;
    el.innerHTML = ST.code
      ? '世界码 <b>' + ST.code + '</b> <button class="btn small" onclick="navigator.clipboard.writeText(\'' + ST.code + '\').then(function(){HKI.world.toast(\'已复制世界码\')})">复制</button>'
      : '<span class="muted">保存后生成世界码，可分享给他人参观</span>';
  }
  function mount() {
    if (!cv) { loadLocal(); initCanvas(); cv && cv.addEventListener("click", onClick); }
    else { initCanvas(); }
    renderUnlocks(); renderCode(); loadUgc();
    bindUpload();
  }
  function bindUpload() {
    var inp = document.getElementById("worldUpload");
    if (!inp || inp.dataset.bound) return;
    inp.dataset.bound = "1";
    inp.addEventListener("change", function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      var fr = new FileReader();
      fr.onload = async function () {
        var before = document.getElementById("stylizePreview");
        before.innerHTML = '<span class="muted">处理中…</span>';
        try {
          var out = await stylize(String(fr.result));
          window.__lastStylized = out.dataUrl;
          before.innerHTML = '<img src="' + out.dataUrl + '"><span class="muted">' + out.w + '×' + out.h + '</span>';
          toast("动漫化完成：可下载、上传图库，或作为建筑贴图");
        } catch (e) { before.innerHTML = '<span class="muted">' + esc(e.message) + "</span>"; }
      };
      fr.readAsDataURL(f);
    });
  }

  function toast(m) { if (HKI.ui && HKI.ui.toast) HKI.ui.toast(m); else console.log(m); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }

  /* ---------------- 对外 ---------------- */
  return {
    mount: mount, draw: draw, stylize: stylize, syncSave: syncSave, syncLoadByCode: syncLoadByCode,
    uploadUgc: function (title, tag) { if (!window.__lastStylized) return toast("先上传一张图片完成动漫化"); uploadUgc(window.__lastStylized, title || "我的香江", tag); },
    download: function () { var d = window.__lastStylized; if (!d) return toast("先做一张动漫化图"); var a = document.createElement("a"); a.href = d; a.download = "hk-imprint-anime.jpg"; a.click(); },
    applyTexture: function (x, y) {
      if (!window.__lastStylized) return toast("先做一张动漫化图");
      var want = ST.sel || (unlocked()[0] || "chaacaanteng");
      ST.grid.push({ t: want, x: x, y: y, tex: window.__lastStylized }); ST.dirty = true; saveLocal(); draw();
      toast("已作为建筑贴图放置");
    },
    toast: toast, state: ST, types: TYPES, unlocked: unlocked, ready: ready, api: api, loadUgc: loadUgc
  };
})();
