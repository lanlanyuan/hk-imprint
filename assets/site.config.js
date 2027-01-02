/* ============================================================
   站点配置：部署后改这一行，全站访客自动使用服务端代理
   —— 密钥永不进入此文件，代理模式下浏览器不需要任何密钥
   ============================================================ */
window.HKI_SITE = {
  // 部署 server/proxy.js 并配好域名/HTTPS 后，把下面改成你的地址（不要带结尾斜杠的 /v1）
  // 例：defaultProxyUrl: "https://api.example.com"
  defaultProxyUrl: "",

  // 默认模型（评审时展示用；可在「⚙ 模型」覆盖）
  defaultModel: "u2-flash",

  // 是否允许访客通过 URL 参数 ?proxy=https://xxx 临时指定代理（便于联调，默认开启）
  allowProxyQueryParam: true
};
