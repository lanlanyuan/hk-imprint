/* ============================================================
   香江文脉 · 应用逻辑（原生 JS，无依赖）
   ============================================================ */
(function () {
  "use strict";

  var KEY = "hki_passport_v1";
  var state = { cur: "home", sign: null, layer: "literal", camStream: null, scanner: 0, agent: null };

  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  /* ---------------- 护照存储 ---------------- */
  var store = {
    read: function () {
      try {
        var raw = localStorage.getItem(KEY);
        var o = raw ? JSON.parse(raw) : null;
        return o && typeof o === "object" ? o : { signs: [], stations: [], words: [] };
      } catch (e) { return { signs: [], stations: [], words: [] }; }
    },
    write: function (o) {
      try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
      HKI.passport.render();
    }
  };

  HKI.passport = {
    data: store.read(),
    addSign: function (sign) {
      var d = this.data;
      if (d.signs.indexOf(sign.text) < 0) {
        d.signs.push(sign.text);
        var w = d.words;
        if (w.indexOf(sign.jyut) < 0) w.push(sign.jyut);
        store.write(d);
        toast("已盖进学习护照：" + sign.text + "（+1 词 " + sign.jyut + "）");
      } else {
        toast("「" + sign.text + "」已经在你的护照里了");
      }
    },
    completeStation: function (idx) {
      var d = this.data;
      if (d.stations.indexOf(idx) < 0) {
        d.stations.push(idx);
        store.write(d);
        toast("完成：" + HKI.route[idx].name + " ✓");
      }
    },
    render: function () {
      var d = store.read();
      this.data = d;
      var total = HKI.signs.length + HKI.route.length;
      var got = d.signs.length + d.stations.length;
      var pct = Math.round(got / total * 100);
      var bar = $("passBar"); if (bar) bar.style.width = pct + "%";
      if ($("passPct")) $("passPct").textContent = pct + "% · 已收集 " + got + " / " + total;
      if ($("passDate")) $("passDate").textContent = "今日 " + new Date().toLocaleDateString("zh-CN") + " · 离港时自动成册";

      // 印章：8 站
      var st = $("stamps");
      if (st) {
        st.innerHTML = HKI.route.map(function (r, i) {
          var on = d.stations.indexOf(i) >= 0;
          return '<div class="stamp' + (on ? " on" : "") + '">' + (on ? esc(r.no) : "·") + "</div>";
        }).join("");
      }

      var ls = $("listSigns");
      if (ls) {
        ls.innerHTML = d.signs.length
          ? d.signs.map(function (s) { return '<span class="chip">' + esc(s) + "</span>"; }).join("")
          : '<span class="empty">还没有读过的招牌——去「读招牌」盖第一个章。</span>';
        $("cSigns").textContent = "· " + d.signs.length + " 块";
      }
      var lstat = $("listStations");
      if (lstat) {
        var done = d.stations.slice().sort(function (a, b) { return a - b; });
        lstat.innerHTML = done.length
          ? done.map(function (i) { return '<span class="chip gold">' + esc(HKI.route[i].no) + " " + esc(HKI.route[i].name) + "</span>"; }).join("")
          : '<span class="empty">还没有走完任何一站——去「上环一线」开始。</span>';
        $("cStations").textContent = "· " + done.length + " / " + HKI.route.length;
      }
      var lw = $("listWords");
      if (lw) {
        lw.innerHTML = d.words.length
          ? d.words.map(function (w) { return '<span class="chip rose">' + esc(w) + "</span>"; }).join("")
          : '<span class="empty">读招牌时会自动收入粤音。</span>';
        $("cWords").textContent = "· " + d.words.length + " 个";
      }
    }
  };

  /* ---------------- 视图切换 ---------------- */
  var VIEWS = [
    ["home", "首页"], ["sign", "读招牌"], ["route", "上环一线"],
    ["agents", "城市伙伴"], ["time", "前世今生"], ["pass", "学习护照"], ["about", "关于演示"]
  ];

  HKI.ui = {
    go: function (v) {
      state.cur = v;
      VIEWS.forEach(function (x) {
        var el = $("v-" + x[0]);
        if (el) el.classList.toggle("active", x[0] === v);
      });
      document.querySelectorAll("#nav button").forEach(function (b) {
        b.classList.toggle("active", b.getAttribute("data-v") === v);
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (v === "pass") HKI.passport.render();
      if (v === "sign" && !state.samplesBuilt) buildSamples();
    },
    exportPassport: function () {
      var d = store.read();
      var L = [];
      L.push("香江文脉 · 香港学习护照");
      L.push("生成时间：" + new Date().toLocaleString("zh-CN"));
      L.push("");
      L.push("【读过的招牌】" + (d.signs.length ? d.signs.join("、") : "（无）"));
      L.push("【走完的站】" + (d.stations.length ? d.stations.map(function (i) { return HKI.route[i].no + " " + HKI.route[i].name; }).join("；") : "（无）"));
      L.push("【收获的粤音】" + (d.words.length ? d.words.join("、") : "（无）"));
      L.push("");
      L.push("【今日的一句话总结】");
      L.push("我今天读懂了＿＿＿＿＿＿，我学会了说＿＿＿＿＿＿。");
      L.push("");
      L.push("— 由香江文脉 Demo 生成 · 数据仅存于本机浏览器 —");
      var blob = new Blob([L.join("\n")], { type: "text/plain;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "香港手记-" + new Date().toISOString().slice(0, 10) + ".txt";
      document.body.appendChild(a); a.click(); a.remove();
      toast("已导出到下载文件夹");
    },
    resetPassport: function () {
      if (confirm("确定清空这本护照？此操作不可恢复。")) {
        localStorage.removeItem(KEY);
        HKI.passport.render();
        toast("护照已清空，可以重新开始");
      }
    },
    openDrawer: function (id) { openAgent(id); },
    closeDrawer: function () { $("drawer").classList.remove("show"); },
    send: function () { askAgent(); }
  };

  /* ---------------- 顶部导航 ---------------- */
  (function nav() {
    var n = $("nav");
    n.innerHTML = VIEWS.map(function (x) {
      return '<button data-v="' + x[0] + '">' + x[1] + "</button>";
    }).join("");
    n.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-v]");
      if (b) HKI.ui.go(b.getAttribute("data-v"));
    });
    document.querySelector('#nav button[data-v="home"]').classList.add("active");
  })();

  /* ---------------- Toast ---------------- */
  var toastTimer = null;
  function toast(msg) {
    var t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2600);
  }

  /* ================================================================
     读招牌
     ================================================================ */
  function buildSamples() {
    state.samplesBuilt = true;
    $("samples").innerHTML = HKI.signs.map(function (s) {
      return '<button data-id="' + s.id + '">' + esc(s.text) + "　" + esc(s.jyut) + "</button>";
    }).join("");
    $("samples").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-id]");
      if (!b) return;
      var s = HKI.signs.filter(function (x) { return x.id === b.getAttribute("data-id"); })[0];
      if (s) showResult(s);
    });
  }

  function showResult(sign) {
    state.sign = sign;
    state.layer = "literal";
    var r = $("result");
    r.classList.add("show");
    $("rText").textContent = sign.text;
    $("rMeta").textContent = sign.sub;
    $("rWhy").style.display = "none";
    $("tabs").querySelectorAll("button").forEach(function (b, i) {
      b.classList.toggle("on", i === 0);
    });
    renderLayer();
    var dotCls = sign.conf === "high" ? "high" : "mid";
    var confText = sign.conf === "high" ? "高 · 经核验" : "中 · 依档案推断";
    $("rConf").innerHTML = '<span class="dot ' + dotCls + '"></span>' + esc(confText) +
      '　·　来源：' + esc(sign.source);
    toast("识别完成：" + sign.text + "（演示：来自牌匾样本库）");
  }

  function renderLayer() {
    var s = state.sign;
    if (!s) return;
    $("rLayer").textContent = s.layers[state.layer];
  }

  (function bindSignUI() {
    var tabs = $("tabs");
    if (!tabs) return;
    tabs.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-k]");
      if (!b || !state.sign) return;
      state.layer = b.getAttribute("data-k");
      tabs.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
      renderLayer();
    });

    $("btnShoot").addEventListener("click", function () {
      var c = $("cam");
      if (!state.sign) {
        // 尚未点样本：走一遍「拍照识别」流程，从样本库随机命中
        c.classList.add("scanning");
        toast("正在读这三个字…（演示识别）");
        setTimeout(function () {
          c.classList.remove("scanning");
          var pick = HKI.signs[Math.floor(Math.random() * HKI.signs.length)];
          showResult(pick);
        }, 1200);
      } else {
        c.classList.add("scanning");
        setTimeout(function () {
          c.classList.remove("scanning");
          showResult(state.sign);
        }, 900);
      }
    });

    $("btnSay").addEventListener("click", function () {
      if (!state.sign) { toast("先识别一块招牌"); return; }
      if (!("speechSynthesis" in window)) { toast("本浏览器不支持语音朗读"); return; }
      var u = new SpeechSynthesisUtterance(state.sign.yue);
      u.lang = "zh-HK"; u.rate = 0.85;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
      toast("朗读：" + state.sign.yue + "（" + state.sign.jyut + "）· 音色取决于系统语音包");
    });

    $("btnWhy").addEventListener("click", function () {
      if (!state.sign) { toast("先识别一块招牌"); return; }
      var why = $("rWhy");
      why.style.display = "block";
      why.innerHTML = "“" + esc(state.sign.text) + "”为什么这样写？——" +
        esc(state.sign.layers.etym) +
        '<br><span class="muted">（真实产品在此展开：异体字、正俗字、旧式印刷习惯、译名读音变化，并给出出处。）</span>';
      toast("打开：为什么这样写");
    });

    $("btnSave").addEventListener("click", function () {
      if (!state.sign) { toast("先识别一块招牌"); return; }
      HKI.passport.addSign(state.sign);
    });

    $("btnCam").addEventListener("click", function () {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        toast("此环境不支持相机（需 https 或 localhost）");
        return;
      }
      navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })
        .then(function (stream) {
          state.camStream = stream;
          var v = $("view");
          v.srcObject = stream; v.style.display = "block";
          $("camHint").style.display = "none";
          $("frame").style.display = "block";
          toast("相机就绪：对准招牌后点「对准并识别」");
        })
        .catch(function (err) {
          toast("相机不可用：" + (err && err.name ? err.name : "未知错误") + "，可改用样本点读");
        });
    });

    $("btnStop").addEventListener("click", function () {
      if (state.camStream) {
        state.camStream.getTracks().forEach(function (t) { t.stop(); });
        state.camStream = null;
      }
      var v = $("view");
      v.srcObject = null; v.style.display = "none";
      $("camHint").style.display = "block";
      $("frame").style.display = "none";
      toast("相机已关闭");
    });
  })();

  /* ================================================================
     上环一线
     ================================================================ */
  var VERS = [["adult", "成人版"], ["child", "儿童版"], ["learn", "学习者版"]];

  function renderRoute() {
    var list = $("routeList");
    list.innerHTML = HKI.route.map(function (r, i) {
      return '' +
        '<div class="stop" data-i="' + i + '">' +
          '<div class="head">' +
            '<div class="no">' + esc(r.no) + "</div>" +
            '<div><div class="nm">' + esc(r.name) + "</div>" +
              '<div class="muted" style="font-size:12px">' + esc(r.hook) + "</div></div>" +
            '<div class="mt">' + esc(r.meta) + "</div>" +
            '<div class="chk">✓</div>' +
          "</div>" +
          '<div class="body">' +
            '<div class="quote-line">【开讲句】' + esc(r.hook) + "</div>" +
            '<div class="vers" data-i="' + i + '">' + VERS.map(function (v, k) {
              return '<button data-k="' + v[0] + '"' + (k === 0 ? ' class="on"' : "") + ">" + v[1] + "</button>";
            }).join("") + "</div>" +
            '<div class="script" id="scr-' + i + '">' + esc(r.adult) + "</div>" +
            '<div class="task-box"><b>本关任务：</b>' + esc(r.task) + "<br><b>语用任务：</b>" + esc(r.use) + "</div>" +
            '<table class="fact-table">' +
              "<tr><td>断言</td><td>" + esc(r.fact[0]) + "</td></tr>" +
              "<tr><td>出处</td><td>" + esc(r.fact[1]) + "</td></tr>" +
              "<tr><td>置信度</td><td>" + esc(r.fact[2]) + "</td></tr>" +
            "</table>" +
            '<div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap">' +
              '<button class="btn teal small" data-done="' + i + '">标记完成这一站 ✓</button>' +
              '<button class="btn small" data-open-sign="' + i + '">顺路读一块牌</button>' +
            "</div>" +
          "</div>" +
        "</div>";
    }).join("");

    var d = store.read();
    HKI.route.forEach(function (r, i) {
      if (d.stations.indexOf(i) >= 0) list.children[i].classList.add("done");
    });
  }

  document.addEventListener("click", function (e) {
    var head = e.target.closest(".stop .head");
    if (head) {
      var stop = head.parentNode;
      stop.classList.toggle("open");
      return;
    }
    var vb = e.target.closest(".vers button");
    if (vb) {
      var idx = parseInt(vb.parentNode.getAttribute("data-i"), 10);
      var k = vb.getAttribute("data-k");
      vb.parentNode.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b === vb); });
      var r = HKI.route[idx];
      var text = k === "child" ? r.child : k === "learn" ? r.learn : r.adult;
      var box = $("scr-" + idx);
      if (box) box.textContent = text;
      return;
    }
    var done = e.target.closest("[data-done]");
    if (done) {
      var i2 = parseInt(done.getAttribute("data-done"), 10);
      HKI.passport.completeStation(i2);
      done.closest(".stop").classList.add("done");
      return;
    }
    var openSign = e.target.closest("[data-open-sign]");
    if (openSign) { HKI.ui.go("sign"); toast("回到「读招牌」，读到的东西会自动进护照"); }
  });

  /* ================================================================
     城市伙伴
     ================================================================ */
  function renderAgents() {
    $("agentGrid").innerHTML = HKI.agents.map(function (a) {
      return '<div class="agent" data-id="' + a.id + '">' +
        '<div class="an">' + esc(a.name) + "</div>" +
        '<div class="ar">' + esc(a.role) + "</div>" +
        '<div class="at">' + esc(a.tone) + "</div>" +
      "</div>";
    }).join("");
    $("agentGrid").addEventListener("click", function (e) {
      var el = e.target.closest(".agent");
      if (el) openAgent(el.getAttribute("data-id"));
    });
  }

  function openAgent(id) {
    var a = HKI.agents.filter(function (x) { return x.id === id; })[0];
    if (!a) return;
    state.agent = a;
    $("dAgent").textContent = a.name;
    $("dRole").textContent = a.role;
    $("dTone").textContent = a.tone;
    $("chat").innerHTML = '<div class="msg bot">' + esc(a.greet) + "</div>";
    $("quick").innerHTML = a.qa.map(function (q, i) {
      return '<button data-qi="' + i + '">' + esc(q[0]) + "</button>";
    }).join("") + '<button data-qi="-1">随便聊聊</button>';
    $("askInput").value = "";
    $("drawer").classList.add("show");
    HKI.passport.render();
  }

  function pushMsg(text, who) {
    var d = document.createElement("div");
    d.className = "msg " + (who || "bot");
    d.textContent = text;
    $("chat").appendChild(d);
    $("chat").scrollTop = $("chat").scrollHeight;
  }

  function replyFor(a, text) {
    var t = String(text).toLowerCase();
    var hits = a.qa.filter(function (q) {
      var k = q[0].toLowerCase();
      return t.indexOf(k) >= 0 || k.indexOf(t) >= 0 && t.length >= 2;
    });
    if (hits.length) {
      return hits.map(function (q) { return q[1]; }).slice(0, 2).join("\n");
    }
    return fallbackFor(a);
  }

  function fallbackFor(a) {
    var m = {
      xi: "这个问题很好，但我不想用一句漂亮话糊过去。我先给你一个方向：这条街的来历，通常藏在两块石头里——一块碑，一块路牌。你愿意和我一起找吗？",
      shi: "呢样嘢我识少少，唔敢乱讲。不如咁：你讲个价钱，我教你点落单，好过听我吹。",
      cheng: "行程问题你给我时间、预算、体力三个数，剩下的我来排；摸不准就按最保守的走。",
      xue: "这个问题我没把握。规矩是：不确定的事，我宁可说不知道——来，换一个我知道的字。",
      li: "这种事没有标准答案，只有场合恰当不恰当。你告诉我对方是谁、你想要什么，我给你两个选项。",
      an: "安全的事我不开玩笑：如果你现在有危险，打 999。如果没有，我在。",
      ah: "别问我太多，问这座城市。走两步，你就有答案了。"
    }[a.id] || "这个我还没学会——但“愿意听两句吗？”这句话我是真心的。换一个问题，或者点上面的推荐问题。";
    return m;
  }

  function askAgent() {
    var input = $("askInput");
    var v = input.value.trim();
    if (!v || !state.agent) return;
    pushMsg(v, "me");
    input.value = "";
    setTimeout(function () {
      pushMsg(replyFor(state.agent, v), "bot");
    }, 260);
  }

  $("quick").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-qi]");
    if (!b || !state.agent) return;
    var qi = parseInt(b.getAttribute("data-qi"), 10);
    if (qi < 0) { pushMsg("随便聊聊", "me"); setTimeout(function () { pushMsg(fallbackFor(state.agent), "bot"); }, 240); return; }
    var q = state.agent.qa[qi];
    pushMsg(q[0], "me");
    setTimeout(function () { pushMsg(q[1], "bot"); }, 240);
  });

  $("askInput").addEventListener("keydown", function (e) {
    if (e.key === "Enter") askAgent();
  });

  /* ================================================================
     前世今生 & 术语
     ================================================================ */
  function renderTimeline() {
    $("timeline").innerHTML = HKI.timeline.map(function (t) {
      return '<div class="tl-item">' +
        "<h3>" + esc(t[1]) + "</h3>" +
        '<div class="h">' + esc(t[4]) + "</div>" +
        '<div class="d">' + esc(t[2]) + "</div>" +
        '<div class="n">今生可踏足：' + esc(t[3]) + "</div>" +
      "</div>";
    }).join("");
    $("terms").innerHTML = TBL || "";
  }
  var TBL = HKI.terms.map(function (t) {
    return "<li><b>" + esc(t[0]) + "</b>（" + esc(t[1]) + "）—— " + esc(t[2]) + "</li>";
  }).join("");

  /* ================================================================
     初始化
     ================================================================ */
  renderRoute();
  renderAgents();
  renderTimeline();
  buildSamples();
  HKI.passport.render();
  HKI.state = state;
})();
