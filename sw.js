/* 香江文脉 · 离线包（Service Worker）
   - 应用壳 + 端侧引擎（vendor）预缓存
   - 语言包（tessdata）与 CDN 资源：首次联网后缓存，之后离线可用
   - 模型 API 请求一律直连，不进缓存 */
const CACHE = "hki-shell-v15";
const PRECACHE = [
  "./",
  "./index.html",
  "./assets/site.config.js",
  "./assets/v2.css",
  "./assets/styles.css",
  "./assets/data.js",
  "./assets/api.js",
  "./assets/tess.js",
  "./assets/voice.js",
  "./assets/i18n.js",
  "./assets/charts.js",
  "./assets/tour.js",
  "./assets/world.js",
  "./assets/app.js",
  "./vendor/tesseract.min.js",
  "./vendor/worker.min.js",
  "./vendor/tesseract-core-simd-lstm.wasm.js",
  "./manifest.webmanifest",
  "./assets/icon.svg"
];
const CROSS_CACHEABLE = [
  "tessdata.projectnaptha.com",   // 语言包（chi_tra 等）
  "cdn.jsdelivr.net",
  "unpkg.com"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(PRECACHE.map((url) => cache.add(url).catch(() => null)))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // 跨域：仅对白名单资源做缓存（语言包 / CDN）
  if (url.origin !== self.location.origin) {
    if (!CROSS_CACHEABLE.some((h) => url.hostname === h || url.hostname.endsWith("." + h))) return;
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => null);
          return res;
        });
      })
    );
    return;
  }

  // 导航请求：网络优先，失败回退应用壳
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put("./index.html", copy)).catch(() => null);
        return res;
      }).catch(() => caches.match("./index.html").then((r) => r || caches.match("./")))
    );
    return;
  }

  // 同源静态资源：stale-while-revalidate
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => null);
        }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "skipWaiting") self.skipWaiting();
});
