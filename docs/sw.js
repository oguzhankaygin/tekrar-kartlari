const ONBELLEK = 'tekrar-kartlari-v3';
const DOSYALAR = [
  './', './index.html', './stil.css', './app.js', './sw.js', './.nojekyll',
  './manifest.webmanifest', './ikon.svg', './ikon-192.png', './ikon-512.png',
  './lib/ayikla.js', './lib/tekrar.js', './lib/claude.js', './lib/veri.js', './lib/ornekler.js',
  './lib/transkript.js', './lib/transkript-claude.js', './lib/transkript-disari.js',
];

self.addEventListener('install', olay => {
  olay.waitUntil(caches.open(ONBELLEK).then(onbellek => onbellek.addAll(DOSYALAR)));
});

self.addEventListener('activate', olay => {
  olay.waitUntil((async () => {
    for (const ad of await caches.keys()) {
      if (ad.startsWith('tekrar-kartlari-') && ad !== ONBELLEK) await caches.delete(ad);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', olay => {
  const istek = olay.request;
  if (istek.method !== 'GET' || new URL(istek.url).origin !== self.location.origin) return;
  olay.respondWith((async () => {
    const onbellek = await caches.open(ONBELLEK);
    let yanit;
    try { yanit = await fetch(istek); }
    catch {
      return (await onbellek.match(istek, { ignoreSearch: true })) ?? Response.error();
    }
    if (yanit.ok) {
      try { await onbellek.put(istek, yanit.clone()); }
      catch { /* Ağ yanıtı, önbellek doluyken de kullanılabilir. */ }
    }
    return yanit;
  })());
});
