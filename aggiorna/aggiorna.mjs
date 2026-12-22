#!/usr/bin/env node
/* sfuei · aggiornamento degli eventi, ogni mattina, senza AI.
   Legge i calendari pubblici elencati in fonti.json (The Events Calendar di WordPress, /wp-json/tribe/events/v1/events),
   tiene solo gli eventi con orario certo in una sala di luoghi.json (indirizzo e posizione verificati a mano)
   e riscrive ../eventi.json con gli stessi campi di SF.EVENTS in data.js.
   Quello che non può verificare da solo non entra: finisce in da-controllare.json, con il motivo.

   Uso:  node aggiorna/aggiorna.mjs
         node aggiorna/aggiorna.mjs --da aggiorna/prova --esci /tmp/x --adesso 2026-12-23T05:00:00Z   (prova senza rete)
   Serve Node 20 o più recente. Nessuna dipendenza. */
process.env.TZ = 'Europe/Rome';              // data.js usa l'ora locale: deve essere quella italiana
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';

const QUI = path.dirname(fileURLToPath(import.meta.url));
const arg = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : undefined; };
const DA = arg('da');                         // cartella con <chiave>.json al posto della rete
const ESCI = arg('esci');                     // dove scrivere (predefinito: la radice del repo e questa cartella)
const ADESSO = arg('adesso') ? Date.parse(arg('adesso')) : Date.now();
const RADICE = path.resolve(QUI, '..');
const F_EVENTI = path.join(ESCI || RADICE, 'eventi.json');
const F_STATO = path.join(ESCI || QUI, 'stato.json');
const F_DUBBI = path.join(ESCI || QUI, 'da-controllare.json');
const MIN = 60e3, ORA = 3600e3, GIORNO = 24 * ORA;
/* Friuli Venezia Giulia, con un po' di margine: fuori da qui un evento non entra. */
const REGIONE = { lat: [45.55, 46.70], lon: [12.30, 13.95] };

const leggi = async (f, alt) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return alt; } };
const pausa = ms => new Promise(r => setTimeout(r, ms));

/* ---------- testo ---------- */
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', laquo: '«', raquo: '»',
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', egrave: 'è', eacute: 'é', agrave: 'à', igrave: 'ì', ograve: 'ò', ugrave: 'ù', euro: '€' };
const entita = s => String(s ?? '')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
const testo = html => entita(String(html ?? '').replace(/<br\s*\/?>/gi, ', ').replace(/<\/(p|div|li|h\d)>/gi, ' ').replace(/<[^>]*>/g, ''))
  .replace(/\s+/g, ' ').replace(/\s+,/g, ',').replace(/,(\s*,)+/g, ',').trim();
/* chiave di confronto: minuscole, senza accenti né punteggiatura */
const norma = s => entita(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const PICCOLE = new Set('di del dello della dei degli delle da dal dalla e ed il lo la i gli le un una uno in a ad al alla con per su tra fra o col coi nel nello nella nei negli nelle sul sullo sulla sui sulle come che non si se ma the of and'.split(' '));
/* I titoli TUTTI IN MAIUSCOLO diventano leggibili; le sigle corte da sole restano come sono. */
function titolo(html) {
  let t = testo(html).replace(/\s*\[[^\]]*\]\s*$/, '').replace(/^[,\s]+|[,\s]+$/g, '');
  const parole = t.split(' ');
  const maiusc = p => /[A-ZÀ-Ý]/.test(p) && p === p.toUpperCase();
  for (let i = 0; i < parole.length;) {
    if (!maiusc(parole[i])) { i++; continue; }
    let j = i; while (j < parole.length && (maiusc(parole[j]) || !/[A-Za-zÀ-ÿ]/.test(parole[j]))) j++;
    const lettere = parole.slice(i, j).join('').replace(/[^A-ZÀ-Ý]/g, '').length;
    if (j - i > 1 || lettere > 4) for (let k = i; k < j; k++) {
      const p = parole[k].toLowerCase();
      const dopoPunto = k > i && /[.!?:–—-]$/.test(parole[k - 1]);                 // dopo un punto o un trattino si riparte con la maiuscola
      parole[k] = k > i && !dopoPunto && PICCOLE.has(p.replace(/[^a-zà-ÿ]/g, '')) ? p : p.replace(/(^|[“"(\-])([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase());
    }
    i = j;
  }
  return parole.join(' ').replace(/'/g, '’');
}

/* ---------- tempo ---------- */
const utc = s => { const m = /^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d):(\d\d)$/.exec(s || ''); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : NaN; };
const roma = ms => { const d = new Date(ms); return { g: d.getDay(), h: d.getHours(), min: d.getMinutes() }; };
const pad = n => String(n).padStart(2, '0');
const giornoApi = ms => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} 00:00:00`; };
const quando = ms => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };

/* ---------- prezzo: solo se la fonte lo dice ---------- */
const euro = v => { const m = /(\d+)(?:[.,](\d{1,2}))?/.exec(String(v ?? '')); if (!m) return null; const c = (m[2] || '').padEnd(2, '0'); return m[1] + (c && c !== '00' ? ',' + c : '') + ' €'; };
function prezzo(ev, fonte, desc) {
  const cost = testo(ev.cost);
  if (/grat|liber|free/i.test(cost)) return ['f'];
  const campi = fonte.prezzo_campi && ev.custom_fields && !Array.isArray(ev.custom_fields) ? Object.values(ev.custom_fields) : [];
  const voci = [];
  for (const [etichetta, nome] of Object.entries(fonte.prezzo_campi || {})) {
    const c = campi.find(x => norma(x?.label) === norma(etichetta)), v = c && euro(c.value);
    if (v) voci.push(nome ? `${nome} ${v}` : v);
  }
  if (voci.length) return ['p', voci.join(', ')];
  if (/\d/.test(cost)) return ['p', euro(cost) || cost];
  if (/(ingresso|entrata|partecipazione)\s+(è\s+)?(gratuit[oa]|liber[oa]|gratis)/i.test(desc))
    return /esaurimento/i.test(desc) ? ['f', 'fino a esaurimento dei posti'] : ['f'];
  return undefined;
}

/* ---------- età: solo se la fonte la scrive. '3+' = dai 3 anni, '1-3' = da 1 a 3 anni ---------- */
function eta(txt) {
  let m = /\bda(?:i|gli)?\s+(\d{1,2})\s+(?:a|ai|agli)\s+(\d{1,2})\s+anni/i.exec(txt) || /\b(\d{1,2})\s?[-–\/]\s?(\d{1,2})\s+anni/i.exec(txt);
  if (m && +m[1] < +m[2] && +m[2] <= 18) return `${+m[1]}-${+m[2]}`;
  m = /\b(?:dai|dagli)\s+(\d{1,2})\s+anni(?!\s+d[ie]l?l?[aeo]?\b)/i.exec(txt) || /\bda\s+(\d{1,2})\s+anni\s+in\s+su/i.exec(txt) || /\bet[aà]\s+consigliata:?\s+(?:da(?:i|gli)?\s+)?(\d{1,2})\b/i.exec(txt);
  return m && +m[1] >= 1 && +m[1] <= 16 ? `${+m[1]}+` : undefined;
}

/* ---------- lettura di una fonte ---------- */
async function scarica(fonte, cfg) {
  if (DA) { const j = await leggi(path.join(DA, fonte.chiave + '.json')); if (!j) throw new Error('manca il file di prova'); return j.events || []; }
  const host = new URL(fonte.api).host;
  let url = `${fonte.api}?per_page=50&start_date=${encodeURIComponent(giornoApi(ADESSO))}&end_date=${encodeURIComponent(giornoApi(ADESSO + (cfg.giorni + 1) * GIORNO))}`;
  const tutti = [];
  for (let pagina = 0; url && pagina < 8; pagina++) {
    if (new URL(url).host !== host) break;
    if (pagina) await pausa(1500);
    const r = await fetch(url, { headers: { 'User-Agent': cfg.user_agent || 'aggiorna-eventi/1.0', Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
    if (r.status === 404 && pagina) break;
    if (!r.ok) throw new Error('risposta ' + r.status);
    const j = await r.json();
    if (!Array.isArray(j.events)) throw new Error('risposta senza elenco di eventi');
    tutti.push(...j.events);
    url = j.next_rest_url;
  }
  return tutti;
}

/* ---------- da evento della fonte a evento dell'app ---------- */
function categoria(ev, fonte, nonPreviste) {
  const nomi = x => (Array.isArray(x) ? x : []).map(c => norma(c.name));
  const cat = nomi(ev.categories), tag = nomi(ev.tags);
  for (const [nome, r] of Object.entries(fonte.etichette || {})) if (tag.includes(norma(nome))) return r;
  for (const [nome, r] of Object.entries(fonte.categorie || {})) if (cat.includes(norma(nome))) return r;
  for (const c of ev.categories || []) nonPreviste.add(`${fonte.chiave}: ${entita(c.name)}`);
  return fonte.predefinito || { c: 'cultura' };
}
function luogo(ev, fonte, luoghi) {
  const v = ev.venue && !Array.isArray(ev.venue) ? ev.venue : null;
  if (!v || !v.venue) return fonte.luogo_fisso ? luoghi[fonte.luogo_fisso] : null;
  const chiavi = [norma(v.venue), norma(`${v.venue} ${v.city || ''}`)];
  return Object.values(luoghi).find(l => (l.nomi || []).some(n => chiavi.includes(norma(n)))) || null;
}
function converti(ev, fonte, cfg, luoghi, dubbi, nonPreviste) {
  const t = titolo(ev.title), s0 = utc(ev.utc_start_date), e0 = utc(ev.utc_end_date);
  const v = ev.venue && !Array.isArray(ev.venue) ? ev.venue : {};
  const dubbio = motivo => { if (!(s0 < ADESSO) && !mano.some(m => m.src1?.u === ev.url)) dubbi.push({ fonte: fonte.chiave, id: ev.id, titolo: t, quando: Number.isFinite(s0) ? quando(s0) : null, motivo,
    luogo: v.venue ? { nome: entita(v.venue), indirizzo: entita(v.address || ''), citta: entita(v.city || '') } : null, url: ev.url }); return []; };
  if (!t || !ev.id || !/^https:\/\//.test(ev.url || '')) return [];
  if (!Number.isFinite(s0)) return dubbio('orario non leggibile');
  if (fonte.modo === 'sagra') return sagra(ev, fonte, luoghi, dubbio, t, s0, e0, v);
  if (ev.all_day) return dubbio('tutto il giorno, senza orario');
  const r = categoria(ev, fonte, nonPreviste);
  if (r.salta) return [];
  const o = roma(s0);
  if (r.scuole && o.g >= 1 && o.g <= 5 && o.h < 14) return [];       // matinée per le scuole
  const l = luogo(ev, fonte, luoghi);
  if (!l) return dubbio(v.venue ? 'sala non ancora in luoghi.json' : 'la fonte non indica la sala');
  const [lon, lat] = l.ll;
  if (!(lat >= REGIONE.lat[0] && lat <= REGIONE.lat[1] && lon >= REGIONE.lon[0] && lon <= REGIONE.lon[1])) return dubbio('fuori regione');
  const kids = !!r.kids, durata = (kids ? cfg.durata_minuti.bambini : cfg.durata_minuti.predefinita) * MIN;
  /* Fine: se la fonte la dà (e ha senso) si usa; se manca si stima, solo per far scadere il pin, e si segna 'o'. */
  let repliche = [[s0, e0, undefined]];
  const lungo = e0 - s0;
  if (!(lungo > 0)) repliche = [[s0, s0 + durata, 'o']];
  else if (lungo > 12 * ORA) {
    const giorni = Math.round(lungo / GIORNO), fineO = roma(e0);
    if (giorni > 4 || fineO.h !== o.h || fineO.min !== o.min) return dubbio('dura più giorni');
    repliche = []; const d = new Date(s0);                          // stessa ora ogni sera: una replica al giorno
    for (let i = 0; i <= giorni; i++) { const x = new Date(d); x.setDate(d.getDate() + i); repliche.push([+x, +x + durata, 'o']); }
  }
  const desc = testo(ev.description);
  const pr = prezzo(ev, fonte, desc);
  const anni = eta([...(Array.isArray(ev.categories) ? ev.categories : []).map(c => entita(c.name)), t, desc].join(' · '));
  const d = fonte.estratto && desc ? (desc.length > 170 ? desc.slice(0, 170).replace(/\s+\S*$/, '') + '…' : desc)
    : `Dal calendario di ${fonte.nome}. Programma e dettagli sul sito della fonte.`;
  return repliche.map(([s, e, f], i) => ({ id: `a-${fonte.chiave}-${ev.id}${i ? '-' + (i + 1) : ''}`, c: r.c || 'cultura', t: t + (r.dopo_titolo || ''), s, e, p: l.p, ll: [lon, lat], d, g: 0, a: l.a,
    tag: r.tag, f, demo: false, price: pr, kids, eta: anni, src1: { n: fonte.nome, u: ev.url }, own: false, auto: true }));
}

/* ---------- sagre (fonti con "modo": "sagra") ----------
   Una sagra dura più giorni e la fonte mette orari di comodo (dalle 8 alle 23:30): diventa UNA riga per tutta la durata,
   con f:'t' (l'app non mostra l'orario e non la dà per "in corso") e il genere "Sagra". Il punto sulla mappa è quello della fonte,
   se cade in regione; se manca, vale una voce di luoghi.json con lo stesso nome, altrimenti la sagra va tra quelle da controllare. */
function sagra(ev, fonte, luoghi, dubbio, t, s0, e0, v) {
  const num = x => { const n = parseFloat(x); return Number.isFinite(n) ? n : NaN; };
  let lat = num(v.geo_lat ?? v.lat), lon = num(v.geo_lng ?? v.geo_lon ?? v.lng ?? v.lon);
  const paese = entita(v.city || '').trim(), via = entita(v.address || '').replace(/,?\s*Italia$/i, '').trim();
  let p = entita(v.venue || '').replace(/\s*\([A-Z]{2}\)\s*$/, '').trim() || paese, a = via && paese && !norma(via).includes(norma(paese)) ? `${via}, ${paese}` : via || paese || p;
  const noto = luogo(ev, {}, luoghi);
  if (noto) { [lon, lat] = noto.ll; p = noto.p; a = noto.a; }
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return dubbio('la fonte non dà il punto sulla mappa');
  if (!(lat >= REGIONE.lat[0] && lat <= REGIONE.lat[1] && lon >= REGIONE.lon[0] && lon <= REGIONE.lon[1])) return dubbio('fuori regione');
  if (!p || !a) return dubbio('la fonte non indica il luogo');
  if (!(e0 > s0)) e0 = s0 + 12 * ORA;
  if (e0 - s0 > 20 * GIORNO) return dubbio('dura più di venti giorni');
  const r = fonte.predefinito || {};
  t = t.replace(/\(([A-Za-z]{2})\)/g, (m, x) => `(${x.toUpperCase()})`);            // la sigla della provincia resta maiuscola
  return [{ id: `a-${fonte.chiave}-${ev.id}`, c: r.c || 'cibo', t, s: s0, e: e0, p, ll: [lon, lat], d: `Dal calendario di ${fonte.nome}. Giorni, orari e programma sul sito della fonte.`, g: 0, a,
    tag: r.tag || 'Sagra', f: 't', sagra: true, demo: false, kids: false, src1: { n: fonte.nome, u: ev.url }, own: false, auto: true }];
}

/* ---------- raccolte (fonti con "tipo": "raccolta") ----------
   Siti che non rispondono ai server ma solo a un browser di casa: una volta ogni tanto si leggono a mano e si salva qui accanto un file di testo,
   una riga per evento:  indirizzo^titolo^organizzatore^lat,lon^categorie^primo giorno^ultimo giorno^ora^comune^luogo^prezzo^pubblico
   (giorni AAAAMMGG; ultimo giorno vuoto se è lo stesso; prezzo "f" = gratis, "p:testo" = a pagamento). Qui niente rete: il programma
   toglie da solo ciò che è finito. Con l'ora e un giorno solo l'evento ha il suo orario; altrimenti f:'t', cioè "orari sul sito". */
const GENERI = [[/mercatin/i, 'feste', 'Mercatino'], [/presep/i, 'feste', 'Presepe'], [/fiaccolat|lucciolat/i, 'feste', 'Fiaccolata'], [/pignar|fal[oò]\b|fogher|panevin|pan e vin|femenate|cabossa/i, 'feste', 'Falò dell’Epifania'],
  [/befan|epifani|pechtra/i, 'feste', 'Epifania'], [/capodanno|fine anno/i, 'feste', 'Capodanno'], [/visit[ae] guidat/i, 'cultura', 'Visita guidata'], [/concert|coral|\bcoro\b|\bbanda\b|sinfonic|nativitas/i, 'musica', 'Concerto']];
async function leggiRaccolta(fonte, cfg) {
  let txt; try { txt = await readFile(path.join(QUI, fonte.file), 'utf8'); } catch { return { letti: 0, eventi: [] }; }
  const giorno = (g, h = 0, m = 0) => /^\d{8}$/.test(g) ? +new Date(+g.slice(0, 4), g.slice(4, 6) - 1, +g.slice(6), h, m) : NaN;
  const fuori = []; let letti = 0;
  for (const riga of txt.split('\n')) {
    if (!riga.trim() || riga.startsWith('#')) continue;
    letti++;
    const [slug, tit, org, punto, cat = '', g1, g2, ora, comune, posto, costo, pubblico = ''] = riga.split('^').map(x => x.trim());
    const [lat, lon] = (punto || '').split(',').map(Number), o = /^(\d\d):(\d\d)$/.exec(ora || '');
    if (!slug || !tit || !comune || !posto || !(lat >= REGIONE.lat[0] && lat <= REGIONE.lat[1] && lon >= REGIONE.lon[0] && lon <= REGIONE.lon[1])) continue;
    const piu = g2 && g2 !== g1;
    let s = o ? giorno(g1, +o[1], +o[2]) : giorno(g1, 9), e = piu ? giorno(g2, 23) : o ? s + cfg.durata_minuti.predefinita * MIN : giorno(g1, 23);
    if (!Number.isFinite(s) || !(e > s)) continue;
    const t = tit.charAt(0).toUpperCase() + tit.slice(1), [, c, tag] = GENERI.find(([re]) => re.test(t)) || [0, 'feste', 'Festa tradizionale'];
    const kids = /famigli|bambin/i.test(pubblico) || (cat.includes('F') && /babbo natale|befana|bambin|favol|laborator|caccia al tesoro/i.test(t));
    fuori.push({ id: `a-${fonte.chiave}-${slug}`, c, t, s, e, p: posto, ll: [lon, lat], g: 0,
      d: `Dal calendario eventi di ${fonte.nome}${org ? '. Organizza: ' + org : ''}. ${piu || !o ? 'Giorni, orari' : 'Programma'} e dettagli sul sito della fonte.`,
      a: norma(posto).includes(norma(comune)) ? posto : `${posto}, ${comune}`, tag, f: piu || !o ? 't' : 'o', demo: false,
      price: costo === 'f' ? ['f'] : costo?.startsWith('p:') ? ['p', costo.slice(2).trim()] : undefined, kids, src1: { n: fonte.nome, u: fonte.sito + slug }, own: false, auto: true });
  }
  return { letti, eventi: fuori, del: (/^#\s*letto:\s*(\S+)/m.exec(txt) || [])[1] };
}

/* ---------- ERT FVG: elenco delle serate del circuito (/wp-json/ertbot/v1/events) ----------
   Ogni serata dice paese e indirizzo del teatro abituale. Entra solo se paese + via sono in luoghi.json (nomi: "ERT <paese> <via>"):
   i paesi con più di una sala e la rassegna per bambini (che usa anche sale più piccole) restano da guardare a mano. */
async function leggiErt(fonte, cfg, luoghi, dubbi, nonPreviste) {
  let j;
  if (DA) { j = await leggi(path.join(DA, fonte.chiave + '.json')); if (!j) throw new Error('manca il file di prova'); }
  else {
    const r = await fetch(fonte.api, { headers: { 'User-Agent': cfg.user_agent || 'aggiorna-eventi/1.0', Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error('risposta ' + r.status);
    j = await r.json();
  }
  if (!Array.isArray(j.events)) throw new Error('risposta senza elenco di eventi');
  const fuori = [], letti = j.events.reduce((n, ev) => n + (ev.occurrences || []).length, 0);
  for (const ev of j.events) {
    const t = titolo(ev.title), generi = (ev.generi || []).map(norma);
    if (!t || !/^https:\/\//.test(ev.link || '')) continue;
    for (const o of ev.occurrences || []) {
      const s0 = /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(o.datetime || '') ? +new Date(o.datetime) : NaN;
      if (!Number.isFinite(s0) || s0 + 4 * ORA <= ADESSO || s0 > ADESSO + cfg.giorni * GIORNO) continue;
      const via = entita(o.indirizzo || '').split(/\n|\s[–-]\s/)[0].trim();
      const dubbio = motivo => { if (!mano.some(m => m.src1?.u === ev.link && Math.abs(m.s - s0) < 12 * ORA)) dubbi.push({ fonte: fonte.chiave, id: ev.id, titolo: t, quando: quando(s0), motivo,
        luogo: { nome: entita(o.teatro || ''), indirizzo: entita(o.indirizzo || '').replace(/\s+/g, ' '), citta: entita(o.citta || '') }, url: ev.link }); };
      if ((fonte.salta_generi || []).some(g => generi.includes(norma(g)))) { dubbio('rassegna da guardare a mano (sala ed età)'); continue; }
      const chiave = norma(`ERT ${o.teatro} ${via}`);
      const l = Object.values(luoghi).find(x => (x.nomi || []).some(n => norma(n) === chiave));
      if (!l) { dubbio('sala non ancora in luoghi.json'); continue; }
      const nome = Object.keys(fonte.generi || {}).find(g => generi.includes(norma(g)));
      if (!nome) for (const g of generi) if (!/^\d{4} \d{4}$/.test(g)) nonPreviste.add(`${fonte.chiave}: ${g}`);
      const r = nome ? fonte.generi[nome] : (fonte.predefinito || { c: 'cultura' });
      fuori.push({ id: `a-${fonte.chiave}-${ev.id}-${String(o.datetime).slice(0, 16).replace(/\D/g, '')}`, c: r.c || 'cultura', t, s: s0, e: s0 + cfg.durata_minuti.predefinita * MIN, p: l.p, ll: l.ll, g: 0,
        d: `Dal calendario di ${fonte.nome}. Programma, prezzi e biglietti sul sito della fonte.`, a: l.a, tag: r.tag, f: 'o', demo: false, kids: false, src1: { n: fonte.nome, u: ev.link }, own: false, auto: true });
    }
  }
  return { letti, eventi: fuori };
}

/* ---------- eventi raccolti a mano (data.js): vincono loro, niente doppioni ---------- */
async function aMano() {
  try { const SF = vm.runInNewContext(await readFile(path.join(RADICE, 'data.js'), 'utf8') + ';SF', { Date, Math, Object, Set, Map }); return SF.EVENTS.filter(e => !e.user); }
  catch (err) { console.log('data.js non letto, niente confronto con gli eventi a mano:', err.message); return []; }
}
const metri = (a, b) => { const k = Math.PI / 180, x = (a[0] - b[0]) * k * Math.cos((a[1] + b[1]) / 2 * k), y = (a[1] - b[1]) * k; return Math.hypot(x, y) * 6371000; };
const doppione = (e, mano) => mano.some(m => (m.src1?.u === e.src1.u && (e.f === 't' || Math.abs(m.s - e.s) < 12 * ORA)) || (e.f !== 't' && Math.abs(m.s - e.s) <= 20 * MIN && metri(m.ll, e.ll) < 300));

/* ---------- giro ---------- */
const cfg = await leggi(path.join(QUI, 'fonti.json'));
const luoghi = await leggi(path.join(QUI, 'luoghi.json'));
if (!cfg || !luoghi) { console.error('fonti.json o luoghi.json non leggibili'); process.exit(2); }
const prima = await leggi(F_EVENTI, []);
const statoPrima = await leggi(F_STATO, {});
const mano = await aMano();
const eventi = [], dubbi = [], nonPreviste = new Set();
const stato = { quando: new Date(ADESSO).toISOString(), fonti: {}, fallimenti: {} };
let primo = true;
for (const fonte of cfg.fonti) {
  const st = stato.fonti[fonte.chiave] = { letti: 0, entrati: 0, gia_a_mano: 0 };
  try {
    if (!primo && !DA) await pausa(1500); primo = false;
    let pronti;
    if (fonte.tipo === 'ertbot') { const x = await leggiErt(fonte, cfg, luoghi, dubbi, nonPreviste); st.letti = x.letti; pronti = x.eventi; }
    else if (fonte.tipo === 'raccolta') { const x = await leggiRaccolta(fonte, cfg); st.letti = x.letti; st.raccolta_del = x.del; pronti = x.eventi; }
    else { const grezzi = await scarica(fonte, cfg); st.letti = grezzi.length; pronti = grezzi.flatMap(ev => converti(ev, fonte, cfg, luoghi, dubbi, nonPreviste)); }
    const visti = new Set();
    for (const e of pronti) {
      if (e.e <= ADESSO || e.s > ADESSO + cfg.giorni * GIORNO || visti.has(e.id)) continue;
      if (eventi.some(x => x.s === e.s && x.p === e.p && (e.f !== 't' || norma(x.t) === norma(e.t)))) continue;   // stessa sala alla stessa ora: la fonte ha pubblicato due volte lo stesso evento
      visti.add(e.id);
      if (doppione(e, mano)) { st.gia_a_mano++; continue; }
      eventi.push(e); st.entrati++;
    }
  } catch (err) {
    /* Fonte irraggiungibile: restano i suoi eventi di ieri non ancora finiti, e si conta il giorno perso. */
    st.errore = String(err.message || err);
    const tenuti = prima.filter(e => e.id.startsWith(`a-${fonte.chiave}-`) && e.e > ADESSO && !doppione(e, mano));
    eventi.push(...tenuti); st.tenuti_da_ieri = tenuti.length;
    stato.fallimenti[fonte.chiave] = (statoPrima.fallimenti?.[fonte.chiave] || 0) + 1;
    console.log(`${fonte.chiave}: non letta (${st.errore})`);
  }
}
eventi.sort((a, b) => a.s - b.s || (a.id < b.id ? -1 : 1));
dubbi.sort((a, b) => (a.quando || '') < (b.quando || '') ? -1 : 1);
stato.totale = eventi.length; stato.da_controllare = dubbi.length; stato.categorie_non_previste = [...nonPreviste].sort();
const righe = a => '[\n' + a.map(x => JSON.stringify(x)).join(',\n') + '\n]\n';
if (ESCI) await mkdir(ESCI, { recursive: true });
const tutteGiu = cfg.fonti.every(f => stato.fonti[f.chiave].errore);
if (!tutteGiu) { await writeFile(F_EVENTI, righe(eventi)); await writeFile(F_DUBBI, righe(dubbi)); }
await writeFile(F_STATO, JSON.stringify(stato, null, 1) + '\n');
for (const [k, s] of Object.entries(stato.fonti)) console.log(`${k}: letti ${s.letti}, entrati ${s.entrati}, già a mano ${s.gia_a_mano}${s.errore ? ', ERRORE ' + s.errore : ''}`);
console.log(`eventi.json: ${eventi.length} eventi · da controllare: ${dubbi.length} · a mano in data.js: ${mano.length}`);
/* Il workflow diventa rosso (e GitHub avvisa per posta) se non si legge niente, o se una fonte manca da tre giorni di fila. */
if (tutteGiu || Object.values(stato.fallimenti).some(n => n >= 3)) process.exit(1);
