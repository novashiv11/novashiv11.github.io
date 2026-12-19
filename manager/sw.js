// App Manager service worker. Bump VERSION after changing any file in /manager/.
const VERSION = 'mgr-v53';
const SHELL = ['/manager/', '/manager/index.html', '/manager/manifest.webmanifest', '/manager/icon.svg', '/manager/icon-192.png', '/manager/icon-512.png', '/manager/safeurl.js', '/manager/demo.js', '/manager/demo-seed.js', '/manager/demo-tour.js', '/manager/plan.html', '/manager/plan.js', '/manager/plan.json', '/manager/plan.css', '/manager/names.html', '/manager/names.js', '/manager/names.json', '/manager/walk.js', '/manager/walk.json', '/manager/pulse.js', '/manager/pulse.json', '/manager/tabs.js', '/manager/nudge.js', '/manager/ideas.js', '/manager/engine.js', '/manager/owner.js', '/manager/control.js', '/manager/mode.js', '/manager/ui.css', '/manager/soulforge.js', '/manager/stack.js', '/manager/stack.json', '/manager/status-faq.json', '/manager/tips.json', '/manager/mission.css', '/manager/mission.js', '/manager/update.js'];
const SHELL = ['/manager/', '/manager/index.html', '/manager/manifest.webmanifest', '/manager/icon.svg', '/manager/icon-192.png', '/manager/icon-512.png', '/manager/safeurl.js', '/manager/demo.js', '/manager/demo-seed.js', '/manager/demo-tour.js', '/manager/plan.html', '/manager/plan.js', '/manager/plan.json', '/manager/plan.css', '/manager/names.html', '/manager/names.js', '/manager/names.json', '/manager/walk.js', '/manager/walk.json', '/manager/pulse.js', '/manager/pulse.json', '/manager/tabs.js', '/manager/nudge.js', '/manager/ideas.js', '/manager/engine.js', '/manager/owner.js', '/manager/control.js', '/manager/mode.js', '/manager/ui.css', '/manager/soulforge.js', '/manager/stack.js', '/manager/stack.json', '/manager/status-faq.json', '/manager/tips.json', '/manager/codex.js', '/manager/codex.css'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('mgr-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())
    // tell open pages a new version is in control: update.js reloads them at a safe moment (never mid-typing)
    .then(() => self.clients.matchAll({ type: 'window' })).then(cs => cs.forEach(c => c.postMessage({ type: 'mgr-version', version: VERSION }))));
});
self.addEventListener('message', e => { if (e.data && e.data.type === 'mgr-version?' && e.source) e.source.postMessage({ type: 'mgr-version', version: VERSION }); });

// Only the manager's own files are handled: network first, cache when offline.
// GitHub API calls, apps.json and other apps' pages go straight to the network.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith('/manager/')) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(res => {
      // Never let an error page (404/500) replace a good cached copy.
      if (!res.ok) return caches.match(e.request, { ignoreSearch: true }).then(r => r || res);
      const copy = res.clone();
      caches.open(VERSION).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('/manager/')))
  );
});
