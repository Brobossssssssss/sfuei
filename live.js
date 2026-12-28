/* sfuei, sito vero: la mappa arriva tessera per tessera, da file singoli in map/t e map/f.
   Nel prototipo le stesse tessere stanno in pochi pacchetti da 4-6 MB (map/*.json): troppo per un telefono.
   I file li prepara strumenti/tessere.py a partire dai pacchetti. Questo script va caricato dopo
   lib/maplibre-gl.js e prima di app.js: registra lui il protocollo "sf" e fa ignorare la registrazione di app.js.

   Se la rete inciampa non si resta senza cartina: l'elenco delle tessere si richiede finché non arriva (le tessere
   intanto aspettano, non falliscono), e una tessera che non arriva si ritenta tre volte. */
window.SF_LIVE = (() => {
  const base = new URL('map/', document.baseURI).href;
  const empty = () => ({ data: new ArrayBuffer(0) });
  const pausa = ms => new Promise(r => setTimeout(r, ms));
  const ATTESE = [800, 2000, 5000, 10000];
  /* un elenco (tessere o glifi): insiste finché non arriva; dal secondo tentativo salta la memoria del browser */
  const list = async u => {
    for (let i = 0; ; i++) {
      try { const r = await fetch(base + u, i ? { cache: 'reload' } : undefined); if (r.ok) return await r.json(); console.warn('mappa: ' + u + ' risponde ' + r.status); }
      catch (e) { console.warn('mappa: ' + u + ' non arriva, riprovo', e); }
      await pausa(ATTESE[Math.min(i, ATTESE.length - 1)]);
    }
  };
  /* un file della mappa: ritenta se la rete cade o il server è in affanno (429, 5xx); un 404 è una risposta vera */
  const prendi = async (url, ac) => {
    for (let i = 0; ; i++) {
      try { const r = await fetch(url, { signal: ac?.signal, ...(i ? { cache: 'reload' } : {}) }); if (r.ok || (r.status < 500 && r.status !== 429) || i >= 3) return r; }
      catch (e) { if (ac?.signal?.aborted || i >= 3) throw e; }
      await pausa(ATTESE[i]);
    }
  };
  const tiles = list('index.json'), fonts = list('fonts.json').then(a => new Set(a));
  const serve = async (p, ac) => {
    const path = p.url.slice(5);                       // "sf://" in meno
    if (path.startsWith('fonts/')) {
      const name = path.slice(6, -4);                  // es. Caveat-0-255
      if (!(await fonts).has(name)) return empty();
      const r = await prendi(base + 'f/' + encodeURIComponent(name) + '.pbf', ac);
      return r.ok ? { data: await r.arrayBuffer() } : empty();
    }
    const key = path.slice(6, -4);                     // z/x/y
    if (!((await tiles)[key])) return empty();
    const r = await prendi(base + 't/' + key + '.bin', ac);
    if (!r.ok) return empty();
    return { data: await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() };
  };
  const add = maplibregl.addProtocol.bind(maplibregl);
  add('sf', serve);
  maplibregl.addProtocol = (name, fn) => { if (name !== 'sf') add(name, fn); };
  return { tiles: base };
})();
