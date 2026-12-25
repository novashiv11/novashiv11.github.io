// App Manager service worker. Bump VERSION after changing any file in /manager/.
const VERSION = 'mgr-v122';
const SHELL = ['/manager/', '/manager/index.html', '/manager/manifest.webmanifest', '/manager/icon.svg', '/manager/icon-192.png', '/manager/icon-512.png', '/manager/safeurl.js', '/manager/tokens.css', '/manager/one.css', '/manager/theme.js', '/manager/themes/glass.css', '/manager/themes/stage.js', '/manager/themes/city.js', '/manager/themes/linework.js', '/manager/themes/scenes.js', '/manager/stroll.js', '/manager/themes/shelf.js', '/manager/themes/lights.js', '/manager/themes/grow.js', '/manager/themes/space.js', '/manager/themes/sea.js', '/manager/themes/north.js', '/manager/shell.css', '/manager/shell.js', '/manager/demo.js', '/manager/demo-seed.js', '/manager/demo-tour.js', '/manager/plan.html', '/manager/came.js', '/manager/learn.js', '/manager/today.js', '/manager/today.css', '/manager/news.js', '/manager/find.js', '/manager/finds.js', '/manager/finds.css', '/manager/atlas.js', '/manager/plansky.js', '/manager/plan.js', '/manager/plan.json', '/manager/plan.css', '/manager/names.html', '/manager/names.js', '/manager/names.json', '/manager/walk.js', '/manager/apps.js', '/manager/walk.json', '/manager/pulse.js', '/manager/pulse.css', '/manager/apps.css', '/manager/pulse.json', '/manager/tabs.js', '/manager/nudge.js', '/manager/ideas.js', '/manager/engine.js', '/manager/owner.js', '/manager/control.js', '/manager/mode.js', '/manager/ui.css', '/manager/soulforge.js', '/manager/stack.js', '/manager/stack.json', '/manager/status-faq.json', '/manager/tips.json', '/manager/mission.css', '/manager/mission.js', '/manager/codex.js', '/manager/codex.css', '/manager/ask.css', '/manager/ask.js', '/manager/update.js', '/manager/sync.js', '/manager/calm.js', '/manager/calm.css', '/manager/say.js', '/manager/projects.js', '/manager/projects.css', '/manager/lawsky.js', '/manager/umbra.js', '/manager/hqsky.js', '/manager/cockpit.js', '/manager/cockpit.css', '/manager/umbra.css', '/manager/dak.css', '/manager/yousky.js', '/manager/you.js', '/manager/map.js', '/manager/map.css', '/manager/world.js', '/manager/world.css', '/manager/home.js'];

const NUM = +VERSION.match(/\d+$/)[0], HOME = '/manager/', WAIT = 2500; // WAIT: a weak signal can take a request and never answer. After this long the saved copy is shown
const cacheOf = n => VERSION.replace(/\d+$/, n), numOf = k => +(/^mgr-v(\d+)$/.exec(k) || [0, 0])[1];
const keyOf = path => /\.(js|css)$/.test(path) ? path + '?v=' + NUM : path; // scripts and styles are saved under their own version, the same address index.html asks for

// ONE VERSION RULE: index.html names the version of its scripts and styles (?v=NN), and each version has its own cache, mgr-vNN, that is filled whole.
// A script of version NN comes from cache NN or from the network, never from another version's cache. A new index.html is shown only when all its files are here too.
const verOf = html => +(/\bshell\.js\?v=(\d+)/.exec(html) || [0, 0])[1];
const GIVEUP = 15000; // a request that hangs is dropped after this long, so the next one does not wait behind it
const take = async (url, mode, stop) => { const a = stop || new AbortController(); setTimeout(() => a.abort(), GIVEUP); const r = await fetch(url, { cache: mode, signal: a.signal }); if (!r.ok || r.redirected) throw new Error('no answer'); return r; };
const page = html => new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(VERSION), html = await (await take('/manager/index.html', 'no-cache')).text();
  if (verOf(html) !== NUM) throw new Error('index.html is of another version'); // half a release has arrived: the browser tries again at the next visit
  await Promise.all(SHELL.map(async u => { const k = keyOf(u); if (u === HOME || u.endsWith('index.html') || k !== u && await c.match(k)) return; await c.put(k, await take(k, k === u ? 'no-cache' : 'default')); }));
  await c.put(HOME, page(html)); // last: a saved page means that everything it needs is saved
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => {
  // the version before this one stays until the next: a page of it may still be loading
  e.waitUntil(caches.keys().then(keys => { const old = Math.max(0, ...keys.map(numOf).filter(n => n < NUM)); return Promise.all(keys.filter(k => k.startsWith('mgr-') && k !== VERSION && k !== cacheOf(old)).map(k => caches.delete(k))); }).then(() => self.clients.claim())
    // tell open pages a new version is in control: update.js reloads them at a safe moment (never mid-typing)
    .then(() => self.clients.matchAll({ type: 'window' })).then(cs => cs.forEach(c => c.postMessage({ type: 'mgr-version', version: VERSION }))));
});
self.addEventListener('message', e => { if (e.data && e.data.type === 'mgr-version?' && e.source) e.source.postMessage({ type: 'mgr-version', version: VERSION }); });

// A newer index.html came: fetch everything it names into its own cache, then it may be shown. A visit never waits for the hanging requests of the one before.
const busy = {};
async function stage(html, n) {
  const c = await caches.open(cacheOf(n)), names = new Set([...html.matchAll(/(?:src|href)="([\w-]+\.(?:js|css))\?v=(\d+)"/g)].filter(m => +m[2] === n).map(m => HOME + m[1] + '?v=' + n)), again = busy[n]; busy[n] = (again || 0) + 1;
  try { await Promise.all([...names].map(async u => { if (!await c.match(u)) await c.put(u, await take(u, again ? 'no-store' : 'default')); })); } finally { busy[n]--; }
}

// The page from the network. The same version: it refreshes the saved copy. A newer one: all its files first. Older or not ours (a login page of some Wi-Fi): the saved copy.
let asking = null;
async function fresh(saved) {
  if (asking) asking.abort(); const mine = asking = new AbortController();
  const html = await (await take(HOME, 'no-cache', mine)).text().finally(() => { if (asking === mine) asking = null; }), n = verOf(html);
  if (n === NUM) { if (saved) await (await caches.open(VERSION)).put(HOME, page(html)); return page(html); }
  if (n > NUM) { self.registration.update().catch(() => {}); if (saved) await stage(html, n); return page(html); } // the new worker saves itself; update.js reloads an open page at a safe moment
  if (saved) throw new Error('not a page to show'); return page(html);
}
const late = ms => new Promise((_, no) => setTimeout(no, ms, new Error('too slow')));

async function screen(e) {
  const saved = await caches.open(VERSION).then(c => c.match(HOME)), net = fresh(!!saved); e.waitUntil(net.catch(() => {})); // it goes on in the background after the saved copy is shown
  if (!saved) return net.catch(() => fetch(e.request));
  return Promise.race([net, late(WAIT)]).catch(() => saved);
}
async function part(e, url) {
  const v = /^\?v=(\d+)$/.exec(url.search);
  if (v) { // a script or a style of one version: it never changes, so the saved copy is the right one, at once
    const names = await caches.keys(), hit = names.includes(cacheOf(v[1])) && await caches.open(cacheOf(v[1])).then(c => c.match(url.pathname + url.search));
    return hit || fetch(e.request);
  }
  const key = keyOf(url.pathname), saved = SHELL.includes(url.pathname) && await caches.open(VERSION).then(c => c.match(key));
  if (!saved) return fetch(e.request);
  if (/\.(js|css|html)$/.test(url.pathname)) return saved; // plan.html and names.html with their files: one set, new with the next version
  // small data files and icons: the network first, the saved copy when it fails or is slow
  const net = fetch(e.request, { cache: 'no-cache' }).then(async r => { if (!r.ok) throw new Error('no answer'); await (await caches.open(VERSION)).put(key, r.clone()); return r; }); // an error page never replaces a good copy
  e.waitUntil(net.catch(() => {})); return Promise.race([net, late(WAIT)]).catch(() => saved);
}

// Only the manager's own files are handled. GitHub API calls, apps.json and other apps' pages go straight to the network and are never saved.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(HOME)) return;
  e.respondWith(url.pathname === HOME || url.pathname === '/manager/index.html' ? screen(e) : part(e, url));
});
