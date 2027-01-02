/* ============================================================
   i18n：繁（zh-HK）/ 简（zh-CN）/ 英（en）
   仅翻译界面骨架；讲稿与牌匾内容保持中文（标注「内容为中文」）
   ============================================================ */
window.HKI = window.HKI || {};

HKI.i18n = (function () {
  "use strict";
  var KEY = "hki_lang_v1";
  var D = {
    "zh-HK": {
      "nav.home": "首頁", "nav.sign": "讀招牌", "nav.wall": "招牌牆", "nav.route": "上環一線",
      "nav.agents": "城市夥伴", "nav.world": "我的世界", "nav.time": "前世今生", "nav.pass": "學習護照", "nav.biz": "商業方案",
      "nav.dash": "學習看板", "nav.about": "關於",
      "hero.kicker": "智賦香江 · 教育與文化創意賽道", "hero.slogan": "「讀懂一條街，勝過打卡十座城。」",
      "hero.desc": "以語言學為底層設計邏輯的文旅文教多智能體應用：真實 OCR 讀你眼前的招牌、八站半日路線、十二位人格化城市夥伴、可帶走的學習護照。首發香港，複製到灣區與全球中文學習者。",
      "hero.cta1": "打開讀牌相機", "hero.cta2": "走「上環一線」", "hero.cta3": "▶ 評委演示模式",
      "hero.note": "模型由服務端代理提供，訪客無需任何設定。",
      "stat.1": "街頭語義節點（首發）", "stat.1u": "個", "stat.2": "人格化智能體", "stat.2u": "位",
      "stat.3": "半日路線 / 站點", "stat.3u": "站", "stat.4": "OCR 出卡時延", "stat.4u": "秒",
      "tour.start": "▶ 評委演示", "tour.step": "步", "tour.prev": "上一步", "tour.next": "下一步", "tour.exit": "退出演示", "tour.done": "完成演示"
    },
    "zh-CN": {
      "nav.home": "首页", "nav.sign": "读招牌", "nav.wall": "招牌墙", "nav.route": "上环一线",
      "nav.agents": "城市伙伴", "nav.world": "我的世界", "nav.time": "前世今生", "nav.pass": "学习护照", "nav.biz": "商业方案",
      "nav.dash": "学习看板", "nav.about": "关于",
      "hero.kicker": "智赋香江 · 教育与文化创意赛道", "hero.slogan": "「读懂一条街，胜过打卡十座城。」",
      "hero.desc": "以语言学为底层设计逻辑的文旅文教多智能体应用：真实 OCR 读你眼前的招牌、八站半日路线、十二位人格化城市伙伴、可带走的语言资产。首发香港，复制到大湾区与全球中文学习者。",
      "hero.cta1": "打开读牌相机", "hero.cta2": "走「上环一线」", "hero.cta3": "▶ 评委演示模式",
      "hero.note": "模型由服务端代理提供，访客无需任何配置。",
      "stat.1": "街头语义节点（首发）", "stat.1u": "个", "stat.2": "人格化智能体", "stat.2u": "位",
      "stat.3": "半日路线 / 站点", "stat.3u": "站", "stat.4": "OCR 出卡时延", "stat.4u": "秒",
      "tour.start": "▶ 评委演示", "tour.step": "步", "tour.prev": "上一步", "tour.next": "下一步", "tour.exit": "退出演示", "tour.done": "完成演示"
    },
    "en": {
      "nav.home": "Home", "nav.sign": "Read Signs", "nav.wall": "Sign Wall", "nav.route": "Sheung Wan Walk",
      "nav.agents": "Agents", "nav.world": "My World", "nav.time": "Past & Present", "nav.pass": "Passport", "nav.biz": "Business",
      "nav.dash": "Analytics", "nav.about": "About",
      "hero.kicker": "AI FOR HONG KONG · EDUCATION & CULTURE", "hero.slogan": "\"One street understood beats ten stops photographed.\"",
      "hero.desc": "A multi-agent culture-and-education companion built on a linguistic design system: real OCR on street signage, an eight-stop half-day route, twelve persona agents, and a portable learning passport. Launching in Hong Kong, replicable across the Greater Bay Area and Chinese learners worldwide.",
      "hero.cta1": "Open Camera", "hero.cta2": "Take the Route", "hero.cta3": "▶ Judge Demo",
      "hero.note": "Model served by our own proxy — no visitor configuration needed.",
      "stat.1": "Street semantic nodes", "stat.1u": "", "stat.2": "Persona agents", "stat.2u": "",
      "stat.3": "Half-day route / stops", "stat.3u": "", "stat.4": "OCR latency", "stat.4u": "s",
      "tour.start": "▶ Judge Demo", "tour.step": "Step", "tour.prev": "Prev", "tour.next": "Next", "tour.exit": "Exit", "tour.done": "Finish"
    }
  };
  var cur = "zh-HK";
  try { var s = localStorage.getItem(KEY); if (s && D[s]) cur = s; } catch (e) {}

  function t(k) { return (D[cur] && D[cur][k]) || (D["zh-HK"][k]) || k; }

  function apply() {
    document.documentElement.lang = cur === "en" ? "en" : (cur === "zh-HK" ? "zh-Hant-HK" : "zh-Hans");
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var v = t(el.getAttribute("data-i18n"));
      if (v) el.textContent = v;
    });
    document.querySelectorAll(".lang-switch button").forEach(function (b) {
      b.classList.toggle("on", b.getAttribute("data-lang") === cur);
    });
    if (HKI.ui && HKI.ui.refreshNav) HKI.ui.refreshNav();
  }
  function set(lang) {
    if (!D[lang]) return;
    cur = lang;
    try { localStorage.setItem(KEY, lang); } catch (e) {}
    apply();
  }
  function current() { return cur; }

  return { t: t, apply: apply, set: set, current: current };
})();
