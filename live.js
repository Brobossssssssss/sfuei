/* sfuei, sito vero: la mappa arriva tessera per tessera, da file singoli in map/t e map/f.
   Nel prototipo le stesse tessere stanno in pochi pacchetti da 4-6 MB (map/*.json): troppo per un telefono.
   I file li prepara strumenti/tessere.py a partire dai pacchetti. Questo script va caricato dopo
   lib/maplibre-gl.js e prima di app.js: registra lui il protocollo "sf" e fa ignorare la registrazione di app.js. */
window.SF_LIVE = (() => {
  const base = new URL('map/', document.baseURI).href;
  const empty = () => ({ data: new ArrayBuffer(0) });
  const list = u => fetch(base + u).then(r => r.ok ? r.json() : Promise.reject(new Error('mappa ' + r.status)));
  const tiles = list('index.json'), fonts = list('fonts.json').then(a => new Set(a));
  tiles.catch(() => {}); fonts.catch(() => {});
  const serve = async (p, ac) => {
    const path = p.url.slice(5);                       // "sf://" in meno
    if (path.startsWith('fonts/')) {
      const name = path.slice(6, -4);                  // es. Caveat-0-255
      if (!(await fonts).has(name)) return empty();
      const r = await fetch(base + 'f/' + encodeURIComponent(name) + '.pbf', { signal: ac?.signal });
      return r.ok ? { data: await r.arrayBuffer() } : empty();
    }
    const key = path.slice(6, -4);                     // z/x/y
    if (!((await tiles)[key])) return empty();
    const r = await fetch(base + 't/' + key + '.bin', { signal: ac?.signal });
    if (!r.ok) return empty();
    return { data: await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() };
  };
  const add = maplibregl.addProtocol.bind(maplibregl);
  add('sf', serve);
  maplibregl.addProtocol = (name, fn) => { if (name !== 'sf') add(name, fn); };
  return { tiles: base };
})();
