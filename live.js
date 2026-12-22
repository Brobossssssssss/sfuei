/* sfuei, app vera: la mappa arriva dal vivo da OpenFreeMap (nel prototipo era impacchettata in map/*.json).
   Questo file va caricato dopo lib/maplibre-gl.js e prima di app.js: registra lui il protocollo "sf"
   e fa ignorare la registrazione che app.js fa per i pacchetti. */
window.SF_LIVE = (() => {
  const OFM = 'https://tiles.openfreemap.org';
  const FONT = { NotoSansBold: 'Noto Sans Bold', NotoSansRegular: 'Noto Sans Regular', NotoSansItalic: 'Noto Sans Italic' };
  const empty = () => ({ data: new ArrayBuffer(0) });
  /* L'indirizzo delle tessere cambia a ogni aggiornamento settimanale: lo si chiede una volta all'apertura. */
  let tpl = null;
  const tiles = () => tpl ||= fetch(OFM + '/planet').then(r => r.ok ? r.json() : Promise.reject(new Error('mappa ' + r.status)))
    .then(j => j.tiles[0]).catch(err => { tpl = null; throw err; });
  const get = async (url, ac) => {
    const r = await fetch(url, { signal: ac?.signal });
    if (r.status === 404 || r.status === 204) return empty();
    if (!r.ok) throw new Error('mappa ' + r.status);
    return { data: await r.arrayBuffer() };
  };
  const serve = async (p, ac) => {
    const path = p.url.slice(5);                       // "sf://" in meno
    if (path.startsWith('fonts/')) {
      const m = path.slice(6, -4).match(/^(.+)-(\d+-\d+)$/);
      return m ? get(`${OFM}/fonts/${encodeURIComponent(FONT[m[1]] || m[1])}/${m[2]}.pbf`, ac) : empty();
    }
    const [z, x, y] = path.slice(6, -4).split('/');
    return get((await tiles()).replace('{z}', z).replace('{x}', x).replace('{y}', y), ac);
  };
  const add = maplibregl.addProtocol.bind(maplibregl);
  add('sf', serve);
  maplibregl.addProtocol = (name, fn) => { if (name !== 'sf') add(name, fn); };
  tiles().catch(() => {});
  return { tiles: OFM };
})();
