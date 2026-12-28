/* sfuei ha cambiato casa (https://sfuei.github.io/). Questo file resta solo per chi aveva già aperto il sito vecchio:
   svuota quello che il service worker di prima aveva messo da parte e si toglie da solo. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))).then(() => self.registration.unregister())));
