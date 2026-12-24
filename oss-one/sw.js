// OSS ONE service worker: the sample works offline (say, on bad conference Wi-Fi). Bump VERSION after any change here.
const VERSION = "oss-one-6";
const FILES = ["./", "index.html", "app.css", "app.js", "delivery.js", "inbox.js", "estate.js", "demo.js", "demo-tour.js", "icon.svg", "manifest.webmanifest"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("oss-one-") && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// Network first, so a new version shows at once; the cache answers when offline.
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || !u.pathname.startsWith("/oss-one/")) return;
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(VERSION).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
