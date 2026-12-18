// Linework (Shiv's pro app) service worker: works offline. Only touches caches named "pro-*". Bump VERSION after any change.
const VERSION = "pro-1";
const FILES = ["./", "index.html", "app.css", "app.js", "read.js", "world.js", "engine.js", "cv.json", "projects.json", "mind.json", "icon.svg", "manifest.webmanifest"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("pro-") && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// Network first, so a new version shows at once; the cache answers when offline. The public plan is cached too.
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (!u.pathname.startsWith("/pro/") && u.pathname !== "/manager/plan.json") return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then((x) => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
