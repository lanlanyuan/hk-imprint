/* ============================================================
   端侧 OCR（tesseract.js）—— 离线可用的第二识别通道
   - 引擎（js + wasm）本地打包：vendor/tesseract.min.js / worker.min.js / tesseract-core-simd-lstm.wasm.js
   - 语言包（chi_tra 约 26MB）按需从 CDN 拉取，由 Service Worker 缓存后离线可用
   ============================================================ */
window.HKI = window.HKI || {};

HKI.tess = (function () {
  "use strict";

  var S = { lib: null, worker: null, lang: "chi_tra", busy: false, idleTimer: null, progressCb: null };
  var LANGS = {
    "chi_tra": "繁中（香港招牌）",
    "chi_sim": "简体中文",
    "eng": "English"
  };

  function vendor(name) {
    return new URL("vendor/" + name, document.baseURI).href;
  }

  function loadLib() {
    if (window.Tesseract) { S.lib = window.Tesseract; return Promise.resolve(window.Tesseract); }
    if (S.lib) return Promise.resolve(S.lib);
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = vendor("tesseract.min.js");
      s.async = true;
      s.onload = function () { S.lib = window.Tesseract; resolve(window.Tesseract); };
      s.onerror = function () { reject(new Error("端侧引擎加载失败（vendor/tesseract.min.js）")); };
      document.head.appendChild(s);
    });
  }

  function log(m) { if (S.progressCb) { try { S.progressCb(m); } catch (e) {} } }
  function fmt(p) {
    if (!p) return "";
    if (p.status === "loading tesseract core") return "加载端侧引擎…";
    if (p.status === "initializing tesseract") return "初始化…";
    if (p.status === "loading language traineddata") return "加载繁中语言包（首次需联网，约 26MB）… " + Math.round((p.progress || 0) * 100) + "%";
    if (p.status === "initializing api") return "初始化语言包…";
    if (p.status === "recognizing text") return "端侧识别中… " + Math.round((p.progress || 0) * 100) + "%";
    return p.status + " " + Math.round((p.progress || 0) * 100) + "%";
  }

  async function worker(lang) {
    await loadLib();
    if (S.worker && S.lang === lang) return S.worker;
    if (S.worker) { try { await S.worker.terminate(); } catch (e) {} S.worker = null; }
    S.lang = lang;
    logStatus("加载端侧引擎…");
    S.worker = await window.Tesseract.createWorker(lang, 1, {
      workerPath: vendor("worker.min.js"),
      corePath: new URL("vendor/", document.baseURI).href,
      langPath: "https://tessdata.projectnaptha.com/4.0.0",
      logger: function (m) { log(fmt(m)); },
      errorHandler: function (e) { console.warn("[tess]", e); }
    });
    logStatus("端侧就绪");
    return S.worker;
  }

  var _statusFn = null;
  function logStatus(t) { if (_statusFn) { try { _statusFn(t); } catch (e) {} } }
  function onStatus(fn) { _statusFn = fn; }

  function mergeLines(lines) {
    // 竖排招牌常被拆成逐字行：按水平重叠 + 纵向相邻合并
    var out = [];
    lines.forEach(function (l) {
      var c = l.box;
      var merged = false;
      for (var i = 0; i < out.length; i++) {
        var m = out[i].box;
        var overlap = Math.min(m.x1, c.x1) - Math.max(m.x0, c.x0);
        var minW = Math.min(m.x1 - m.x0, c.x1 - c.x0);
        var gap = c.y0 - m.y1;
        if (minW > 0 && overlap / Math.max(1, minW) > 0.5 && gap >= -8 && gap < 90) {
          out[i].text += l.text;
          out[i].box = { x0: Math.min(m.x0, c.x0), y0: Math.min(m.y0, c.y0), x1: Math.max(m.x1, c.x1), y1: Math.max(m.y1, c.y1) };
          out[i].conf = Math.max(out[i].conf, l.conf);
          merged = true; break;
        }
      }
      if (!merged) out.push({ text: l.text, box: { x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1 }, conf: l.conf });
    });
    return out;
  }

  async function ocr(dataUrl, lang) {
    if (S.busy) throw new Error("端侧识别正在进行中");
    S.busy = true;
    try {
      var w = await worker(lang || S.lang);
      var t0 = performance.now();
      var res = await w.recognize(dataUrl);
      var data = res.data || {};
      // 取原图尺寸（用于归一化）
      var dims = await new Promise(function (resolve) {
        var img = new Image();
        img.onload = function () { resolve({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 }); };
        img.onerror = function () { resolve({ w: 1, h: 1 }); };
        img.src = dataUrl;
      });
      var lines = [];
      (data.lines || []).forEach(function (l) {
        var txt = String(l.text || "").replace(/\s+/g, "");
        if (!txt) return;
        var b = l.bbox || {};
        if ((l.confidence || 0) < 35) return;
        lines.push({ text: txt, box: { x0: b.x0 || 0, y0: b.y0 || 0, x1: b.x1 || 0, y1: b.y1 || 0 }, conf: Math.round(l.confidence || 0) / 100 });
      });
      var merged = mergeLines(lines).map(function (m, i) {
        var x = Math.max(0, Math.min(1000, m.box.x0 / dims.w * 1000));
        var y = Math.max(0, Math.min(1000, m.box.y0 / dims.h * 1000));
        var ww = Math.max(20, Math.min(1000 - x, (m.box.x1 - m.box.x0) / dims.w * 1000));
        var hh = Math.max(20, Math.min(1000 - y, (m.box.y1 - m.box.y0) / dims.h * 1000));
        return { id: "tess_" + i, text: m.text.slice(0, 24), box: { x: x, y: y, w: ww, h: hh }, conf: m.conf, raw: m.text, engine: "tesseract" };
      });
      return { targets: merged, ms: Math.round(performance.now() - t0), engine: "tesseract.js + " + (lang || S.lang) };
    } finally {
      S.busy = false;
      clearTimeout(S.idleTimer);
      S.idleTimer = setTimeout(function () {
        if (S.worker) { try { S.worker.terminate(); } catch (e) {} S.worker = null; logStatus("端侧已休眠（下次自动唤醒）"); }
      }, 90000);
    }
  }

  return {
    ocr: ocr, onStatus: onStatus, isBusy: function () { return S.busy; },
    setLang: function (l) { if (LANGS[l]) S.lang = l; }, langs: LANGS,
    release: async function () { if (S.worker) { try { await S.worker.terminate(); } catch (e) {} S.worker = null; } }
  };
})();
