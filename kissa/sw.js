// Kissa service worker: versioned precache, cache-first, offline. VERSION must equal js/changelog.js VERSION.
const VERSION = "2.2.2";
const CACHE = `kissa-${VERSION}`;
const FILES = [
  "./", "index.html", "app.css", "ui.css", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png",
  "js/app.js", "js/demo.js", "js/demo-tour.js", "js/demo-seed.js", "js/theme.js", "js/core.js", "js/ui.js", "js/i18n.js", "js/lang.js", "js/changelog.js", "js/model.js", "js/db.js", "js/game.js", "js/narrator.js", "js/prompts.js", "js/motion.js", "js/term.js", "js/tour.js", "js/brand.js", "js/paths.js", "js/insights.js", "js/seal.js", "js/lock.js", "js/year.js", "js/yearcard.js", "js/photos.js", "js/photoutil.js", "js/photoview.js", "js/links.js", "js/search.js", "js/knowledge.js", "js/richtext.js", "js/picker.js", "js/linkui.js", "js/recall.js", "js/calibrate.js", "js/rules.js",
  "i18n/en.js", "i18n/hi.js", "i18n/hinglish.js", "i18n/es.js", "i18n/ar.js", "js/views/today.js", "js/views/story.js", "js/views/form.js", "js/views/page.js", "js/views/cast.js", "js/views/you.js", "js/views/more.js", "js/views/paths.js", "js/views/ask.js", "js/views/print.js", "js/views/lock.js", "js/views/year.js", "js/views/photoedit.js", "js/views/viewer.js", "js/views/threads.js", "js/views/search.js", "js/views/rules.js", "js/views/rulekit.js",
];

self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("kissa-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", (e) => { if (e.data === "SKIP_WAITING") self.skipWaiting(); });
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: true })).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match("index.html"))));
});
