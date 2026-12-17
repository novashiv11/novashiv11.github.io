// Kissa service worker: versioned precache, cache-first, offline. VERSION must equal js/changelog.js VERSION.
const VERSION = "2.4.0";
const CACHE = `kissa-${VERSION}`;
const FILES = [
  "./", "index.html", "app.css", "ui.css", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png",
  "js/app.js", "js/demo.js", "js/demo-tour.js", "js/demo-seed.js", "js/theme.js", "js/core.js", "js/ui.js", "js/i18n.js", "js/lang.js", "js/changelog.js", "js/model.js", "js/db.js", "js/game.js", "js/narrator.js", "js/prompts.js", "js/motion.js", "js/term.js", "js/tour.js", "js/brand.js", "js/paths.js", "js/insights.js", "js/seal.js", "js/lock.js", "js/year.js", "js/yearcard.js", "js/photos.js", "js/photoutil.js", "js/photoview.js", "js/links.js", "js/search.js", "js/knowledge.js", "js/richtext.js", "js/picker.js", "js/linkui.js", "js/recall.js", "js/calibrate.js", "js/rules.js", "js/capture.js", "js/people.js", "js/maplayout.js",
  "i18n/en.js", "i18n/hi.js", "i18n/hinglish.js", "i18n/es.js", "i18n/ar.js", "js/views/today.js", "js/views/story.js", "js/views/form.js", "js/views/page.js", "js/views/cast.js", "js/views/you.js", "js/views/more.js", "js/views/paths.js", "js/views/ask.js", "js/views/print.js", "js/views/lock.js", "js/views/year.js", "js/views/photoedit.js", "js/views/viewer.js", "js/views/threads.js", "js/views/search.js", "js/views/rules.js", "js/views/rulekit.js", "js/views/inbox.js", "js/views/voicebox.js", "js/views/peoplebook.js", "js/views/map.js",
];

self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("kissa-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", (e) => { if (e.data === "SKIP_WAITING") self.skipWaiting(); });
// Share Target: a share from another app is a POST to ./share. It is kept on this phone (never fetched, never sent), then the reader is
// sent to the Loose pages. Photos stay raw here (a service worker has no canvas); they are re-encoded when the page is filed.
const LIM = { max: 100, text: 4000, title: 140, url: 2000, images: 4, image: 26214400 }; // = INBOX in js/capture.js (tests keep them equal)
const SHARE_PATH = new URL("./share", self.registration.scope).pathname;
const idb = (rq) => new Promise((res, rej) => { rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); });
function openDb() { // same stores as js/db.js (schema 4), so whichever opens the book first leaves it complete
  const rq = indexedDB.open("kissa", 4);
  rq.onupgradeneeded = () => {
    const db = rq.result, has = (n) => db.objectStoreNames.contains(n);
    if (!has("entries")) { const s = db.createObjectStore("entries", { keyPath: "id" }); s.createIndex("date", "date"); s.createIndex("kind", "kind"); }
    if (!has("cast")) db.createObjectStore("cast", { keyPath: "id" });
    if (!has("settings")) db.createObjectStore("settings", { keyPath: "key" });
    if (!has("photos")) db.createObjectStore("photos", { keyPath: "id" }).createIndex("entryId", "entryId");
    if (!has("rules")) db.createObjectStore("rules", { keyPath: "id" });
    if (!has("inbox")) db.createObjectStore("inbox", { keyPath: "id" });
    if (!has("voice")) db.createObjectStore("voice", { keyPath: "id" }).createIndex("entryId", "entryId");
  };
  return idb(rq);
}
async function takeShare(req) {
  let q = "";
  try {
    const f = await req.formData();
    const s = (k, n) => { const v = f.get(k); return typeof v === "string" ? Array.from(v.trim()).slice(0, n).join("") : ""; };
    const raw = (k) => { const v = f.get(k); return typeof v === "string" ? v.trim() : ""; };
    const text = s("text", LIM.text), url = s("url", LIM.url), title = s("title", LIM.title);
    const notes = { big: 0, extra: 0, cut: Array.from(raw("text")).length > LIM.text || Array.from(raw("url")).length > LIM.url || Array.from(raw("title")).length > LIM.title };
    const images = [];
    for (const x of f.getAll("files")) {
      if (!x || typeof x !== "object" || !/^image\//.test(x.type || "")) continue;
      if (x.size > LIM.image) notes.big++; else if (images.length >= LIM.images) notes.extra++; else images.push(new Blob([x], { type: x.type })); // a plain Blob: no file name
    }
    if (!text && !url && !title && !images.length) q = "?empty=1";
    else {
      const db = await openDb();
      try {
        const n = await idb(db.transaction("inbox").objectStore("inbox").count());
        if (n >= LIM.max) q = "?full=1";
        else {
          const tx = db.transaction("inbox", "readwrite");
          tx.objectStore("inbox").put({ id: `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, text, url, title, images, receivedAt: new Date().toISOString(), src: "share", notes });
          await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = tx.onabort = () => rej(tx.error); });
        }
      } finally { db.close(); }
    }
  } catch { q = "?err=1"; }
  return Response.redirect(new URL(`./#/inbox${q}`, self.registration.scope).href, 303);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method === "POST" && new URL(req.url).origin === location.origin && new URL(req.url).pathname === SHARE_PATH) { e.respondWith(takeShare(req)); return; }
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: true })).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match("index.html"))));
});
