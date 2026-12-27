/* sfuei: service worker minimo. Fa una cosa sola: se si apre l'app senza rete mostra la pagina «Sei senza rete»
   invece dell'errore del browser. Non tiene in memoria né l'app né gli eventi: ogni file arriva sempre dalla rete,
   così una versione nuova si vede subito. */
const NOME = 'sfuei-senza-rete-1';
const FILE = ['offline.html', 'icon/icon-192.png', 'font/londrina-solid.woff2'];
self.addEventListener('install', ev => { ev.waitUntil(caches.open(NOME).then(c => c.addAll(FILE))); self.skipWaiting(); });
self.addEventListener('activate', ev => ev.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== NOME) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', ev => {
  const r = ev.request, u = new URL(r.url);
  if (u.origin !== location.origin) return;
  /* apertura di una pagina: rete, e se la rete manca la pagina di cortesia */
  if (r.mode === 'navigate') { ev.respondWith(fetch(r).catch(() => caches.match('offline.html'))); return; }
  /* i due file che servono alla pagina di cortesia: dalla rete, e se manca dalla copia messa da parte */
  if (FILE.some(f => u.pathname.endsWith('/' + f))) ev.respondWith(fetch(r).catch(() => caches.match(r, { ignoreSearch: true })));
});
