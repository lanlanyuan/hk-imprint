# 香江文脉 HK Imprint 🇭🇰

> 一款以**语言学为底层设计逻辑**的文旅文教多智能体应用演示。
> 「读懂一条街，胜过打卡十座城。」

**在线体验 → https://lanlanyuan.github.io/hk-imprint/**

**模型代理（服务端，密钥不出服务器）→ https://47.83.150.22.nip.io/healthz**
站点已内置该代理（ssets/site.config.js），**访客打开即用、无需填任何密钥**；如需自带密钥，点「⚙ 模型」即可回退直连。

---

## v1.1 新能力

| 能力 | 说明 | 状态 |
|---|---|---|
| **真实 OCR（多目标）** | 拍照 → 视觉模型识别画面内多块招牌（归一化坐标框）→ 角标点选 → 三层释义 | ✅ 真实模型 |
| **真实 LLM 人格对话** | 十二位伙伴各有系统人设与通用事实纪律；未配置密钥自动回退规则回复 | ✅ 真实模型 |
| **招牌墙** | 按年代 / 行业 / 字体筛选；OCR 撞见的新招牌自动进「我的收集」 | ✅ |
| **离线包骨架** | Service Worker 缓存应用壳与数据；断网仍可读本地样本库 | ✅ |
| 读招牌 · 三层释义 | 本地牌匾库＝人工核验版（事实卡）；未知招牌＝AI 生成（明确标注） | ✅ |
| 上环一线 · 8 站讲稿 | 成人 / 儿童 / 学习者三版 + 读牌任务 + 事实卡 | ✅ |
| 学习护照 | 读牌/走站/任务沉淀，导出个人手记 | ✅ |

## 如何启用真实模型（重要：密钥不进仓库）

站点是纯静态页，**没有任何密钥写在代码里**。打开站点后：

1. 点右上角 **⚙ 模型**
2. 填 `Endpoint`（默认已填）、`模型 ID`（`u2-flash`）、`API Key`
3. 点 **测试连接** → 成功后 **保存**
4. 密钥只写入你这台浏览器 `localStorage`，只会作为 `Authorization` 头发给上面的 endpoint

> 公共电脑用完请点「清除密钥」。想换模型/端点随时可改（OpenAI 兼容即可）。

## v1.2 新增

| 能力 | 说明 | 是否需要密钥 |
|---|---|---|
| **离线端侧 OCR** | tesseract.js（引擎本地 3.9MB）+ `chi_tra` 语言包（首次联网按需拉取，SW 缓存后离线可用）；竖排合并、归一化框选 | ❌ 不需要 |
| **跟读纠音** | TTS 播放粤语 → Web Speech 采集 → 字符相似度打分 + 差异高亮 + 粤拼声调提示；≥60 分自动入护照 | ❌ 不需要 |
| **语音输入** | 城市伙伴抽屉里的 🎤，识别语言 `zh-HK`，可直接发问 | ❌ 不需要 |
| **服务端代理模式** | 设置里填「服务端代理地址」即走代理，浏览器完全不碰密钥；代理代码见独立仓库 `hk-imprint-proxy` | —— |

> 浏览器支持：语音识别需 Chrome / Edge / 安卓 Chrome（iOS Safari 暂不支持，会提示改用跟读）；端侧 OCR 全支持。

## 服务端代理（一劳永逸不暴露密钥）

```bash
git clone https://github.com/lanlanyuan/hk-imprint-proxy.git
cd hk-imprint-proxy && cp .env.example .env && nano .env   # 填 U2_API_KEY
sudo cp hk-imprint-proxy.service /etc/systemd/system/ && sudo systemctl enable --now hk-imprint-proxy
# Caddy 自动 HTTPS：/etc/caddy/Caddyfile 见 Caddyfile.example
```

然后在站点「⚙ 模型」里把**服务端代理地址**填成 `https://api.你的域名.com`，无需 Key。
详细步骤（含阿里云选型、安全组、限流、密钥轮换）：代理仓库的 `README.md`。

## v1.3 新增

| 能力 | 说明 |
|---|---|
| **站点默认代理（④）** | 改 `assets/site.config.js` 一行 `defaultProxyUrl: "https://api.你的域名.com"`，全站访客打开即用，**不需要填任何配置**；设置里可勾选「不使用站点默认代理」回退 |
| **URL 参数覆盖** | `?proxy=https://xxx` 可临时指定代理，方便联调；`site.config.js` 里可关闭 |
| **手动框选（⑤）** | 读牌页「框选区域」：在画面上拖一个框，只把框内那块送去识别（在线/端侧均可选）。弱光、斜拍、多招牌场景命中率明显更高 |

> 部署系统建议：**Ubuntu 22.04 纯净系统**（不选 WordPress / LNMP / 宝塔）；挑了 Docker 镜像也可，代理仓库带 `docker-compose.yml`。

## 技术要点

- 端点：`https://maas-api.unisound.com/v1/chat/completions`（OpenAI 兼容，浏览器直连；已确认 CORS 回显）
- 关闭推理链以保证速度：`chat_template_kwargs.enable_thinking=false`
- 视觉 OCR 要求严格 JSON 数组（0–1000 归一化 box），客户端做稳健解析 + 边界钳制
- 实测：OCR ≈1.9s、未知招牌释义 ≈2.5s、人格对话 ≈2.8s（2027-01 于 HKG 出口测得）

## 本地运行

```bash
python serve.py 8777      # http://127.0.0.1:8777
# 或
python -m http.server 8777 --directory app
```

相机需 https 或 localhost；Pages 为 https，手机可直接用。

## 目录

```
app/
  index.html              单页应用（含设置面板 / 招牌墙 / 弹层）
  sw.js                   离线包 Service Worker
  manifest.webmanifest    PWA 清单
  assets/api.js           模型接入层：设置存储 / OCR / 释义 / 人格对话 / 错误映射
  assets/app.js           交互层：相机抓帧、多目标点选、牌墙、护照、离线降级
  assets/data.js          内容层：8 块牌匾 + 8 站讲稿 + 12 伙伴 + 7 锚点
  assets/styles.css       设计系统
serve.py                  带 UTF-8 charset 的静态服务器
DEPLOY.md                 部署说明（Vercel / Netlify / Pages）
```

## 如实说明（边界）

- 未知招牌的释义是**模型生成**，会标注「AI 生成 · 未经核验」；置信度低时应作线索而非结论。
- 离线包目前只含应用壳与本地数据，**端侧 OCR 模型属 v1.2 范围**（见 PRD F-09）。
- 历史上仍是「湿街市」的业态会不断变化；数据条目均带置信度与「待核」提示。
- 用户数据仅存浏览器，不上传服务器，无第三方追踪。

## 配套文档

- 《香江文脉 · 产品设计说明书 V1.0》11 章 + 附录
- 《读招牌计划 · PRD V1.0》（v1.1 的实现依据：SCR-01/03/05、F-06/07/09、埋点、DoD）
- 《上环一线 · 讲解脚本 V1.0》8 站逐站口播稿
- 《香江文脉 · 路演稿》封面 + 10 页

---

*本项目为产品设计说明书配套演示，非官方产品。*

## v2.0 路演版（2027-01）

为参加「智赋香江 AI 智能体应用大赛」教育与文化创意赛道重做视觉与叙事：

- 新主题层 `assets/v2.css`：深墨蓝 + 霓虹青金 + 玻璃质感 + 入場動效
- **评委演示模式**：右下角「▶ 评委演示」，10 步自动聚焦讲解（技术完整性 / 场景可行性 / 商业化 / 可复制性）
- 新增 **商业方案页**（收入结构 donut、LTV/CAC、飞轮、路线图）与 **学习看板**（DCR、词汇增量、香江 Bench 对照）
- **三语切换** 繁 / 简 / EN（界面骨架）
- 首页新增天际线 Hero、指标条、评委关注四件事对齐表
