// Offline support: cache the game files, use the network first so updates arrive.
// Pictures come from the art cache that the loading screen in index.html fills (one cache per build).
var CACHE = 'aldvaren-v39', ART = 'aldvaren-art-';
var FILES = ['./', 'index.html', 'build.json', 'data.js', 'engine.js', 'art.js', 'meta.js', 'ui.js', 'tutorial.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); })); self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return k.indexOf('aldvaren-v') === 0 && k !== CACHE ? caches.delete(k) : null; })); }).then(function () { return self.clients.claim(); }));
});
function fromArt(req) { // newest build's cache first
  return caches.keys().then(function (ks) {
    ks = ks.filter(function (k) { return k.indexOf(ART) === 0; }).sort().reverse();
    return (function next(i) { return i >= ks.length ? null : caches.open(ks[i]).then(function (c) { return c.match(req); }).then(function (m) { return m || next(i + 1); }); })(0);
  });
}
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || e.request.headers.has('range')) return;
  // the loading screen asks with cache "no-cache" when it fills the art cache: that must reach the network
  if (/\/img\/[^?]*\.webp$/.test(e.request.url)) { if (e.request.cache !== 'no-cache') e.respondWith(fromArt(e.request).then(function (m) { return m || fetch(e.request); })); return; }
  e.respondWith(fetch(e.request).then(function (r) {
    if (r.ok) { var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }).catch(function () { }); }
    return r;
  }).catch(function () { return caches.match(e.request).then(function (m) { return m || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()); }); }));
});
