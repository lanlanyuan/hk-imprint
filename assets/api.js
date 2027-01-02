/* ============================================================
   香江文脉 · 模型接入层（api.js）
   - 密钥只保存在使用者本机 localStorage，绝不写入代码仓库
   - 端点/模型可在「设置」中修改，默认指向所提供 MaaS
   ============================================================ */
window.HKI = window.HKI || {};

HKI.api = (function () {
  "use strict";

  var K = "hki_ai_v1";
  var DEFAULTS = {
    endpoint: "https://maas-api.unisound.com/v1",
    model: "u2-flash",
    key: "",
    thinking: false, // false = 关闭思考链（更快）
    proxyUrl: "",    // 如填写，则走服务端代理（密钥留在服务器）
    proxyToken: ""   // 可选：代理站点令牌
  };

  function cfg() {
    var o = {};
    try { o = JSON.parse(localStorage.getItem(K) || "{}") || {}; } catch (e) { o = {}; }
    var siteProxy = siteDefault();
    var proxyOff = o.proxyOff === true;
    var proxyUrl = o.proxyUrl || (proxyOff ? "" : siteProxy);
    return {
      endpoint: o.endpoint || DEFAULTS.endpoint,
      model: o.model || DEFAULTS.model || (window.HKI_SITE && window.HKI_SITE.defaultModel) || "u2-flash",
      key: o.key || "",
      thinking: typeof o.thinking === "boolean" ? o.thinking : DEFAULTS.thinking,
      proxyUrl: proxyUrl,
      proxyOff: proxyOff,
      siteProxy: siteProxy,
      proxyToken: o.proxyToken || ""
    };
  }

  function siteDefault() {
    try { return (window.HKI_SITE && window.HKI_SITE.defaultProxyUrl) || ""; } catch (e) { return ""; }
  }
  function save(patch) {
    var c = Object.assign(cfg(), patch || {});
    try { localStorage.setItem(K, JSON.stringify(c)); } catch (e) {}
    return c;
  }
  function clear() { try { localStorage.removeItem(K); } catch (e) {} }
  function ready() { var c = cfg(); return !!c.proxyUrl || !!(c.key && c.endpoint && c.model); }

  /* 匿名访客 ID：仅用于服务端「每访客」限流，不含任何个人信息 */
  var VID_KEY = "hki_vid_v1";
  function visitorId() {
    try { var v = localStorage.getItem(VID_KEY); if (v && /^[A-Za-z0-9_-]{8,64}$/.test(v)) return v; } catch (e) {}
    var n = "";
    try { n = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ""; } catch (e) {}
    if (!n) n = "v" + Math.random().toString(36).slice(2) + Date.now().toString(36);
    n = String(n).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 48);
    try { localStorage.setItem(VID_KEY, n); } catch (e) {}
    return n;
  }

  function ApiError(status, message, body) {
    this.name = "ApiError";
    this.status = status;
    this.message = String(message == null ? "请求失败" : message);
    this.body = body;
    if (typeof Error.captureStackTrace === "function") { try { Error.captureStackTrace(this, ApiError); } catch (e) {} }
  }
  ApiError.prototype = Object.create(Error.prototype);
  ApiError.prototype.constructor = ApiError;

  function explainHttp(status, text) {
    if (status === 401 || status === 403) return "密钥无效或已过期（HTTP " + status + "），请到「设置」重新填写。";
    if (status === 429) return "请求过于频繁或额度用尽（HTTP 429），稍后再试。";
    if (status === 404) return "端点路径不对（HTTP 404），请检查 endpoint 是否为 …/v1。";
    if (status >= 500) return "服务端暂时不可用（HTTP " + status + "），稍后重试。";
    return "请求失败（HTTP " + status + "）：" + String(text || "").slice(0, 160);
  }

  async function call(messages, opts) {
    opts = opts || {};
    var c = cfg();
    var useProxy = !!c.proxyUrl;
    if (!useProxy && !c.key) throw new ApiError(0, "尚未配置模型密钥（或服务端代理），请到「⚙ 模型」填写。");
    var base = String(useProxy ? c.proxyUrl : c.endpoint).replace(/\/+$/, "");
    var url = /\/v1$/.test(base) ? base + "/chat/completions" : base + "/v1/chat/completions";
    var body = {
      model: c.model,
      messages: messages,
      max_tokens: opts.max_tokens || 700,
      temperature: typeof opts.temperature === "number" ? opts.temperature : 0.35
    };
    if (!c.thinking) {
      // 关闭推理链，直接产出正文（1~2 秒级）
      body.chat_template_kwargs = { enable_thinking: false };
    }
    var headers = { "Content-Type": "application/json" };
    headers["X-HKI-Visitor"] = visitorId();
    if (useProxy) {
      if (c.proxyToken) headers["Authorization"] = "Bearer " + c.proxyToken;
    } else {
      headers["Authorization"] = "Bearer " + c.key;
    }
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, opts.timeout || 60000);
    var t0 = performance.now();
    var res;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: headers,
        body: JSON.stringify(body),
        signal: ctrl.signal
      });
    } catch (e) {
      clearTimeout(timer);
      throw new ApiError(0, e && e.name === "AbortError"
        ? "请求超时（" + Math.round((opts.timeout || 60000) / 1000) + " 秒），网络或模型繁忙。"
        : "网络或跨域失败：无法连接 " + url + "。（若在离线/受限网络，请先连网或使用样本库）");
    }
    clearTimeout(timer);
    HKI.api.lastLatency = Math.round(performance.now() - t0);
    var text = "";
    try { text = await res.text(); } catch (e) { text = ""; }
    text = String(text == null ? "" : text);
    if (!res.ok) throw new ApiError(res.status, explainHttp(res.status, text), text);
    var j;
    try { j = JSON.parse(text); } catch (e) { throw new ApiError(res.status, "返回不是合法 JSON：" + text.slice(0, 120)); }
    var msg = (j.choices && j.choices[0] && j.choices[0].message) || {};
    HKI.api.lastUsage = j.usage || null;
    return msg.content || "";
  }

  /* 从模型输出里稳健地抠出 JSON（容忍 ```json 围栏与前后说明） */
  function pickJSON(text, type) {
    var s = String(text || "").replace(/```json/gi, "```").trim();
    var start = s.indexOf(type === "object" ? "{" : "["); 
    var alt = s.indexOf(type === "object" ? "[" : "{");
    if (start < 0 || (alt >= 0 && alt < start)) {
      // 说明里可能先出现另一种括号，找真正的那个
      start = s.indexOf(type === "object" ? "{" : "[");
    }
    if (start < 0) return null;
    var open = s[start], close = open === "{" ? "}" : "]";
    var depth = 0, inStr = false, esc = false;
    for (var i = start; i < s.length; i++) {
      var ch = s[i];
      if (inStr) {
        if (esc) { esc = false; }
        else if (ch === "\\") { esc = true; }
        else if (ch === '"') { inStr = false; }
        continue;
      }
      if (ch === '"') inStr = true;
      else if (ch === open) depth++;
      else if (ch === close) { depth--; if (depth === 0) { try { return JSON.parse(s.slice(start, i + 1)); } catch (e) { return null; } } }
    }
    return null;
  }

  /* ---------- 真实 OCR：多目标检测 ---------- */
  var OCR_PROMPT = [
    "这是一张香港街景中的招牌照片。请找出画面中所有可辨认的招牌（招牌/路牌/门牌/告示均可）。",
    "只输出一个 JSON 数组，不要任何解释、不要代码块，格式严格如下：",
    '[{"text":"招牌上的字","box":[x,y,w,h],"conf":0.95}]',
    "box 使用 0–1000 归一化坐标、原点在左上角；text 只写招牌上的字，不要补充地点与评价；看不清就写你能确认的部分。",
    "最多返回 6 个目标。"
  ].join("\n");

  async function ocr(dataUrl) {
    var content = [
      { type: "text", text: OCR_PROMPT },
      { type: "image_url", image_url: { url: dataUrl } }
    ];
    var raw = await call([{ role: "user", content: content }], { max_tokens: 900, temperature: 0 });
    var arr = pickJSON(raw, "array");
    if (!Array.isArray(arr)) throw new ApiError(0, "模型没有按要求返回 JSON，已切换样本库。", raw);
    return arr
      .filter(function (o) { return o && o.text && String(o.text).trim(); })
      .map(function (o, i) {
        var b = Array.isArray(o.box) ? o.box.map(Number) : [100, 100, 300, 200];
        var x = Math.max(0, Math.min(1000, b[0] || 0));
        var y = Math.max(0, Math.min(1000, b[1] || 0));
        var w = Math.max(20, Math.min(1000 - x, b[2] || 200));
        var h = Math.max(20, Math.min(1000 - y, b[3] || 120));
        return {
          id: "ocr_" + i,
          text: String(o.text).replace(/\s+/g, "").slice(0, 24),
          box: { x: x, y: y, w: w, h: h },
          conf: typeof o.conf === "number" ? Math.max(0, Math.min(1, o.conf)) : 0.8,
          raw: String(o.text)
        };
      });
  }

  /* ---------- 未知招牌：生成三层释义（AI 生成，需标注） ---------- */
  async function explain(text) {
    var prompt = [
      "你是香港街头的语文学者。招牌文字：「" + text + "」。",
      "请输出 JSON 对象，键固定为：literal（字面释义，≤60字）、etym（语源/构词/译名，≤80字）、hist（可能属于哪类街区生活，≤80字）、yue（粤语写法）、jyut（粤拼，若不确定写空字符串）、confidence（0-1）。",
      "只输出 JSON，不要解释、不要代码块。不确定的语源请你降低 confidence 并在文字里写「此说待考」。"
    ].join("\n");
    var raw = await call([{ role: "system", content: HKI.commonRules || "" }, { role: "user", content: prompt }],
      { max_tokens: 700, temperature: 0.4 });
    var o = pickJSON(raw, "object");
    if (!o || !o.literal) throw new ApiError(0, "模型没有返回可解析的释义 JSON。", raw);
    return {
      literal: String(o.literal || "").slice(0, 120),
      etym: String(o.etym || "").slice(0, 160),
      hist: String(o.hist || "").slice(0, 160),
      yue: String(o.yue || text).slice(0, 24),
      jyut: String(o.jyut || "").slice(0, 40),
      confidence: typeof o.confidence === "number" ? o.confidence : 0.5
    };
  }

  /* ---------- 十二伙伴：人格化对话 ---------- */
  async function chat(agent, history, userText) {
    var sys = (HKI.agentSys && HKI.agentSys[agent.id]) || ("你是" + agent.name + "，" + agent.role + "。");
    var style = "你的语体标签是「" + agent.tone + "」。";
    var msgs = [{ role: "system", content: sys + "\n" + style + "\n" + (HKI.commonRules || "") }];
    (history || []).slice(-6).forEach(function (m) {
      if (m && m.role && m.text) msgs.push({ role: m.role === "me" ? "user" : "assistant", content: m.text });
    });
    msgs.push({ role: "user", content: String(userText || "") });
    return call(msgs, { max_tokens: 420, temperature: 0.6 });
  }

  async function test() {
    var c = cfg();
    if (!c.key) throw new ApiError(0, "请先填写密钥。");
    var t0 = performance.now();
    var raw = await call([{ role: "user", content: "只回答两个字：收到" }], { max_tokens: 40, temperature: 0 });
    return { ok: true, ms: Math.round(performance.now() - t0), reply: raw };
  }

  return { cfg: cfg, save: save, clear: clear, ready: ready, ocr: ocr, explain: explain, chat: chat, test: test, siteDefault: siteDefault, visitorId: visitorId,
           pickJSON: pickJSON, call: call, ApiError: ApiError, lastLatency: 0, lastUsage: null };
})();
