// Photo Guide service worker: lets the page open with no signal.
// Network first, so a newer version is always used when the phone is online. On a weak signal it waits at most
// NET_WAIT_MS for the network, then opens the saved copy; the network answer still refreshes the copy for next
// time (audit A3). With no saved copy yet, it keeps waiting for the network.
// It only ever fetches this app's own files. Photos never pass through it.
const VERSION = '0.15.0';
const CACHE = 'photo-guide-v' + VERSION;
const NET_WAIT_MS = 3000;
const FILES = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const saved = () => caches.match(e.request, { ignoreSearch: true });
  const net = fetch(e.request);
  // The copy is taken before the page reads the answer, and the helper stays awake until it is stored.
  e.waitUntil(net.then(r => { if (r.ok) { const copy = r.clone(); return caches.open(CACHE).then(c => c.put(e.request, copy)); } }).catch(() => {}));
  const offline = () => saved().then(m => m || caches.match('./index.html'));
  e.respondWith(new Promise(resolve => {
    let done = false;
    const answer = r => { if (!done && r) { done = true; resolve(r); } };
    const timer = setTimeout(() => saved().then(answer), NET_WAIT_MS);
    net.then(r => { clearTimeout(timer); answer(r); })
      .catch(() => { clearTimeout(timer); offline().then(m => { if (m) answer(m); else answer(Response.error()); }); });
  }));
});
