/* ============================================================
   语音：粤语/普通话跟读与纠音（Web Speech API，零成本）
   - SpeechSynthesis 播报；SpeechRecognition 采集
   - 识别结果与目标文本做字符相似度（Levenshtein），给出分数与差异
   ============================================================ */
window.HKI = window.HKI || {};

HKI.voice = (function () {
  "use strict";

  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  var S = { supported: !!Rec, listening: false, rec: null, timeout: null };

  function speak(text, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      if (!("speechSynthesis" in window) || !text) return resolve(false);
      var u = new SpeechSynthesisUtterance(text);
      u.lang = opts.lang || "zh-HK";
      u.rate = opts.rate || 0.85;
      u.pitch = 1;
      u.onend = function () { resolve(true); };
      u.onerror = function () { resolve(false); };
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    });
  }

  function lev(a, b) {
    a = String(a); b = String(b);
    var m = a.length, n = b.length;
    if (!m) return n; if (!n) return m;
    var dp = new Array(n + 1);
    for (var j = 0; j <= n; j++) dp[j] = j;
    for (var i = 1; i <= m; i++) {
      var prev = dp[0]; dp[0] = i;
      for (var k = 1; k <= n; k++) {
        var tmp = dp[k];
        dp[k] = Math.min(dp[k] + 1, dp[k - 1] + 1, prev + (a[i - 1] === b[k - 1] ? 0 : 1));
        prev = tmp;
      }
    }
    return dp[n];
  }

  function score(target, heard) {
    var t = String(target || "").replace(/[\s·・,，。.!！?？"“”]/g, "");
    var h = String(heard || "").replace(/[\s·・,，。.!！?？"“”]/g, "");
    if (!t) return { score: 0, heard: h, diff: h };
    var d = lev(t, h);
    var s = Math.max(0, Math.round((1 - d / Math.max(t.length, h.length || 1)) * 100));
    return { score: s, heard: h, diff: diffHtml(t, h) };
  }

  function diffHtml(t, h) {
    // 逐字对齐的简易差异展示：命中绿、缺漏红、多出黄（以目标为基准）
    var out = "", i = 0, j = 0;
    var n = Math.max(t.length, h.length);
    for (var p = 0; p < n; p++) {
      var tc = t[p], hc = h[p];
      if (tc && hc && tc === hc) out += '<span class="ok">' + esc(tc) + "</span>";
      else if (tc && !hc) out += '<span class="miss">' + esc(tc) + "</span>";
      else if (!tc && hc) out += '<span class="extra">' + esc(hc) + "</span>";
      else out += '<span class="bad">' + esc(tc) + "</span>";
    }
    return out;
  }
  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]; }); }

  function listen(opts) {
    opts = opts || {};
    return new Promise(function (resolve, reject) {
      if (!Rec) return reject(new Error("本浏览器不支持语音识别（建议 Chrome/Edge 或安卓 Chrome；iOS Safari 暂不支持）"));
      if (S.listening) { try { S.rec.abort(); } catch (e) {} }
      var rec = new Rec();
      S.rec = rec; S.listening = true;
      rec.lang = opts.lang || "zh-HK";
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      var finalText = "", interim = "";
      rec.onresult = function (e) {
        interim = "";
        for (var i = e.resultIndex; i < e.results.length; i++) {
          var r = e.results[i];
          if (r.isFinal) finalText += r[0].transcript;
          else interim += r[0].transcript;
        }
        if (opts.onInterim) opts.onInterim(finalText + interim);
      };
      rec.onerror = function (e) {
        S.listening = false;
        if (e.error === "not-allowed" || e.error === "service-not-allowed") return reject(new Error("麦克风权限被拒绝"));
        if (e.error === "no-speech") return reject(new Error("没有听到声音，再试一次"));
        if (e.error === "network") return reject(new Error("语音识别服务不可用（离线时无法使用）"));
        reject(new Error("语音识别失败：" + e.error));
      };
      rec.onend = function () {
        S.listening = false;
        clearTimeout(S.timeout);
        resolve({ text: finalText || interim || "", lang: rec.lang });
      };
      clearTimeout(S.timeout);
      S.timeout = setTimeout(function () { try { rec.stop(); } catch (e) {} }, opts.timeout || 6000);
      try { rec.start(); } catch (e) { S.listening = false; reject(e); }
    });
  }

  function stop() { if (S.rec) { try { S.rec.stop(); } catch (e) {} } S.listening = false; }

  // 从粤拼里给一个可读的声调提示
  function toneTip(jyut) {
    var m = String(jyut || "").match(/\d/g);
    if (!m) return "";
    var tones = m.join("");
    var tips = {
      "1": "高平", "2": "高升", "3": "中平", "4": "低降", "5": "低升", "6": "低平"
    };
    var names = tones.split("").map(function (t) { return tips[t] || ""; }).filter(Boolean);
    return names.length ? "声调：" + names.join(" → ") + "（" + tones + "）；粤语声调比普通话更“稳”，尾音别拖长。" : "";
  }

  return { supported: S.supported, speak: speak, listen: listen, score: score, toneTip: toneTip, stop: stop,
           isListening: function () { return S.listening; } };
})();
