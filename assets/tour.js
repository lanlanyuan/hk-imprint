/* ============================================================
   评委演示模式：10 步引导（对齐「技术完整性 / 场景可行性 / 商业化」口径）
   ← → 或按钮切换；Esc 退出
   ============================================================ */
window.HKI = window.HKI || {};

HKI.tour = (function () {
  "use strict";
  var idx = 0, on = false, raf = 0;

  var STEPS = [
    { view: "home", sel: ".hero", title: "一分钟读懂我们在做什么", body: "以语言学为底层设计逻辑的文旅文教多智能体：读一座城市的「字」，把一次旅行变成一门可带走的语言课。首发香港，赛道＝教育与文化创意。" },
    { view: "sign", sel: "#cam", title: "核心体验①：读招牌（真实模型 OCR）", body: "对准招牌拍照 → 视觉模型返回多块牌匾的归一化坐标 → 点选出卡。演示用于自动展示同一流程，评委可自行点「开启相机」。" },
    { view: "sign", sel: "#result", title: "同一块牌，三层理解", body: "字面／语源／城市史，各自独立成立；右下角标注置信度与出处。命中本地牌匾库＝人工核验版（事实卡），未收录＝AI 生成并明确标注。" },
    { view: "wall", sel: "#wallGrid", title: "骨架②：招牌墙＝可检索的城市语料库", body: "按年代／行业／字体筛选；用户 OCR 撞见的新招牌自动进「我的收集」。这就是内容护城河的原型：每多一次使用，知识底座就厚一格。" },
    { view: "route", sel: "#routeList", title: "骨架③：上环一线（8 站半日，每站三版讲稿）", body: "成人版／儿童版／海外学习者版，同一知识点因语场语旨重写语篇；附读牌任务、语用任务、事实卡。内容是产品，也是最好的营销素材。" },
    { view: "agents", sel: "#agentGrid", title: "骨架④：十二位人格化城市伙伴", body: "不是十二个功能，是十二种人格与语体。服务端代理接真实 u2-flash，按访客限流；无密钥访客也能用（我们内置默认代理）。" },
    { view: "pass", sel: ".pass-cover", title: "留存层：学习护照（可带走的语言资产）", body: "读牌／走站／跟读都沉淀为护照：词汇、语用事件、个人故事。离港可导出，回家后按间隔重复复习——这解决了文旅产品最痛的「一次性」。", before: function () { try { HKI.ui.demoSign && HKI.ui.demoSign("海味"); HKI.ui.go("pass"); } catch (e) {} } },
    { view: "dash", sel: ".chart-grid", title: "数据闭环：我们怎么证明「学到了」", body: "北极星＝深度认知完成率（DCR）；辅以词汇净增量、语用任务完成率、内容准确率。评测集「香江 Bench」把文化准确性/叙事质量/学习增益写成可回归的指标。" },
    { view: "biz", sel: ".biz-grid", title: "商业闭环：一次旅行，三笔收益", body: "C 端订阅、B 端研学、文旅项目合作三条收入线；另加知识授权与生态分成（白名单+比例上限）。核心主张：不做返佣，讲解不为佣金改写。" },
    { view: "biz", sel: ".roadmap", title: "落地路线与目标", body: "M0 原型 → M1 MVP → M2 香港首发 → M3 研学 10 校 → M4 湾区三城 → M5 海外汉教市场。首发期 12 人团队，8 周做出可用 L1。" }
  ];

  function q(sel) { try { return document.querySelector(sel); } catch (e) { return null; } }

  function draw() {
    var st = STEPS[idx];
    if (!st) return;
    var el = q(st.sel);
    var spot = document.getElementById("tourSpot");
    var mask = document.getElementById("tourMask");
    if (!el) { spot.style.display = "none"; mask.style.display = "block"; return; }
    var r = el.getBoundingClientRect();
    var pad = 10;
    mask.style.display = "none";
    spot.style.display = "block";
    spot.style.left = (r.left - pad) + "px";
    spot.style.top = (r.top - pad) + "px";
    spot.style.width = (r.width + pad * 2) + "px";
    spot.style.height = (r.height + pad * 2) + "px";
    // 面板贴底，避免遮挡
    var panel = document.getElementById("tourPanel");
    if (r.bottom > window.innerHeight - 260) {
      panel.style.bottom = "auto";
      panel.style.top = "24px";
    } else {
      panel.style.top = "auto";
      panel.style.bottom = "34px";
    }
  }

  function render() {
    var st = STEPS[idx];
    var p = document.getElementById("tourPanel");
    document.getElementById("tourStepNo").textContent = (idx + 1) + " / " + STEPS.length;
    document.getElementById("tourTitle").textContent = st.title;
    document.getElementById("tourBody").textContent = st.body;
    document.getElementById("tourDots").innerHTML = STEPS.map(function (_, i) {
      return '<i class="' + (i === idx ? "on" : "") + '"></i>';
    }).join("");
    document.getElementById("tourNext").textContent = idx === STEPS.length - 1 ? "完成" : "下一步 →";
    p.classList.add("show");
    draw();
  }

  function go(i) {
    if (i < 0 || i >= STEPS.length) return;
    idx = i;
    var st = STEPS[idx];
    if (st.before) { try { st.before(); } catch (e) {} }
    HKI.ui.go(st.view);
    setTimeout(function () {
      var el = q(st.sel);
      if (el) el.scrollIntoView({ block: "center", behavior: "smooth" });
      render();
    }, 380);
  }

  function next() { if (idx >= STEPS.length - 1) return exit(true); go(idx + 1); }
  function prev() { go(idx - 1); }
  function exit(finished) {
    on = false;
    document.getElementById("tourSpot").style.display = "none";
    document.getElementById("tourMask").style.display = "none";
    document.getElementById("tourPanel").classList.remove("show");
    if (finished) HKI.ui.go("home");
  }
  function start() {
    on = true;
    go(0);
    document.addEventListener("keydown", keydown);
    window.addEventListener("resize", draw);
    window.addEventListener("scroll", draw, { passive: true });
  }
  function keydown(e) {
    if (!on) return;
    if (e.key === "Escape") exit(false);
    if (e.key === "ArrowRight") next();
    if (e.key === "ArrowLeft") prev();
  }

  return { start: start, exit: exit, next: next, prev: prev, go: go, isOn: function () { return on; }, steps: STEPS };
})();
