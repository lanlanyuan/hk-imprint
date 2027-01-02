/* ============================================================
   香江文脉 · 应用逻辑 v1.1（原生 JS，无依赖）
   新增：真实 OCR 多目标 / 招牌墙 / LLM 人格对话 / 设置 / 离线包
   ============================================================ */
(function () {
  "use strict";

  var PASS_KEY = "hki_passport_v1";
  var WALL_KEY = "hki_collected_v1";

  var state = {
    view: "home", sign: null, layer: "literal", source: "human",
    camStream: null, captured: null, targets: [], selected: null,
    agent: null, history: [], busy: false, offline: !navigator.onLine,
    wallFilter: { era: "全部", industry: "全部", font: "全部" }
  };

  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var norm = function (s) { return String(s || "").replace(/[\s·・,，。.!！?？]/g, "").toLowerCase(); };

  /* ---------------- 存储 ---------------- */
  function readPass() {
    try {
      var o = JSON.parse(localStorage.getItem(PASS_KEY) || "null");
      if (!o || typeof o !== "object") return { signs: [], stations: [], words: [] };
      o.signs = (o.signs || []).map(function (s) { return typeof s === "string" ? { text: s } : s; });
      o.stations = o.stations || []; o.words = o.words || [];
      return o;
    } catch (e) { return { signs: [], stations: [], words: [] }; }
  }
  function writePass(o) { try { localStorage.setItem(PASS_KEY, JSON.stringify(o)); } catch (e) {} renderPassport(); }

  function readWall() {
    try { var a = JSON.parse(localStorage.getItem(WALL_KEY) || "[]"); return Array.isArray(a) ? a : []; }
    catch (e) { return []; }
  }
  function writeWall(a) { try { localStorage.setItem(WALL_KEY, JSON.stringify(a.slice(-60))); } catch (e) {} }

  /* ---------------- 护照 ---------------- */
  var passport = {
    addSign: function (sign) {
      var d = readPass();
      if (!d.signs.some(function (x) { return x.text === sign.text; })) {
        d.signs.push({ text: sign.text, jyut: sign.jyut || "", source: state.source });
        if (sign.jyut && d.words.indexOf(sign.jyut) < 0) d.words.push(sign.jyut);
        writePass(d);
        toast("已盖进学习护照：" + sign.text + (state.source === "ai" ? "（AI 生成条目）" : "") + "（+词 " + (sign.jyut || "—") + "）");
      } else { toast("「" + sign.text + "」已经在你的护照里了"); }
    },
    completeStation: function (idx) {
      var d = readPass();
      if (d.stations.indexOf(idx) < 0) { d.stations.push(idx); writePass(d); toast("完成：" + HKI.route[idx].name + " ✓"); }
    }
  };

  function renderPassport() {
    var d = readPass();
    var total = HKI.signs.length + HKI.route.length;
    var got = d.signs.length + d.stations.length;
    var pct = Math.round(got / total * 100);
    var bar = $("passBar"); if (bar) bar.style.width = Math.min(100, pct) + "%";
    if ($("passPct")) $("passPct").textContent = pct + "% · 已收集 " + got + " / " + total;
    if ($("passDate")) $("passDate").textContent = "今日 " + new Date().toLocaleDateString("zh-CN") + " · 离港时自动成册";
    var st = $("stamps");
    if (st) st.innerHTML = HKI.route.map(function (r, i) {
      var on = d.stations.indexOf(i) >= 0;
      return '<div class="stamp' + (on ? " on" : "") + '">' + (on ? esc(r.no) : "·") + "</div>";
    }).join("");
    if ($("listSigns")) {
      $("listSigns").innerHTML = d.signs.length
        ? d.signs.map(function (s) { return '<span class="chip">' + esc(s.text) + (s.source === "ai" ? " ·AI" : "") + "</span>"; }).join("")
        : '<span class="empty">还没有读过的招牌——去「读招牌」盖第一个章。</span>';
      $("cSigns").textContent = "· " + d.signs.length + " 块";
    }
    if ($("listStations")) {
      var done = d.stations.slice().sort(function (a, b) { return a - b; });
      $("listStations").innerHTML = done.length
        ? done.map(function (i) { return '<span class="chip gold">' + esc(HKI.route[i].no) + " " + esc(HKI.route[i].name) + "</span>"; }).join("")
        : '<span class="empty">还没有走完任何一站——去「上环一线」开始。</span>';
      $("cStations").textContent = "· " + done.length + " / " + HKI.route.length;
    }
    if ($("listWords")) {
      $("listWords").innerHTML = d.words.length
        ? d.words.map(function (w) { return '<span class="chip rose">' + esc(w) + "</span>"; }).join("")
        : '<span class="empty">读招牌时会自动收入粤音。</span>';
      $("cWords").textContent = "· " + d.words.length + " 个";
    }
  }

  /* ---------------- 导航 ---------------- */
  var VIEWS = [["home", "首页"], ["sign", "读招牌"], ["wall", "招牌墙"], ["route", "上环一线"],
               ["agents", "城市伙伴"], ["world", "我的世界"], ["time", "前世今生"], ["pass", "学习护照"],
               ["biz", "商业方案"], ["dash", "学习看板"], ["about", "关于"]];
  var VIEW_KEY = {
    home: "nav.home", sign: "nav.sign", wall: "nav.wall", route: "nav.route", agents: "nav.agents",
    world: "nav.world",
    time: "nav.time", pass: "nav.pass", biz: "nav.biz", dash: "nav.dash", about: "nav.about"
  };
  function navLabel(v) {
    if (window.HKI && HKI.i18n) return HKI.i18n.t(VIEW_KEY[v] || ("nav." + v));
    var hit = VIEWS.filter(function (x) { return x[0] === v; })[0];
    return hit ? hit[1] : v;
  }

  var ui = {
    go: function (v) {
      state.view = v;
      VIEWS.forEach(function (x) { var el = $("v-" + x[0]); if (el) el.classList.toggle("active", x[0] === v); });
      document.querySelectorAll("#nav button").forEach(function (b) { b.classList.toggle("active", b.getAttribute("data-v") === v); });
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (v === "pass") renderPassport();
      if (v === "wall") renderWall();
      if (v === "dash") drawDashboard();
      if (v === "biz") drawBusiness();
      if (v === "world" && window.HKI.world) HKI.world.mount();
      revealScan();
      try { if (("#" + v) !== location.hash) history.replaceState(null, "", "#" + v); } catch (e) {}
    },
    openDrawer: function (id) { openAgent(id); },
    closeDrawer: function () { $("drawer").classList.remove("show"); },
    exportPassport: exportPassport,
    resetPassport: resetPassport,
    refreshNav: function () {
      var nav = $("nav"); if (!nav) return;
      nav.querySelectorAll("button[data-v]").forEach(function (b) { b.textContent = navLabel(b.getAttribute("data-v")); });
    },
    toast: function (m) { toast(m); },
    demoSign: function (text) {
      var s = HKI.signs.filter(function (x) { return x.text === text; })[0];
      if (s) { showCard(s, "human"); return true; }
      return false;
    }
  };
  window.HKI.ui = ui;

  function toast(msg) {
    var t = $("toast"); if (!t) return;
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove("show"); }, 2600);
  }
  var T = toast;

  /* ---------------- 模型状态 ---------------- */
  function refreshModelState() {
    var ready = window.HKI.api && HKI.api.ready();
    var pill = $("aiStatus");
    if (pill) {
      pill.classList.toggle("on", !!ready && !state.offline);
      pill.classList.toggle("off", !ready || state.offline);
      pill.innerHTML = '<span class="dot"></span>' + (state.offline ? "离线" : (ready ? "模型已接通" : "配置模型"));
    }
    var hero = $("heroNote");
    if (hero) {
      var c = window.HKI.api ? HKI.api.cfg() : {};
      hero.innerHTML = c.proxyUrl
        ? "已接入服务端代理 <b>" + esc(c.proxyUrl) + "</b>：真实 OCR 与人格对话可用，密钥留在服务器。"
        : (ready
          ? "已检测到模型密钥：<b>真实 OCR 与人格对话可用</b>，可直接对着香港街头的招牌按快门。"
          : "当前为<b>样本库模式</b>：点右上角「⚙ 模型」填入密钥（或服务端代理）后，可开启真实 OCR 与十二位伙伴的真模型对话；<b>离线识别（端侧）</b>与<b>跟读纠音</b>无需密钥即可用。");
    }
    var btn = $("btnOcr");
    if (btn) btn.disabled = state.offline;
    var mode = $("dMode");
    if (mode) {
      mode.textContent = ready ? "模型" : "规则";
      mode.classList.toggle("live", !!ready);
    }
    $("offlineBar").classList.toggle("show", state.offline);
  }

  /* ================================================================
     读招牌：真实 OCR 多目标
     ================================================================ */
  function camEl() { return $("cam"); }

  function stopCam() {
    if (state.camStream) { state.camStream.getTracks().forEach(function (t) { t.stop(); }); state.camStream = null; }
    var v = $("view");
    if (v) { v.srcObject = null; v.style.display = "none"; }
    var snap = $("snapshot");
    if (snap) { snap.style.display = "none"; snap.src = ""; }
    $("camHint").style.display = "block";
    $("frame").style.display = "none";
    $("targets").style.display = "none";
    state.captured = null; state.targets = []; state.selected = null;
  }

  function startCam() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast("此环境不支持相机（需 https 或 localhost）"); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1600 } }, audio: false })
      .then(function (stream) {
        state.camStream = stream;
        var v = $("view"); v.srcObject = stream; v.style.display = "block";
        $("camHint").style.display = "none";
        $("frame").style.display = "block";
        $("targets").style.display = "none";
        var snap = $("snapshot"); snap.style.display = "none";
      })
      .catch(function (err) {
        toast("相机不可用：" + (err && err.name ? err.name : "未知") + "，可改用样本点读");
      });
  }

  function captureFrame() {
    var v = $("view"), box = camEl();
    if (!v || !v.videoWidth) return null;
    var r = box.getBoundingClientRect();
    var aspect = r.height / Math.max(1, r.width);
    var W = 1024, H = Math.round(W * aspect);
    var c = document.createElement("canvas");
    c.width = W; c.height = H;
    var g = c.getContext("2d");
    // 中心裁切，保证与 cover 显示一致
    var vw = v.videoWidth, vh = v.videoHeight, want = W / H;
    var sw = vw, sh = vh;
    if (vw / vh > want) { sw = vh * want; } else { sh = vw / want; }
    var sx = (vw - sw) / 2, sy = (vh - sh) / 2;
    g.drawImage(v, sx, sy, sw, sh, 0, 0, W, H);
    return c.toDataURL("image/jpeg", 0.82);
  }

  function showOcrStatus(text, sticky) {
    var el = $("ocrStatus"); if (!el) return;
    el.textContent = text; el.classList.add("show");
    clearTimeout(showOcrStatus._t);
    if (!sticky) showOcrStatus._t = setTimeout(function () { el.classList.remove("show"); }, 2600);
  }

  function localMatch(text) {
    var t = norm(text);
    return HKI.signs.filter(function (s) {
      return norm(s.text) === t || (s.raw && norm(s.raw) === t) || t.indexOf(norm(s.text)) === 0;
    })[0] || null;
  }

  function boxStyle(b) {
    return "left:" + (b.x / 10) + "%;top:" + (b.y / 10) + "%;width:" + (b.w / 10) + "%;height:" + (b.h / 10) + "%;";
  }

  function renderTargets() {
    var wrap = $("targets");
    if (!state.targets.length) { wrap.style.display = "none"; return; }
    wrap.style.display = "block";
    wrap.innerHTML = state.targets.map(function (t, i) {
      return '<div class="tg' + (state.selected === i ? " on" : "") + '" data-i="' + i + '" style="' + boxStyle(t.box) + '">' +
        "<b>" + (i + 1) + "</b><em>" + esc(t.text) + (t.conf ? " · " + Math.round(t.conf * 100) + "%" : "") + "</em></div>";
    }).join("");
  }

  function aiSignObject(text, extra) {
    extra = extra || {};
    return {
      id: "ai_" + Date.now(), text: text, sub: "OCR 识别 · 未收录 · AI 生成",
      layers: extra.layers || { literal: "正在生成释义…", etym: "", hist: "" },
      yue: extra.yue || text, jyut: extra.jyut || "", conf: extra.conf || "mid",
      source: extra.source || "AI 生成 · 未经核验"
    };
  }

  function showCard(sign, source) {
    state.sign = sign; state.source = source || (sign.source && sign.source.indexOf("AI") === 0 ? "ai" : "human");
    state.layer = "literal";
    $("result").classList.add("show");
    $("rText").textContent = sign.text;
    $("rMeta").textContent = sign.sub;
    $("rWhy").style.display = "none";
    document.querySelectorAll("#tabs button").forEach(function (b, i) { b.classList.toggle("on", i === 0); });
    $("rLayer").textContent = sign.layers.literal || "—";
    var conf = sign.conf === "high" ? "high" : "mid";
    var confText = sign.conf === "high" ? "高 · 经核验" : (sign.conf === "low" ? "低 · 仅作线索" : "中 · 依档案推断");
    var badge = state.source === "ai"
      ? '<span class="ai-badge ai">AI 生成 · 未经核验</span>'
      : '<span class="ai-badge human">人工核验 · 事实卡</span>';
    $("rConf").innerHTML = '<span class="dot ' + conf + '"></span>' + esc(confText) + "　·　来源：" +
      esc(sign.source || "—") + badge;
    if (state.view !== "sign") ui.go("sign");
  }

  function captureShow(dataUrl) {
    var snap = $("snapshot");
    snap.src = dataUrl; snap.style.display = "block";
    $("view").style.display = "none";
    $("frame").style.display = "none";
    $("targets").style.display = "none";
    return snap;
  }

  /* 统一识别管线：模型 / 端侧 共用；支持传入裁切后的图 */
  async function performOcr(dataUrl, mode) {
    if (state.busy) return;
    if (!dataUrl) { T("还没拿到画面：先点「开启相机」并让招牌进入取景框"); return; }
    state.ocrMode = mode || "model";
    captureShow(dataUrl);
    camEl().classList.add("scanning");
    showOcrStatus(mode === "tess" ? "端侧引擎启动中…" : "正在识别画面里的招牌…", true);
    state.busy = true;
    try {
      var list;
      if (mode === "tess") {
        if (!window.HKI.tess) throw new Error("端侧引擎未加载");
        HKI.tess.onStatus(function (m) { showOcrStatus(m, true); });
        var res = await HKI.tess.ocr(dataUrl);
        camEl().classList.remove("scanning");
        if (!res.targets.length) {
          showOcrStatus("端侧没找到文字");
          T("端侧没识别到文字：靠近一点、正对招牌，或先框选区域再识别");
          return;
        }
        list = res.targets;
        showOcrStatus("端侧识别完成：" + list.length + " 块 · " + res.ms + "ms");
      } else {
        if (!window.HKI.api || !HKI.api.ready()) {
          camEl().classList.remove("scanning");
          T("未配置密钥或代理：改用样本库演示（或使用「离线识别（端侧）」）");
          if (!state.sign) {
            setTimeout(function () {
              showCard(HKI.signs[Math.floor(Math.random() * HKI.signs.length)], "human");
            }, 700);
          }
          return;
        }
        list = await HKI.api.ocr(dataUrl);
        camEl().classList.remove("scanning");
        if (!list.length) {
          showOcrStatus("没找到可辨认的招牌");
          T("没找到招牌：靠近一点、避开反光，或先框选区域再识别");
          return;
        }
        showOcrStatus(list.length > 1 ? "找到 " + list.length + " 块招牌，请点选" : "识别完成：" + list[0].text);
      }
      state.targets = list;
      state.selected = list.length === 1 ? 0 : null;
      renderTargets();
      if (list.length === 1) await pickTarget(0);
    } catch (e) {
      camEl().classList.remove("scanning");
      showOcrStatus("识别失败");
      T((e && e.message) || "识别失败");
    } finally {
      camEl().classList.remove("scanning");
      state.busy = false;
    }
  }

  function doOcr() { performOcr(captureFrame(), "model"); }
  function doLocalOcr() { performOcr(captureFrame(), "tess"); }

  /* ---------------- ⑤ 手动框选：弱光/斜拍时先框住招牌 ---------------- */
  var SEL = { on: false, rect: null, dragging: false, start: null, src: "" };

  function pctOf(ev, el) {
    var r = el.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(100, (ev.clientX - r.left) / r.width * 100)),
      y: Math.max(0, Math.min(100, (ev.clientY - r.top) / r.height * 100))
    };
  }
  function showSel(rect) {
    var b = $("selBox");
    b.style.display = "block";
    b.style.left = rect.x + "%"; b.style.top = rect.y + "%";
    b.style.width = rect.w + "%"; b.style.height = rect.h + "%";
  }
  function areaStart() {
    var snap = $("snapshot");
    if (!state.camStream && (!snap.src || !snap.style.display || snap.style.display === "none")) {
      T("先开启相机（或先识别一张照片）再框选"); return;
    }
    if ($("view").style.display !== "none") {
      var d = captureFrame();
      if (!d) { T("拿不到画面"); return; }
      captureShow(d);
    }
    SEL.on = true; SEL.rect = null; SEL.dragging = false;
    SEL.src = snap.src;
    $("selHint").style.display = "block";
    $("cropBar").style.display = "none";
    $("selBox").style.display = "none";
    $("targets").style.display = "none";
  }
  function areaCancel() {
    SEL.on = false; SEL.dragging = false; SEL.rect = null;
    ["selHint", "selBox", "cropBar"].forEach(function (id) { var el = $(id); if (el) el.style.display = "none"; });
  }
  function areaApply(mode) {
    var rect = SEL.rect;
    if (!rect || rect.w < 3 || rect.h < 3) { T("框太小了，重新框一次"); return; }
    var src = SEL.src;
    var img = new Image();
    img.onload = function () {
      var c = document.createElement("canvas");
      var x = rect.x / 100 * img.naturalWidth, y = rect.y / 100 * img.naturalHeight;
      var w = rect.w / 100 * img.naturalWidth, h = rect.h / 100 * img.naturalHeight;
      c.width = Math.max(32, Math.round(w)); c.height = Math.max(32, Math.round(h));
      var g = c.getContext("2d");
      g.drawImage(img, x, y, w, h, 0, 0, c.width, c.height);
      var url = c.toDataURL("image/jpeg", 0.85);
      areaCancel();
      $("targets").innerHTML = ""; $("targets").style.display = "none";
      performOcr(url, mode);
    };
    img.onerror = function () { T("裁切失败，请重框"); };
    img.src = src;
  }
  function bindArea() {
    if (!$("btnArea")) return;
    $("btnArea").addEventListener("click", areaStart);
    $("btnCancelArea").addEventListener("click", areaCancel);
    $("btnCropReset").addEventListener("click", function () { areaCancel(); areaStart(); });
    $("btnCropModel").addEventListener("click", function () { areaApply("model"); });
    $("btnCropTess").addEventListener("click", function () { areaApply("tess"); });

    var snap = $("snapshot");
    snap.addEventListener("pointerdown", function (e) {
      if (!SEL.on) return;
      try { snap.setPointerCapture(e.pointerId); } catch (_) {}
      var p = pctOf(e, snap);
      SEL.dragging = true; SEL.start = p;
      SEL.rect = { x: p.x, y: p.y, w: 0, h: 0 };
      $("cropBar").style.display = "none";
      showSel(SEL.rect);
      e.preventDefault();
    });
    snap.addEventListener("pointermove", function (e) {
      if (!SEL.on || !SEL.dragging) return;
      var p = pctOf(e, snap), s = SEL.start;
      SEL.rect = { x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) };
      showSel(SEL.rect);
    });
    function endDrag() {
      if (!SEL.on || !SEL.dragging) return;
      SEL.dragging = false;
      if (!SEL.rect || SEL.rect.w < 3 || SEL.rect.h < 3) { $("selBox").style.display = "none"; return; }
      $("selHint").style.display = "none";
      $("cropBar").style.display = "flex";
    }
    snap.addEventListener("pointerup", endDrag);
    snap.addEventListener("pointercancel", function () { SEL.dragging = false; });
  }

  async function pickTarget(i) {
    var t = state.targets[i];
    if (!t) return;
    state.selected = i; renderTargets();
    var hit = localMatch(t.text);
    if (hit) { showCard(hit, "human"); showOcrStatus("命中本地牌匾库：" + hit.text); return; }

    var sign = aiSignObject(t.text);
    if (!window.HKI.api || !HKI.api.ready()) {
      sign.layers = {
        literal: "端侧已识别出这三个字。当前没有接入模型（离线或未配置），因此不给释义——诚实比漂亮更重要。",
        etym: "语源需要模型或人工档案库支持。你可以先把它收进手记，回到有网的地方再读一次。",
        hist: "这条街的故事同样需要联网；或者打开「上环一线」，那里有已经写好的街区讲稿。"
      };
      sign.sub = "端侧识别 · 未收录 · 释义待联网";
      showCard(sign, "ai");
      showOcrStatus("端侧识别完成（离线模式）");
      addToWall(sign, { era: "未定", industry: "未定", font: "未定" }, true);
      return;
    }
    showCard(sign, "ai");
    showOcrStatus("未收录招牌，正在生成三层释义…");
    try {
      var ex = await HKI.api.explain(t.text);
      sign.layers = { literal: ex.literal, etym: ex.etym, hist: ex.hist };
      sign.yue = ex.yue || t.text; sign.jyut = ex.jyut || "";
      sign.conf = ex.confidence >= 0.75 ? "high" : (ex.confidence >= 0.5 ? "mid" : "low");
      showCard(sign, "ai");
      showOcrStatus("已生成（AI）· 置信度 " + Math.round(ex.confidence * 100) + "%");
      addToWall(sign, { era: "未定", industry: "未定", font: "未定" }, true);
    } catch (e) {
      showOcrStatus("生成失败");
      T((e && e.message) || "释义生成失败");
    }
  }

  function addToWall(sign, meta, isAI) {
    var w = readWall();
    if (w.some(function (x) { return x.text === sign.text; })) return;
    w.push({ text: sign.text, jyut: sign.jyut || "", meta: meta, ai: !!isAI, ts: Date.now() });
    writeWall(w);
  }

  /* ---------------- 读牌事件 ---------------- */
  function bindSign() {
    $("samples").innerHTML = HKI.signs.map(function (s) {
      return '<button data-id="' + s.id + '">' + esc(s.text) + "　" + esc(s.jyut || "") + "</button>";
    }).join("");
    $("samples").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-id]"); if (!b) return;
      var s = HKI.signs.filter(function (x) { return x.id === b.getAttribute("data-id"); })[0];
      if (s) { showCard(s, "human"); showOcrStatus("样本读牌：" + s.text); }
    });

    $("btnCam").addEventListener("click", startCam);
    $("btnStop").addEventListener("click", function () { stopCam(); T("已关闭相机，重新对准再按「识别」"); });
    $("btnOcr").addEventListener("click", doOcr);
    if ($("btnLocal")) $("btnLocal").addEventListener("click", doLocalOcr);

    $("targets").addEventListener("click", function (e) {
      var el = e.target.closest(".tg");
      if (!el) return;
      pickTarget(parseInt(el.getAttribute("data-i"), 10));
    });

    $("tabs").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-k]"); if (!b || !state.sign) return;
      state.layer = b.getAttribute("data-k");
      $("tabs").querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
      $("rLayer").textContent = state.sign.layers[state.layer] || "（尚未提供）";
    });

    $("btnSay").addEventListener("click", function () {
      if (!state.sign) return T("先识别一块招牌");
      if (!("speechSynthesis" in window)) return T("本浏览器不支持语音朗读");
      var u = new SpeechSynthesisUtterance(state.sign.yue || state.sign.text);
      u.lang = "zh-HK"; u.rate = 0.85;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
      T("朗读：" + (state.sign.yue || state.sign.text) + "（" + (state.sign.jyut || "—") + "）· 音色取决于系统语音包");
    });

    $("btnWhy").addEventListener("click", function () {
      if (!state.sign) return T("先识别一块招牌");
      var w = $("rWhy"); w.style.display = "block";
      w.innerHTML = "「" + esc(state.sign.text) + "」为什么这样写？——" + esc(state.sign.layers.etym || "暂无够可靠的语源说明。") +
        '<br><span class="muted">真实产品在此展开异体字、旧式印刷与译名读音，并给出可点击出处；本演示为简化版。</span>';
    });

    $("btnSave").addEventListener("click", function () { if (state.sign) passport.addSign(state.sign); });

    $("btnExport").addEventListener("click", exportPassport);
    $("btnReset").addEventListener("click", resetPassport);

    $("aiStatus").addEventListener("click", openSettings);
    document.querySelectorAll("[data-close]").forEach(function (el) {
      el.addEventListener("click", function () { $(el.getAttribute("data-close")).classList.remove("show"); });
    });
    document.querySelectorAll(".modal").forEach(function (m) {
      m.addEventListener("click", function (e) { if (e.target === m) m.classList.remove("show"); });
    });
  }

  /* ---------------- 设置面板 ---------------- */
  function openSettings() {
    var c = HKI.api.cfg();
    $("setEndpoint").value = c.endpoint;
    $("setModel").value = c.model;
    $("setKey").value = c.key;
    if ($("setProxy")) $("setProxy").value = c.proxyUrl || "";
    var sd = HKI.api.siteDefault();
    if ($("useDefRow")) {
      $("useDefRow").style.display = sd ? "flex" : "none";
      if ($("setUseDefProxy")) $("setUseDefProxy").checked = sd ? !c.proxyOff : false;
      if ($("setProxy")) $("setProxy").placeholder = sd ? ("留空即用站点默认：" + sd) : "https://你的域名（部署 server/proxy.js 后填写）";
    }
    if ($("setProxyToken")) $("setProxyToken").value = c.proxyToken || "";
    $("setThinking").checked = !!c.thinking;
    $("setStatus").textContent = c.proxyUrl
      ? "当前：服务端代理模式（" + c.proxyUrl + "）"
      : (HKI.api.ready() ? "当前：直连模式（" + c.model + "）" : "当前：未配置，处于样本库模式");
    $("settingsModal").classList.add("show");
  }
  function bindSettings() {
    $("btnSaveCfg").addEventListener("click", function () {
      HKI.api.save({
        endpoint: $("setEndpoint").value.trim() || "https://maas-api.unisound.com/v1",
        model: $("setModel").value.trim() || "u2-flash",
        key: $("setKey").value.trim(),
        thinking: $("setThinking").checked,
        proxyUrl: $("setProxy") ? $("setProxy").value.trim() : "",
        proxyToken: $("setProxyToken") ? $("setProxyToken").value.trim() : "",
        proxyOff: $("setUseDefProxy") ? !$("setUseDefProxy").checked : false
      });
      $("settingsModal").classList.remove("show");
      refreshModelState();
      T(HKI.api.ready() ? "已保存：真实 OCR 与对话已启用" : "已保存：未填密钥，仍为样本库模式");
    });
    $("btnClearCfg").addEventListener("click", function () {
      HKI.api.clear(); $("setKey").value = ""; refreshModelState();
      $("setStatus").textContent = "已清除密钥（本机不再保存）";
      T("已清除密钥");
    });
    $("btnTest").addEventListener("click", async function () {
      var btn = this; btn.disabled = true;
      $("setStatus").textContent = "测试中…";
      try {
        HKI.api.save({
          endpoint: $("setEndpoint").value.trim(), model: $("setModel").value.trim(),
          key: $("setKey").value.trim(), thinking: $("setThinking").checked,
          proxyUrl: $("setProxy") ? $("setProxy").value.trim() : "",
          proxyToken: $("setProxyToken") ? $("setProxyToken").value.trim() : "",
          proxyOff: $("setUseDefProxy") ? !$("setUseDefProxy").checked : false
        });
      }
      catch (e) {}
      try {
        var r = await HKI.api.test();
        $("setStatus").innerHTML = "✅ 连接成功 · " + r.ms + "ms · 模型回复：" + esc(r.reply.slice(0, 40));
        refreshModelState();
      } catch (e) {
        $("setStatus").innerHTML = "❌ " + esc(e.message || "测试失败");
      } finally { btn.disabled = false; }
    });
  }

  /* ---------------- 招牌墙 ---------------- */
  function wallItems() {
    var items = HKI.signs.map(function (s) {
      var m = (HKI.signMeta && HKI.signMeta[s.id]) || {};
      return { text: s.text, jyut: s.jyut, sign: s, meta: m, ai: false };
    });
    readWall().forEach(function (x) {
      if (!items.some(function (i) { return i.text === x.text; })) {
        items.push({ text: x.text, jyut: x.jyut, sign: null, meta: x.meta || {}, ai: true });
      }
    });
    return items;
  }

  function renderWall() {
    var items = wallItems();
    var eras = ["全部"].concat(uniq(items.map(function (i) { return i.meta.era; })));
    var inds = ["全部"].concat(uniq(items.map(function (i) { return i.meta.industry; })));
    var fonts = ["全部"].concat(uniq(items.map(function (i) { return i.meta.font; })));
    $("wallFilters").innerHTML =
      filtGroup("年代", eras, "era") + filtGroup("行业", inds, "industry") + filtGroup("字体", fonts, "font");
    var f = state.wallFilter;
    var list = items.filter(function (i) {
      return (f.era === "全部" || i.meta.era === f.era) &&
             (f.industry === "全部" || i.meta.industry === f.industry) &&
             (f.font === "全部" || i.meta.font === f.font);
    });
    $("wallGrid").innerHTML = list.map(function (i, idx) {
      return '<div class="tile' + (i.ai ? " mine" : "") + '" data-text="' + esc(i.text) + '">' +
        '<span class="tag">' + (i.ai ? "我的收集" : "库") + "</span>" +
        '<div class="t">' + esc(i.text) + "</div>" +
        '<div class="m">' + esc([i.meta.era, i.meta.industry, i.meta.font].filter(Boolean).join(" · ") || "—") +
        (i.jyut ? "<br>" + esc(i.jyut) : "") + "</div></div>";
    }).join("") || '<p class="muted">没有符合条件的招牌。</p>';
    $("wallCount").textContent = "共 " + list.length + " 块（库 " + items.filter(function (i) { return !i.ai; }).length +
      " · 我的收集 " + items.filter(function (i) { return i.ai; }).length + "）";
  }
  function uniq(a) { var o = []; a.forEach(function (x) { if (x && o.indexOf(x) < 0) o.push(x); }); return o; }
  function filtGroup(name, values, key) {
    return '<span style="font-size:12px;color:var(--grey);margin-right:4px">' + name + "</span>" +
      values.map(function (v) {
        return '<button class="f' + (state.wallFilter[key] === v ? " on" : "") + '" data-k="' + key + '" data-v="' + esc(v) + '">' + esc(v) + "</button>";
      }).join("");
  }
  function bindWall() {
    $("wallFilters").addEventListener("click", function (e) {
      var b = e.target.closest("button.f"); if (!b) return;
      state.wallFilter[b.getAttribute("data-k")] = b.getAttribute("data-v");
      renderWall();
    });
    $("wallGrid").addEventListener("click", function (e) {
      var t = e.target.closest(".tile"); if (!t) return;
      var text = t.getAttribute("data-text");
      openSignModal(text);
    });
  }
  function openSignModal(text) {
    var sign = HKI.signs.filter(function (s) { return s.text === text; })[0];
    if (!sign) {
      var w = readWall().filter(function (x) { return x.text === text; })[0];
      sign = aiSignObject(text, { layers: {
        literal: "这是一块由 OCR 在本机抓取、尚未进入正式牌匾库的招牌。",
        etym: "语源待考：入库后将由语言学顾问补齐并给出出处。",
        hist: "街区功能待核：可稍后在「读招牌」中再次识别并补全。"
      }, jyut: w && w.jyut });
    }
    $("smTitle").textContent = text;
    $("smBody").innerHTML =
      '<img alt="" style="display:none" />' +
      '<div class="big" style="font-size:38px;font-weight:800;letter-spacing:2px">' + esc(sign.text) + "</div>" +
      '<div class="meta" style="color:var(--grey);font-size:13px;margin:4px 0 12px">' + esc(sign.sub || "") + "</div>" +
      '<div class="tabs" id="smTabs"><button class="on" data-k="literal">字面</button><button data-k="etym">语源</button><button data-k="hist">城市史</button></div>' +
      '<div id="smLayer" style="min-height:80px;color:var(--ink-2)">' + esc(sign.layers.literal) + "</div>" +
      '<div class="conf" style="margin-top:10px">' + (sign.jyut ? "粤拼：" + esc(sign.jyut) + "　·　" : "") + "来源：" + esc(sign.source || "本地牌匾库") + "</div>" +
      '<div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap">' +
        '<button class="btn teal small" id="smSay">♪ 听粤音</button>' +
        '<button class="btn small" id="smOpen">在「读招牌」中打开</button></div>';
    $("smTabs").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-k]"); if (!b) return;
      $("smTabs").querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
      $("smLayer").textContent = sign.layers[b.getAttribute("data-k")] || "（尚未提供）";
    });
    $("smSay").addEventListener("click", function () {
      if (!("speechSynthesis" in window)) return T("不支持语音");
      var u = new SpeechSynthesisUtterance(sign.yue || sign.text); u.lang = "zh-HK"; u.rate = 0.85;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    });
    $("smOpen").addEventListener("click", function () {
      $("signModal").classList.remove("show");
      showCard(sign, sign.source && sign.source.indexOf("AI") === 0 ? "ai" : "human");
    });
    $("signModal").classList.add("show");
  }

  /* ---------------- 路线 ---------------- */
  var VERS = [["adult", "成人版"], ["child", "儿童版"], ["learn", "学习者版"]];
  function renderRoute() {
    $("routeList").innerHTML = HKI.route.map(function (r, i) {
      return '<div class="stop" data-i="' + i + '">' +
        '<div class="head"><div class="no">' + esc(r.no) + '</div>' +
        '<div><div class="nm">' + esc(r.name) + '</div><div class="muted" style="font-size:12px">' + esc(r.hook) + "</div></div>" +
        '<div class="mt">' + esc(r.meta) + '</div><div class="chk">✓</div></div>' +
        '<div class="body"><div class="quote-line">【开讲句】' + esc(r.hook) + "</div>" +
        '<div class="vers" data-i="' + i + '">' + VERS.map(function (v, k) { return '<button data-k="' + v[0] + '"' + (k === 0 ? ' class="on"' : "") + ">" + v[1] + "</button>"; }).join("") + "</div>" +
        '<div id="scr-' + i + '">' + esc(r.adult) + "</div>" +
        '<div class="task-box"><b>本关任务：</b>' + esc(r.task) + "<br><b>语用任务：</b>" + esc(r.use) + "</div>" +
        '<table class="fact-table"><tr><td>断言</td><td>' + esc(r.fact[0]) + "</td></tr>" +
        "<tr><td>出处</td><td>" + esc(r.fact[1]) + '</td></tr><tr><td>置信度</td><td>' + esc(r.fact[2]) + "</td></tr></table>" +
        '<div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap">' +
        '<button class="btn teal small" data-done="' + i + '">标记完成这一站 ✓</button>' +
        '<button class="btn small" data-open-sign="' + i + '">顺路读一块牌</button></div></div></div>';
    }).join("");
    var d = readPass();
    HKI.route.forEach(function (r, i) { if (d.stations.indexOf(i) >= 0) $("routeList").children[i].classList.add("done"); });
  }

  /* ---------------- 城市伙伴（LLM） ---------------- */
  function renderAgents() {
    $("agentGrid").innerHTML = HKI.agents.map(function (a) {
      return '<div class="agent" data-id="' + a.id + '"><div class="an">' + esc(a.name) + "</div>" +
        '<div class="ar">' + esc(a.role) + '</div><div class="at">' + esc(a.tone) + "</div></div>";
    }).join("");
    $("agentGrid").addEventListener("click", function (e) {
      var el = e.target.closest(".agent"); if (el) openAgent(el.getAttribute("data-id"));
    });
  }

  function openAgent(id) {
    var a = HKI.agents.filter(function (x) { return x.id === id; })[0]; if (!a) return;
    state.agent = a; state.history = [];
    $("dAgent").textContent = a.name; $("dRole").textContent = a.role; $("dTone").textContent = a.tone;
    $("chat").innerHTML = "";
    pushMsg(a.greet, "bot");
    $("quick").innerHTML = a.qa.map(function (q, i) { return '<button data-qi="' + i + '">' + esc(q[0]) + "</button>"; }).join("") +
      '<button data-qi="-1">随便聊聊</button>';
    $("askInput").value = "";
    refreshModelState();
    $("drawer").classList.add("show");
  }

  function pushMsg(text, who) {
    var d = document.createElement("div");
    d.className = "msg " + (who || "bot");
    d.textContent = text;
    $("chat").appendChild(d);
    $("chat").scrollTop = $("chat").scrollHeight;
    return d;
  }
  function pushTyping() {
    var d = document.createElement("div");
    d.className = "msg bot"; d.id = "typingMsg";
    d.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>';
    $("chat").appendChild(d); $("chat").scrollTop = $("chat").scrollHeight;
    return d;
  }
  function removeTyping() { var t = $("typingMsg"); if (t) t.remove(); }

  function ruleReply(a, text) {
    var t = String(text).toLowerCase();
    var hits = a.qa.filter(function (q) {
      var k = q[0].toLowerCase();
      return t.indexOf(k) >= 0 || (k.indexOf(t) >= 0 && t.length >= 2);
    });
    if (hits.length) return hits.map(function (q) { return q[1]; }).slice(0, 2).join("\n");
    var m = {
      zi: "这个字我还不敢乱讲。你拍一张近一点的招牌，我来读——或者换个我熟的问题。",
      xi: "先别急着要答案。这条街的来历，通常藏在两块石头里：一块碑、一块路牌。你愿意先找哪块？",
      shi: "呢样我识少少，唔敢乱噏。不如你讲个价，我教你点落单，好过听我吹。",
      cheng: "行程问题给我三项：时间、预算、体力，其余我来排。",
      xue: "不确定的事我宁可说不知道——换一个我知道的字。",
      li: "把对象、场合、你想要的结果告诉我，我给你两条说法。",
      an: "有危险先打 999。没有的话，我在。",
      ye: "可以不用说话。看海，我陪你坐一会。"
    }[a.id] || "这个我还不会。换个问题，或点上面的推荐问题。";
    return m;
  }

  async function askAgent(text, viaQuick) {
    if (!state.agent) return;
    if (state.busy) return;
    pushMsg(text, "me");
    pushTyping();
    state.busy = true;
    $("btnSend").disabled = true;
    var useLLM = window.HKI.api && HKI.api.ready() && !state.offline;
    try {
      if (useLLM) {
        var reply = await HKI.api.chat(state.agent, state.history, text);
        removeTyping();
        if (!reply || !reply.trim()) reply = ruleReply(state.agent, text);
        pushMsg(reply.trim(), "bot");
        state.history.push({ role: "me", text: text }, { role: "bot", text: reply.trim() });
      } else {
        await new Promise(function (r) { setTimeout(r, 320); });
        removeTyping();
        var r2 = ruleReply(state.agent, text);
        pushMsg(r2, "bot");
        state.history.push({ role: "me", text: text }, { role: "bot", text: r2 });
        if (!HKI.api.ready()) T("提示：未配置密钥，当前为内置规则回复");
      }
    } catch (e) {
      removeTyping();
      pushMsg("（连接模型失败：" + (e.message || "未知错误") + "）\n先给你规则版回答：" + ruleReply(state.agent, text), "bot");
    } finally {
      state.busy = false;
      $("btnSend").disabled = false;
    }
  }

  function bindAgents() {
    $("quick").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-qi]"); if (!b || !state.agent) return;
      var qi = parseInt(b.getAttribute("data-qi"), 10);
      if (qi < 0) { askAgent("随便聊聊", true); return; }
      var q = state.agent.qa[qi];
      askAgent(q[0], true);
    });
    $("btnSend").addEventListener("click", function () {
      var v = $("askInput").value.trim(); if (!v) return;
      $("askInput").value = ""; askAgent(v);
    });
    $("askInput").addEventListener("keydown", function (e) { if (e.key === "Enter") $("btnSend").click(); });
  }

  /* ---------------- 语音：跟读 + 纠音 + 语音输入 ---------------- */
  function bindVoice() {
    var btnRead = $("btnRead"), out = $("voiceOut");
    if (btnRead) {
      if (!window.HKI.voice || !HKI.voice.supported) { btnRead.title = "本浏览器不支持语音识别（建议 Chrome / Edge / 安卓 Chrome）"; }
      btnRead.addEventListener("click", async function () {
        if (!state.sign) return T("先识别一块招牌再跟读");
        if (!window.HKI.voice) return T("语音模块未加载");
        var target = state.sign.yue || state.sign.text;
        out.style.display = "block";
        out.innerHTML = '<span class="lbl">请跟读（先听一遍）</span><div class="tgt">' + esc(target) + "</div>" +
          '<div class="heard">正在播放…</div>';
        await HKI.voice.speak(target, { lang: "zh-HK" });
        if (!HKI.voice.supported) {
          out.innerHTML = '<span class="lbl">请跟读</span><div class="tgt">' + esc(target) + "</div>" +
            '<div class="tip">本浏览器不支持语音识别，但你可以跟着读——把耳朵当成校对员。想用纠音请换 Chrome / Edge / 安卓 Chrome。</div>';
          return;
        }
        btnRead.classList.add("listening"); btnRead.textContent = "🎤 正在听…";
        out.innerHTML = '<span class="lbl">请跟读</span><div class="tgt">' + esc(target) + "</div>" +
          '<div class="heard interim">正在听你说…</div>';
        try {
          var r = await HKI.voice.listen({ lang: "zh-HK", timeout: 6000, onInterim: function (t) {
            var i = out.querySelector(".interim"); if (i) i.textContent = "听到：" + t;
          } });
          var sc = HKI.voice.score(target, r.text);
          var tip = HKI.voice.toneTip(state.sign.jyut);
          out.innerHTML = '<span class="lbl">目标</span><span class="score">' + sc.score + " 分</span>" +
            '<div class="tgt">' + esc(target) + "</div>" +
            '<div class="diff">' + sc.diff + "</div>" +
            '<div class="heard">我听到：' + (r.text ? esc(r.text) : "（没听清）") + "</div>" +
            (tip ? '<div class="tip">' + esc(tip) + "</div>" : "") +
            '<div class="tip">' + (sc.score >= 80 ? "很好，这句话你可以带走了。" :
              sc.score >= 50 ? "红色是没听清的字：慢一点，把声调读稳。" : "再来一次：这次只读两个字，别连着读。") + "</div>";
          if (sc.score >= 60) passport.addSign(state.sign);
        } catch (e) {
          out.innerHTML += '<div class="tip">' + esc(e.message || "识别失败") + "</div>";
        } finally {
          btnRead.classList.remove("listening"); btnRead.textContent = "🎤 跟我读";
        }
      });
    }

    var mic = $("btnMic");
    if (mic) {
      mic.addEventListener("click", async function () {
        if (!window.HKI.voice || !HKI.voice.supported) return T("本浏览器不支持语音输入");
        if (HKI.voice.isListening()) { HKI.voice.stop(); mic.classList.remove("on"); return; }
        mic.classList.add("on");
        try {
          var r = await HKI.voice.listen({ lang: "zh-HK", timeout: 7000 });
          if (r.text) { $("askInput").value = r.text; askAgent(r.text); }
          else T("没有听清，再说一次？");
        } catch (e) { T(e.message || "语音输入失败"); }
        finally { mic.classList.remove("on"); }
      });
    }
  }

  /* ---------------- 前世今生 & 术语 ---------------- */
  function renderTimeline() {
    $("timeline").innerHTML = HKI.timeline.map(function (t) {
      return '<div class="tl-item"><h3>' + esc(t[1]) + "</h3>" +
        '<div class="h">' + esc(t[4]) + "</div>" +
        '<div class="d">' + esc(t[2]) + "</div>" +
        '<div class="n">今生可踏足：' + esc(t[3]) + "</div></div>";
    }).join("");
    $("terms").innerHTML = HKI.terms.map(function (t) {
      return "<li><b>" + esc(t[0]) + "</b>（" + esc(t[1]) + "）—— " + esc(t[2]) + "</li>";
    }).join("");
  }

  /* ---------------- 导出 / 重置 ---------------- */
  function exportPassport() {
    var d = readPass();
    var L = ["香江文脉 · 香港学习护照（v1.1）", "生成时间：" + new Date().toLocaleString("zh-CN"), ""];
    L.push("【读过的招牌】" + (d.signs.length ? d.signs.map(function (s) { return s.text; }).join("、") : "（无）"));
    L.push("【走完的站】" + (d.stations.length ? d.stations.map(function (i) { return HKI.route[i].no + " " + HKI.route[i].name; }).join("；") : "（无）"));
    L.push("【收获的粤音】" + (d.words.join("、") || "（无）"));
    L.push("【我的收集】" + (readWall().length ? readWall().map(function (x) { return x.text; }).join("、") : "（无）"));
    L.push("", "【今日的一句话总结】", "我今天读懂了＿＿＿＿＿＿，我学会了说＿＿＿＿＿＿。", "");
    L.push("— 由香江文脉 v1.1 生成 · 数据仅存于本机浏览器 —");
    var blob = new Blob([L.join("\n")], { type: "text/plain;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "香港手记-" + new Date().toISOString().slice(0, 10) + ".txt";
    document.body.appendChild(a); a.click(); a.remove();
    T("已导出到下载文件夹");
  }
  function resetPassport() {
    if (!confirm("确定清空护照与「我的收集」？此操作不可恢复。")) return;
    localStorage.removeItem(PASS_KEY); localStorage.removeItem(WALL_KEY);
    renderPassport(); renderWall(); T("已清空，可以重新开始");
  }

  /* ---------------- v2：看板与商业图表 ---------------- */
  function drawDashboard() {
    var C = window.HKI && HKI.charts; if (!C) return;
    var c1 = $("c1"), c2 = $("c2"), c3 = $("c3");
    if (c1 && !c1.dataset.done) {
      C.lineChart(c1, [{ color: "#2FD3BE", data: [3, 7, 12, 16, 22] }, { color: "#E3B75A", data: [1, 2, 4, 6, 9] }],
        ["D1", "D2", "D3", "D4", "D5"]); c1.dataset.done = "1";
    }
    if (c2 && !c2.dataset.done) {
      C.barChart(c2, ["点单", "问路", "致谢", "让路", "还价"], [6, 5, 4, 3, 2],
        ["#2FD3BE", "#3FBFCF", "#E3B75A", "#8FD6C8", "#6B7F7C"]); c2.dataset.done = "1";
    }
    if (c3 && !c3.dataset.done) {
      C.lineChart(c3, [{ color: "#2FD3BE", data: [98, 96, 95, 94, 97, 92] }, { color: "#6B7F7C", data: [61, 52, 38, 45, 57, 29] }],
        ["史实", "年代", "民俗", "人物", "地名", "语用"]); c3.dataset.done = "1";
    }
  }
  function drawBusiness() {
    var C = window.HKI && HKI.charts; if (!C) return;
    var c4 = $("c4"), c5 = $("c5");
    if (c4 && !c4.dataset.done) {
      C.donut(c4, [{ v: 35, c: "#2FD3BE" }, { v: 30, c: "#8FD6C8" }, { v: 20, c: "#E3B75A" }, { v: 10, c: "#F2766B" }, { v: 5, c: "#6B7F7C" }]);
      c4.dataset.done = "1";
    }
    if (c5 && !c5.dataset.done) {
      C.barChart(c5, ["CAC ¥", "ARPU/月 ¥", "LTV 12m ¥"], [28, 12, 96], ["#F2766B", "#E3B75A", "#2FD3BE"]);
      c5.dataset.done = "1";
    }
  }
  var revealIO = null;
  function revealScan() {
    if (!("IntersectionObserver" in window)) {
      document.querySelectorAll(".reveal").forEach(function (el) { el.classList.add("in"); });
      return;
    }
    if (!revealIO) {
      revealIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) en.target.classList.add("in"); });
      }, { threshold: 0.12 });
    }
    document.querySelectorAll(".reveal:not(.in)").forEach(function (el) { revealIO.observe(el); });
  }

  /* ---------------- 初始化 ---------------- */
  (function init() {
    $("nav").innerHTML = VIEWS.map(function (x) {
      return '<button data-v="' + x[0] + '">' + navLabel(x[0]) + "</button>";
    }).join("");
    $("nav").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-v]"); if (b) ui.go(b.getAttribute("data-v"));
    });
    document.querySelector('#nav button[data-v="home"]').classList.add("active");

    renderRoute(); renderAgents(); renderTimeline(); renderPassport(); renderWall();
    bindSign(); bindWall(); bindAgents(); bindSettings(); bindVoice(); bindArea();

    // ④ URL 参数临时指定代理（便于联调/评审）
    try {
      var allowQ = !(window.HKI_SITE && window.HKI_SITE.allowProxyQueryParam === false);
      var qp = allowQ ? new URLSearchParams(location.search).get("proxy") : null;
      if (qp) { HKI.api.save({ proxyUrl: qp, proxyOff: false }); setTimeout(function () { T("已用 URL 参数覆盖代理：" + qp); }, 600); }
    } catch (e) {}

    // v2：hash 深链（#sign / #biz / #dash…）与 ?demo= 预置读牌卡（评委直达）
    try {
      var hv = (location.hash || "").replace("#", "");
      if (hv && VIEWS.some(function (x) { return x[0] === hv; }) && hv !== "home") {
        setTimeout(function () { ui.go(hv); }, 80);
      }
      var dm = new URLSearchParams(location.search).get("demo");
      if (dm) setTimeout(function () { ui.demoSign(dm); }, 700);
    } catch (e) {}

    state.offline = !navigator.onLine;
    window.addEventListener("online", function () { state.offline = false; refreshModelState(); T("网络已恢复"); });
    window.addEventListener("offline", function () { state.offline = true; refreshModelState(); T("网络断开：已切换离线模式"); });

    // v2：语言切换（繁 / 简 / EN）
    var ls = $("langSwitch");
    if (ls && window.HKI && HKI.i18n) {
      ls.addEventListener("click", function (e) {
        var b = e.target.closest("button[data-lang]");
        if (!b) return;
        HKI.i18n.set(b.getAttribute("data-lang"));
        T("语言：" + b.textContent);
      });
      HKI.i18n.apply();
    }
    revealScan();
    refreshModelState();

    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
      navigator.serviceWorker.register("sw.js").then(function () {
        console.log("[HKI] service worker registered");
      }).catch(function (e) { console.warn("[HKI] sw failed", e); });
    }
  })();
})();
