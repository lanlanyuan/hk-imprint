/* ============================================================
   轻量图表（Canvas，零依赖）：折线 / 条形 / 环图 / 雷达
   ============================================================ */
window.HKI = window.HKI || {};

HKI.charts = (function () {
  "use strict";
  var TEAL = "#2FD3BE", GOLD = "#E3B75A", ROSE = "#F2766B", GREY = "#6B7F7C", LINE = "rgba(255,255,255,.10)";

  function setup(cv) {
    var dpr = window.devicePixelRatio || 1;
    var w = cv.clientWidth || 600, h = cv.clientHeight || 220;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var g = cv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    return { g: g, w: w, h: h };
  }

  function grid(g, w, h, pad, rows) {
    g.strokeStyle = LINE; g.lineWidth = 1;
    for (var i = 0; i <= rows; i++) {
      var y = pad.t + (h - pad.t - pad.b) * i / rows;
      g.beginPath(); g.moveTo(pad.l, y); g.lineTo(w - pad.r, y); g.stroke();
    }
  }

  function lineChart(cv, series, labels, opts) {
    opts = opts || {};
    var s = setup(cv), g = s.g, w = s.w, h = s.h;
    var pad = { l: 34, t: 12, r: 12, b: 22 };
    var max = 0;
    series.forEach(function (x) { x.data.forEach(function (v) { max = Math.max(max, v); }); });
    max = Math.ceil(max * 1.15) || 1;
    grid(g, w, h, pad, 4);
    // y labels
    g.fillStyle = GREY; g.font = "10px system-ui"; g.textAlign = "right";
    for (var i = 0; i <= 4; i++) {
      var val = Math.round(max * (4 - i) / 4);
      g.fillText(String(val), pad.l - 8, pad.t + (h - pad.t - pad.b) * i / 4 + 3);
    }
    var n = labels.length;
    g.textAlign = "center";
    labels.forEach(function (lb, i) {
      var x = pad.l + (w - pad.l - pad.r) * (n === 1 ? .5 : i / (n - 1));
      g.fillText(lb, x, h - 6);
    });
    series.forEach(function (sr) {
      var pts = sr.data.map(function (v, i) {
        var x = pad.l + (w - pad.l - pad.r) * (n === 1 ? .5 : i / (n - 1));
        var y = pad.t + (h - pad.t - pad.b) * (1 - v / max);
        return [x, y];
      });
      // 面积
      var grad = g.createLinearGradient(0, pad.t, 0, h - pad.b);
      grad.addColorStop(0, sr.color + "44"); grad.addColorStop(1, sr.color + "00");
      g.beginPath(); g.moveTo(pts[0][0], h - pad.b);
      pts.forEach(function (p) { g.lineTo(p[0], p[1]); });
      g.lineTo(pts[pts.length - 1][0], h - pad.b); g.closePath(); g.fillStyle = grad; g.fill();
      // 线
      g.beginPath(); pts.forEach(function (p, i) { i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); });
      g.strokeStyle = sr.color; g.lineWidth = 2.2; g.stroke();
      pts.forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 3, 0, Math.PI * 2); g.fillStyle = sr.color; g.fill(); });
    });
  }

  function barChart(cv, labels, data, colors) {
    var s = setup(cv), g = s.g, w = s.w, h = s.h;
    var pad = { l: 34, t: 12, r: 12, b: 26 };
    var max = Math.max.apply(null, data) || 1;
    grid(g, w, h, pad, 4);
    g.fillStyle = GREY; g.font = "10px system-ui"; g.textAlign = "right";
    for (var i = 0; i <= 4; i++) g.fillText(String(Math.round(max * (4 - i) / 4)), pad.l - 8, pad.t + (h - pad.t - pad.b) * i / 4 + 3);
    var n = data.length;
    var bw = (w - pad.l - pad.r) / n * 0.52;
    g.textAlign = "center";
    data.forEach(function (v, i) {
      var cx = pad.l + (w - pad.l - pad.r) * (i + .5) / n;
      var bh = (h - pad.t - pad.b) * (v / max);
      var grad = g.createLinearGradient(0, h - pad.b - bh, 0, h - pad.b);
      grad.addColorStop(0, colors[i] || TEAL); grad.addColorStop(1, (colors[i] || TEAL) + "33");
      g.fillStyle = grad;
      g.beginPath();
      var r = 6, x = cx - bw / 2, y = h - pad.b - bh;
      g.roundRect ? g.roundRect(x, y, bw, bh, [r, r, 0, 0]) : g.rect(x, y, bw, bh);
      g.fill();
      g.fillStyle = GREY; g.fillText(labels[i], cx, h - 8);
      g.fillStyle = "#EAF0EE"; g.font = "600 11px system-ui";
      g.fillText(String(v), cx, y - 6);
      g.font = "10px system-ui";
    });
  }

  function donut(cv, parts) {
    var s = setup(cv), g = s.g, w = s.w, h = s.h;
    var cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 10, r = R * 0.62;
    var total = parts.reduce(function (a, p) { return a + p.v; }, 0) || 1;
    var a0 = -Math.PI / 2;
    parts.forEach(function (p) {
      var a1 = a0 + Math.PI * 2 * (p.v / total);
      g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, a0, a1); g.closePath();
      g.fillStyle = p.c; g.fill();
      a0 = a1;
    });
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fillStyle = "#0B1420"; g.fill();
    g.fillStyle = "#EAF0EE"; g.textAlign = "center"; g.font = "700 16px system-ui";
    g.fillText(String(parts.length), cx, cy + 2);
    g.fillStyle = GREY; g.font = "10px system-ui";
    g.fillText("收入线", cx, cy + 18);
  }

  function radar(cv, labels, data) {
    var s = setup(cv), g = s.g, w = s.w, h = s.h;
    var cx = w / 2, cy = h / 2 + 4, R = Math.min(w, h) / 2 - 30;
    var n = labels.length;
    g.strokeStyle = LINE;
    for (var ring = 1; ring <= 4; ring++) {
      g.beginPath();
      for (var i = 0; i <= n; i++) {
        var a = -Math.PI / 2 + Math.PI * 2 * i / n;
        var rr = R * ring / 4;
        var x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    }
    labels.forEach(function (lb, i) {
      var a = -Math.PI / 2 + Math.PI * 2 * i / n;
      var x = cx + Math.cos(a) * (R + 18), y = cy + Math.sin(a) * (R + 18);
      g.fillStyle = GREY; g.font = "10px system-ui"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(lb, x, y);
    });
    g.beginPath();
    data.forEach(function (v, i) {
      var a = -Math.PI / 2 + Math.PI * 2 * i / n;
      var rr = R * Math.max(0, Math.min(1, v));
      var x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    });
    g.closePath();
    g.fillStyle = "rgba(47,211,190,.28)"; g.fill();
    g.strokeStyle = TEAL; g.lineWidth = 2; g.stroke();
    g.textBaseline = "alphabetic";
  }

  return { lineChart: lineChart, barChart: barChart, donut: donut, radar: radar };
})();
