
const CACHE = "bt-mxqokc8x-demo-138c6559";
const BASE = "/biketheory-ie";
const PRECACHE = ["/biketheory-ie/","/biketheory-ie/practice/","/biketheory-ie/quick/","/biketheory-ie/plan/","/biketheory-ie/start/","/biketheory-ie/mock/","/biketheory-ie/review/","/biketheory-ie/progress/","/biketheory-ie/pricing/","/biketheory-ie/account/","/biketheory-ie/results/","/biketheory-ie/practice/learner-rules/","/biketheory-ie/practice/car-learner/","/biketheory-ie/practice/pro-driver/","/biketheory-ie/practice/alcohol-drugs-fatigue/","/biketheory-ie/practice/law-penalties/","/biketheory-ie/practice/speed-distance/","/biketheory-ie/practice/road-signs/","/biketheory-ie/practice/markings-junctions/","/biketheory-ie/practice/bike-control/","/biketheory-ie/practice/car-control/","/biketheory-ie/practice/truck-handling/","/biketheory-ie/practice/bus-handling/","/biketheory-ie/practice/bus-passengers/","/biketheory-ie/practice/surfaces-weather/","/biketheory-ie/practice/hazard-awareness/","/biketheory-ie/practice/gear-checks/","/biketheory-ie/practice/car-checks/","/biketheory-ie/practice/truck-checks/","/biketheory-ie/practice/tractor/","/biketheory-ie/practice/emergencies/","/biketheory-ie/practice/eco-riding/","/biketheory-ie/theory-test/car/","/biketheory-ie/theory-test/motorbike/","/biketheory-ie/theory-test/truck/","/biketheory-ie/theory-test/bus/","/biketheory-ie/theory-test/truckbus/"];
const EXTRA = ["/biketheory-ie/demo.js","/biketheory-ie/demo-seed.js","/biketheory-ie/demo-tour.js"];

self.addEventListener("install", (e) => {
  // Cache each page plus the JS/CSS it references, so pages also work (hydrate) offline.
  e.waitUntil(
    caches.open(CACHE).then(async (c) => {
      const assets = new Set();
      await Promise.all(
        PRECACHE.map(async (path) => {
          try {
            // A time limit, so one stalled download on bad mobile data can't block offline mode forever.
            const res = await fetch(path, { signal: AbortSignal.timeout(20000) });
            if (!res.ok) return;
            const html = await res.clone().text();
            // Chunk names appear plain and inside escaped JSON (ending in a backslash), so stop at either.
            for (const part of html.split(BASE + "/_next/static/").slice(1)) assets.add(BASE + "/_next/static/" + part.split(/["'\\ )]/)[0]);
            await c.put(path, res);
          } catch {}
        })
      );
      await Promise.all(
        [...assets, ...EXTRA].map((a) =>
          fetch(a, { signal: AbortSignal.timeout(20000) })
            .then((r) => (r.ok ? c.put(a, r) : undefined))
            .catch(() => {})
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("bt-") && k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

const put = (req, res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; };

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;

  // Static assets: cache-first.
  if (url.pathname.startsWith(BASE + "/_next/static/") || /\.(png|svg|ico|woff2?)$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => put(req, res))));
    return;
  }

  // Pages: network-first, falling back to the cached page when offline.
  e.respondWith(
    fetch(req).then((res) => put(req, res)).catch(async () => {
      const hit = await caches.match(req, { ignoreSearch: true });
      if (hit) return hit;
      // Map router payload requests (…/index.txt, __next.*.txt) back to their page.
      const dir = url.pathname.replace(/[^/]*\.txt$/, "");
      const page = await caches.match(dir.endsWith("/") ? dir : dir + "/");
      if (req.mode === "navigate") return page || (await caches.match(BASE + "/practice/")) || Response.error();
      // Answering a router request with HTML makes Next fall back to a full page load, served from cache.
      return page ? new Response(page.body, { headers: page.headers }) : Response.error();
    })
  );
});
