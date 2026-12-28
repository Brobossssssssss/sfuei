{
const { H, M, day, CATS, EVENTS, NOTES, TOWNS, SRC, MARKS = [] } = SF;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('sfuei.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('sfuei.' + k, JSON.stringify(v)); } catch {} }
};
const wide = matchMedia('(min-width: 900px)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const boot = window.claude?.hot?.data ?? {};
const cloud = window.SFCloud || null;
const R = { pins: [], go: {}, mine: new Set(), notes: {}, still: {}, marks: [], pv: {}, ok: false };

/* ---------- stato ---------- */
let mine = store.get('pins', []).map(e => (e.e === null ? { ...e, e: Infinity } : e));
let going = store.get('going', []);
let myNotes = store.get('notes', {});
let still = store.get('still', []);
let nick = store.get('nick', '');
let myMarks = store.get('marks', []);   // note lasciate da me (solo senza bacheca condivisa)
let mvotes = store.get('mvotes', {});    // id nota → 1 utile, -1 inutile
let pvotes = store.get('pvotes', {});    // id posto → 1 vale la visita, -1 si può saltare (per ora solo su questo dispositivo)
/* preferiti: un cuore su qualsiasi cosa (evento, posto, pin di una persona, nota). Restano su questo dispositivo.
   Di ognuno si tiene la fine (e): un evento finito esce da solo, posti e note (e = 0) restano */
let favs = (f => Array.isArray(f) ? f : [])(store.get('favs', [])).filter(f => f && typeof f.id === 'string' && !(f.e && f.e < Date.now()));
let favNew = null;                       // appena messo: il cuore fa il suo saltello
const isFav = (id, note) => favs.some(f => f.id === id && !f.n === !note);
const setFav = (x, note) => { const on = !isFav(x.id, note), k = (note ? 'n:' : '') + x.id;
  favs = favs.filter(f => !(f.id === x.id && !f.n === !note)); if (on) favs.push({ id: x.id, n: note ? 1 : 0, e: isFinite(x.e) ? x.e : 0, at: Date.now() });
  store.set('favs', favs); favNew = on ? k : null; if (on) setTimeout(() => { if (favNew === k) favNew = null; }, 900); return on; };
let mode = 'pin';
let when = boot.when ?? 0;            // 'now' oppure 0..6 = giorni da oggi
const ALLC = Object.keys(CATS).concat('note');
let only = null;                      // categoria scelta: null = tutte
let kidsAll = true, kidsFree = false, kidsAge = null;  // «Per i più piccoli» è una pagina sua: tutti i giorni insieme, finché non scegli un giorno
/* sagre: genere «Sagra», campo sagra o la parola nel titolo. Hanno un simbolo loro e un cartellino che c'è solo quando ne è in programma almeno una */
const isSagra = e => !e.user && isFinite(e.e) && (e.sagra === true || /^sagr[ae]$/i.test(e.tag || '') || /\bsagr[ae]\b/i.test(e.t || ''));
const SPEC = { kids: { n: 'Per i più piccoli', is: e => !!e.kids }, sagre: { n: 'Sagre', is: e => isSagra(e) } };
const hasSagre = () => all().some(e => isSagra(e) && e.e > Date.now());
const kidsPage = () => !!SPEC[only] && kidsAll && !q.trim();
let cats = new Set(ALLC);
let q = boot.q ?? '';
let view = boot.view ?? 'map';
let selected = null;
let draft = { cat: 'incontri', start: 0, dur: 3 * H, at: null };
window.claude?.hot?.snapshot?.(() => ({ when, q, view }));

/* ---------- stile dei caratteri (in prova: si sceglie dal profilo) ---------- */
const FONTS = { a: 'A · Elegante', b: 'B · Manifesto', c: 'C · Sagra' };
let font = 'a'; /* scelta di grafica: stile A (Fraunces + Schibsted Grotesk + Caveat). B e C restano solo nel CSS */
const setFont = f => { font = f; document.documentElement.className = document.documentElement.className.replace(/\bft-\w\b/g, '').trim() + ' ft-' + f; };
setFont(font);

/* ---------- tempo ---------- */
const GG = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const GGL = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const FESTE = { '12-24': 'vigilia di Natale', '12-25': 'Natale', '12-26': 'Santo Stefano', '12-31': 'San Silvestro', '1-1': 'Capodanno', '1-5': 'vigilia dell’Epifania', '1-6': 'Epifania', '2-14': 'San Valentino', '4-25': 'Liberazione', '5-1': 'Primo maggio', '8-15': 'Ferragosto', '11-1': 'Ognissanti' };
const dayLabel = k => { const d = new Date(); d.setDate(d.getDate() + k); const f = FESTE[(d.getMonth() + 1) + '-' + d.getDate()]; return (k === 0 ? 'Oggi' : k === 1 ? 'Domani, ' + GG[d.getDay()].toLowerCase() + ' ' + d.getDate() : GG[d.getDay()] + ' ' + d.getDate()) + (f ? ' · ' + f : k > 1 ? ' ' + MESI[d.getMonth()] : ''); };
const hm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const dayOff = t => { const a = new Date(); a.setHours(0, 0, 0, 0); const b = new Date(t); b.setHours(0, 0, 0, 0); return Math.round((b - a) / (24 * H)); };
const dayName = t => { const o = dayOff(t), d = new Date(t); return o === 0 ? 'Oggi' : o === 1 ? 'Domani' : GG[d.getDay()] + ' ' + d.getDate(); };
/* l'ultimo giorno di un evento lungo: vicino si dice col giorno, lontano con la data */
const dayFar = t => { const d = new Date(t); return dayOff(t) > 6 ? d.getDate() + ' ' + MESI[d.getMonth()] : dayName(t).toLowerCase(); };
const span = e => e.c === 'poi' && !isFinite(e.e) ? 'Sempre' : e.f === 't' ? (dayOff(e.e) !== dayOff(e.s) ? (dayOff(e.s) <= 0 ? 'Fino a ' + dayFar(e.e) : dayName(e.s) + ' → ' + dayFar(e.e)) + ' · orari sul sito' : dayName(e.s) + ' · orario da verificare') : e.f === 'o' ? dayName(e.s) + ' dalle ' + hm(e.s) : dayName(e.s) + ' ' + hm(e.s) + ' → ' + (dayOff(e.e) !== dayOff(e.s) && e.e - e.s > 12 * H ? dayName(e.e) + ' ' : '') + hm(e.e);
const isLive = e => isFinite(e.e) && e.f !== 't' && e.s <= Date.now() && e.e > Date.now();
const lungo = e => isFinite(e.e) && e.f === 't' && dayOff(e.e) !== dayOff(e.s);   /* dura più giorni e la fonte non dà un orario: presepi, mostre, mercatini */
const left = e => Math.round((e.e - Date.now()) / M);
const range = () => when === 'later' ? [day(7, 6), Infinity] : when === 'now' ? [Date.now(), Date.now() + 1] : when === 0 ? [Date.now(), day(1, 6)] : [day(when, 6), day(when + 1, 6)];
/* da dove parto: serve solo per le distanze e resta su questo dispositivo */
const TW = window.SF_TOWNS || [];
let home = store.get('home', null);      // { n, ll } oppure null = Udine centro
let near = store.get('near', false);     // elenco dal più vicino
const origin = () => home ? home.ll : TOWNS.ME;
const homeName = () => home ? home.n : 'Udine centro';
const dist = (ll, a = origin()) => { const R = 6371, r = x => x * Math.PI / 180;
  const h = Math.sin(r(ll[1] - a[1]) / 2) ** 2 + Math.cos(r(a[1])) * Math.cos(r(ll[1])) * Math.sin(r(ll[0] - a[0]) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h)); };
const km = ll => dist(ll).toFixed(1).replace('.', ',') + ' km';
const kmShort = ll => { const d = dist(ll); return d < 1 ? 'qui vicino' : Math.round(d) + ' km'; };
const byDist = (a, b) => dist(a.ll) - dist(b.ll);
const nrm = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/* ---------- dati ---------- */
/* Simboli: tutti con la stessa penna (art.js). La forma del timbro dice che cos'è, il disegno dice cosa trovi. */
const D = (d, x = '') => `<svg class="art" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/>${x}</svg>`;
const ART = Object.fromEntries(Object.entries(window.SF_ART || {}).map(([k, [d, x]]) => [k, D(d, x)]));
const CSYM = { musica: 'nota', cultura: 'teatro', feste: 'bandierine', cibo: 'posate', sport: 'pallone', incontri: 'fumetti', poi: 'castello', utenti: 'puntina', note: 'foglietto' };
const GSYM = { 'classica': 'pianoforte', 'pop sinfonico': 'pianoforte', 'concerto': 'chitarra', 'rock': 'chitarra', 'canzone d’autore': 'microfono', 'dj set': 'cuffie', 'elettronica': 'cuffie', 'funk': 'tamburo', 'jazz': 'tamburo', 'gospel': 'microfono',
  'mostra': 'tavolozza', 'arte digitale': 'tavolozza', 'teatro': 'teatro', 'teatro ragazzi': 'teatro', 'musical': 'teatro', 'stand-up': 'microfono', 'letteratura': 'libro', 'circo': 'tendone', 'visita': 'segnavia', 'cinema': 'cinema', 'film': 'cinema', 'danza': 'danza', 'balletto': 'danza', 'conferenza': 'leggio', 'incontro': 'leggio', 'lezione': 'leggio',
  'per bambini': 'palloncino', 'scienza': 'atomo', 'folk': 'chitarra',
  'falò dell’epifania': 'fuoco', 'epifania': 'stella', 'fiaccolata': 'fiammella', 'presepe': 'presepe', 'mercatino': 'mercatino', 'capodanno': 'coriandoli', 'visita guidata': 'segnavia',
  'laboratorio': 'forbici', 'tombola': 'biglietto', 'vela': 'vela' };
/* generi larghi: il titolo dice di più («Partenza dei Re Magi», «… djset»), quindi il loro disegno vale solo se il titolo non ne suggerisce uno */
const GLATE = { 'natale': 'alberello', 'storia': 'pergamena', 'rievocazione': 'pergamena' };
const TSYM = [[/planetari/i, 'pianeta'], [/presep/i, 'presepe'], [/re magi/i, 'stella'], [/tombol/i, 'biglietto'], [/dj ?set/i, 'cuffie'], [/krampus|toifl|perchten/i, 'diavolo'], [/albero/i, 'alberello'], [/mercatin|creattiv/i, 'mercatino'], [/lantern|advent|candel/i, 'candela'], [/pattin|on ice/i, 'pattino'], [/marcia|corsa|bavisela|camminata|escursion|trekking|c[ji]aspol/i, 'passi'],
  [/aperitiv|vino|calic|brindisi/i, 'calice'], [/birr|beers?\b/i, 'birra'], [/trenino|treno/i, 'treno'], [/calcett|calcio|partita/i, 'pallone'], [/torneo|gara|trofeo/i, 'trofeo'], [/chitarr/i, 'chitarra'], [/concerto|live/i, 'nota']];
/* famiglie dei posti: forma del timbro e colore del disegno */
const FAM = {
  storia: { n: 'Da vedere', x: 'città, castelli, chiese, musei, borghi', sh: 'tondo', col: '#C2410C' },
  natura: { n: 'Natura', x: 'monti, laghi, grotte, riserve', sh: 'tondo', col: '#15803D' },
  tipico: { n: 'Mestieri e sapori', x: 'musei di paese, botteghe, caffè storici', sh: 'tondo', col: '#0E7490' },
  foto: { n: 'Da fotografare', x: 'panorami e scorci', sh: 'foto', col: '#1D4ED8' },
  folklore: { n: 'Folklore', x: 'feste, riti e leggende', sh: 'sigillo', col: '#7C3AED' },
  memoria: { n: 'Memoria', x: 'luoghi dove è successo qualcosa da ricordare', sh: 'memoria', col: '#FBF8EE' }
};
const KFAM = { citta: 'storia', castelli: 'storia', sacro: 'storia', musei: 'storia', archeologia: 'storia', borghi: 'storia', natura: 'natura', tipico: 'tipico', foto: 'foto', tradizioni: 'folklore', leggende: 'folklore', memoria: 'memoria' };
/* disegni doodle grandi: ci sono solo se la pagina carica doodle.js */
const DD = window.SF_DOODLE || null;
const ill = (k, cls = '') => { const v = DD && DD['ill:' + k]; return v ? `<svg class="ill ${cls}" viewBox="0 0 ${v[0]} ${v[1]}" aria-hidden="true"><path d="${v[2]}" fill="currentColor" fill-rule="evenodd"/></svg>` : ''; };
const artOf = e => ART[e.art] || ART.panorama;
const heart = (on, cls = '') => `<span class="hrt ${on ? 'is-on' : ''} ${cls}" aria-hidden="true">${ART.cuorepieno || ''}${ART.cuore || ''}</span>`;
const symKey = e => { const g = e.user ? '' : (e.tag || '').toLowerCase().replace(/'/g, '’'); return isSagra(e) ? 'spiedo' : GSYM[g] || (TSYM.find(([r]) => r.test(e.t)) || [])[1] || GLATE[g] || CSYM[e.k || e.c] || 'nota'; };
const sym = e => e.c === 'poi' && !e.user ? artOf(e) : ART[symKey(e)] || ART.nota;
const csym = k => ART[CSYM[k]] || ART.nota;
const stamp = (e, cls = '', extra = '') => `<span class="stamp sh-${e.sh || 'tondo'} ${cls}" style="--pc:${e.col || '#151515'}">${artOf(e)}${extra}</span>`;
const PC = window.SF_POI_CATS || {}, LORE = window.SF_LORE || [];
/* curiosità e folklore senza un punto preciso: schede richiudibili, raggruppate per tipo, collegate ai posti dove si raccontano */
const LT = { creatura: 'Creature', fiaba: 'Fiabe', leggenda: 'Leggende', tradizione: 'Tradizioni', storia: 'Storie', lingua: 'Lingua', cibo: 'A tavola', natura: 'Natura' };
/* una sola fonte indipendente: se i testi letti sono più d'uno lo diciamo, altrimenti i due link sembrano smentire la scritta */
const V1 = a => (a || []).length > 1 ? 'testi della stessa origine, una sola fonte' : 'letto su una sola fonte';
const PNAME = Object.fromEntries((window.SF_POI || []).map(x => [x.id, x.t]));
const loreCard = x => `<details class="lore"><summary><h3>${esc(x.t)}</h3>${x.w ? `<span class="lore-w"><i class="ti ti-map-pin" aria-hidden="true"></i>${esc(x.w)}</span>` : ''}</summary><p>${esc(x.x)}</p>
  ${(x.pl || []).some(id => PNAME[id]) ? `<div class="lore-pl"><span>Sulla mappa:</span>${x.pl.filter(id => PNAME[id]).map(id => `<button type="button" data-poi="${esc(id)}">${esc(PNAME[id])}</button>`).join('')}</div>` : ''}
  <small>Fonti: ${(x.src || []).map(f => `<a href="${esc(f.u)}" target="_blank" rel="noopener">${esc(f.n)}</a>`).join(' · ')}${x.v === 1 ? ` · <em>${V1(x.src)}</em>` : ''}</small></details>`;
const loreBlock = L => Object.keys(LT).map(k => { const g = L.filter(x => (LT[x.tp] ? x.tp : 'storia') === k); return g.length ? `<div class="group is-sub">${LT[k]} · ${g.length}</div>${g.map(loreCard).join('')}` : ''; }).join('');
const loreHit = t => { const n = t.trim().toLowerCase(); if (!n || n[0] === '#') return []; const F = find(n); return F.win || !F.toks.length ? [] : LORE.filter(x => { const txt = nrm(x.t + ' ' + x.x + ' ' + (x.w || '')); return F.toks.every(k => txt.includes(k)); }); };
const PLACES = (window.SF_POI || []).map(x => ({ id: x.id, c: 'poi', t: x.t, s: 0, e: Infinity, p: x.p, a: x.a || x.p, ll: [x.lon, x.lat], d: x.d, g: 0, tag: (PC[x.k] || {}).n || x.tag, art: x.art || (PC[x.k] || {}).art, pic: x.pic, srcs: x.src, own: true,
  pk: x.k, r: x.r || 2, fur: x.fur, st: x.st, wn: x.wn, nt: x.nt, web: x.web, v: x.v, fam: KFAM[x.k] || 'storia', sh: FAM[KFAM[x.k] || 'storia'].sh, col: FAM[KFAM[x.k] || 'storia'].col }));
if (PLACES.length) EVENTS.push(...PLACES);
const all = () => (cloud ? EVENTS.filter(e => !e.demo).concat(R.pins) : EVENTS.concat(mine)).filter(e => e.e > Date.now());
const byId = id => all().find(e => e.id === id);
const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
const HALIAS = { '#perbambini': '#piccoli' };   // la sezione si chiama «Per i più piccoli» (Roberto, 22/12)
const hash = e => { const h = e.h || (e.tag && !e.user && e.c !== 'poi' ? '#' + slug(e.tag) : ''); return HALIAS[h] || h; };
const byHash = h => { q = q.trim().toLowerCase() === h ? '' : h; $('q').value = q; };
/* ---------- ricerca: senza accenti, più parole in qualsiasi ordine, parole di tempo («stasera»), errori di battitura, dintorni di un paese ---------- */
const STOP = new Set('di del della dei delle a al alla in il la le lo e da per con un una'.split(' '));
const wordsOf = t => nrm(t).split(/[^a-z0-9#]+/).filter(Boolean);
const IDX = new Map();
const ix = e => { let v = IDX.get(e.id); if (!v || v.t !== e.t) { const tit = wordsOf(e.t), lab = wordsOf([e.p, e.a || '', e.tag || '', hash(e), CATS[e.c].n, e.user || '', e.wn || '', e.kids ? 'bambini bimbi famiglie piccoli' : '', isSagra(e) ? 'sagra sagre chioschi' : '', ageOf(e), e.price && e.price[0] === 'f' ? 'gratis gratuito' : ''].join(' ')), body = ' ' + wordsOf([e.d || '', e.st || '', e.fur || ''].join(' ')).join(' ');
  v = { t: e.t, tit, lab, body, all: tit.join(' ') + ' ' + lab.join(' ') + body }; IDX.set(e.id, v); } return v; };
/* quanto è centrata una parola: 6-5 nel titolo, 4-3 in luogo, via, genere, 2-1 solo nel testo */
const tokScore = (v, t) => v.tit.includes(t) ? 6 : v.tit.some(w => w.startsWith(t)) ? 5 : v.lab.includes(t) ? 4 : v.lab.some(w => w.startsWith(t)) ? 3 : t.length >= 3 && v.body.includes(' ' + t) ? 2 : t.length >= 4 && v.all.includes(t) ? 1 : 0;
const wkd = n => { const o = (n - new Date().getDay() + 7) % 7; return [o ? day(o, 6) : Date.now(), day(o + 1, 6)]; };
const WHEN = { stasera: () => [Math.max(Date.now(), day(0, 18)), day(1, 6)], stanotte: () => [Math.max(Date.now(), day(0, 21)), day(1, 6)], oggi: () => [Date.now(), day(1, 6)], domani: () => [day(1, 6), day(2, 6)], dopodomani: () => [day(2, 6), day(3, 6)],
  weekend: () => { const g = new Date().getDay(); return g === 6 ? [Date.now(), day(2, 6)] : g === 0 ? [Date.now(), day(1, 6)] : [day(6 - g, 6), day(8 - g, 6)]; },
  domenica: () => wkd(0), lunedi: () => wkd(1), martedi: () => wkd(2), mercoledi: () => wkd(3), giovedi: () => wkd(4), venerdi: () => wkd(5), sabato: () => wkd(6) };
const WLAB = { stasera: 'Stasera, dalle 18', stanotte: 'Stanotte', oggi: 'Oggi', domani: 'Domani', dopodomani: 'Dopodomani', weekend: 'Nel fine settimana', domenica: 'Domenica', lunedi: 'Lunedì', martedi: 'Martedì', mercoledi: 'Mercoledì', giovedi: 'Giovedì', venerdi: 'Venerdì', sabato: 'Sabato' };
function parseQ(raw) { let win = null, wl = '', toks = [];
  wordsOf(nrm(raw).replace(/fine\s+settimana/g, 'weekend')).forEach(w => { if (WHEN[w] && !win) { win = WHEN[w](); wl = w; } else toks.push(w); });
  const keep = toks.filter(w => !STOP.has(w)); return { toks: keep.length ? keep : toks, win, wl }; }
/* distanza tra due parole contando anche lo scambio di due lettere vicine; si ferma appena supera max */
const dl = (a, b, max) => { if (Math.abs(a.length - b.length) > max) return max + 1;
  let p2 = null, p1 = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const cur = [i]; let lo = i;
    for (let j = 1; j <= b.length; j++) { let v = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1); cur[j] = v; if (v < lo) lo = v; }
    if (lo > max) return max + 1; p2 = p1; p1 = cur; }
  return p1[b.length]; };
let VOC = null, vocN = -1;
const vocab = items => { if (VOC && vocN === items.length) return VOC; VOC = new Map(); vocN = items.length; const add = w => { if (w.length >= 4 && !/^[0-9#]/.test(w)) VOC.set(w, (VOC.get(w) || 0) + 1); };
  items.forEach(e => { const v = ix(e); v.tit.forEach(add); v.lab.forEach(add); }); TW.forEach(t => wordsOf(t[0]).forEach(add)); return VOC; };
const guess = (t, items) => { if (t.length < 4 || t[0] === '#') return ''; const max = t.length <= 5 ? 1 : 2; let best = '', bd = 9, bf = 0;
  vocab(items).forEach((f, w) => { if (w === t) return; let d = dl(t, w, max); if (d > max && w.length > t.length && t.length >= 5 && dl(t, w.slice(0, t.length), 1) <= 1) d = max;
    if (d <= max && (d < bd || (d === bd && f > bf))) { best = w; bd = d; bf = f; } }); return best; };
const TKEY = TW.map(t => wordsOf(t[0]).filter(w => !STOP.has(w)).join(' '));
let FC = { k: '', v: null };
function find(raw) {
  const items = all(), k = raw + '|' + items.length + '|' + Math.floor(Date.now() / 6e4);
  if (FC.k === k) return FC.v;
  let { toks, win, wl } = parseQ(raw), fix = '';
  const run = tk => { const m = new Map(); items.forEach(e => { if (win && !(isFinite(e.e) && e.s < win[1] && e.e > win[0])) return; let lo = 9; for (const t of tk) { const sc = tokScore(ix(e), t); if (!sc) return; if (sc < lo) lo = sc; } m.set(e.id, tk.length ? lo : 4); }); return m; };
  let m = run(toks);
  if (!m.size && toks.length) { const tries = [toks.map(t => items.some(e => tokScore(ix(e), t)) ? t : guess(t, items) || t)];
    toks.forEach((t, i) => { const g = guess(t, items); if (g) tries.push(toks.map((x, n) => n === i ? g : x)); });
    for (const alt of tries) { if (alt.join(' ') === toks.join(' ')) continue; const m2 = run(alt); if (m2.size) { m = m2; fix = alt.join(' '); toks = alt; break; } } }
  /* posti: se ce ne sono di centrati, quelli che nominano la parola solo nel racconto si tolgono */
  if (items.some(e => !isFinite(e.e) && m.get(e.id) >= 3)) items.forEach(e => { if (!isFinite(e.e) && m.get(e.id) < 3) m.delete(e.id); });
  /* se hai scritto un paese, anche gli eventi veri entro 12 km */
  const around = new Set(), j = toks.join(' '); let town = null;
  if (!win && j.length >= 4 && j[0] !== '#') { const i = TKEY.indexOf(j), c = TKEY.map((x, n) => x.startsWith(j) ? n : -1).filter(n => n >= 0); town = i >= 0 ? TW[i] : c.length === 1 ? TW[c[0]] : null; }
  if (town) items.forEach(e => { if (isFinite(e.e) && !e.user && !m.has(e.id) && dist(e.ll, [town[2], town[3]]) <= 12) { m.set(e.id, 1); around.add(e.id); } });
  return (FC = { k, v: { m, fix, town, around, wl, win, toks } }).v;
}
function visible() {
  const [a, b] = range(), needle = q.trim().toLowerCase(), F = needle ? find(needle) : null;
  if (kidsPage()) return all().filter(e => SPEC[only].is(e) && isFinite(e.e) && (kidsAge == null || only !== 'kids' || ageHit(e)) && (!kidsFree || (e.price && e.price[0] === 'f'))).sort((x, y) => x.s - y.s);
  return all().filter(e => (SPEC[only] ? SPEC[only].is(e) : cats.has(e.c)) && (F ? F.m.has(e.id) : !isFinite(e.e) || (e.s < b && e.e > a && (when !== 'later' || e.s >= a))))
    .sort((x, y) => (isLive(y) - isLive(x)) || (star(y) - star(x)) || (isFinite(y.e) - isFinite(x.e)) || (tier(y) - tier(x)) || x.s - y.s);
}
const star = e => e.c === 'musica' || e.c === 'cultura';
const roadKm = ll => dist(ll) * 1.3;
const trip = e => { const k = roadKm(e.ll); if (k < 1.5) return 'circa ' + Math.max(2, Math.round(k * 12)) + ' min a piedi';
  const m = Math.round((k / (k > 25 ? 65 : 40)) * 60 / 5) * 5 || 5; return 'circa ' + (m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : '') : m + ' min') + ' in auto'; };
/* il link alla scheda esiste solo sul sito vero, aperto a tutta pagina: dentro un riquadro (anteprima) l'indirizzo non si può passare */
/* v40 · anche un pin attaccato da una persona ha il suo indirizzo, purché stia sulla bacheca di tutti: lì il suo id lo dà il server.
   Un pin che vive solo su questo dispositivo (prototipo, o i primi istanti prima che il server risponda) un link non ce l'ha */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hasLink = e => !e.user || (!!cloud && UUID.test(e.id));
const shareUrl = e => { let top = false; try { top = window.top === window.self; } catch (err) {} return top && location.protocol.startsWith('http') && hasLink(e) ? location.origin + location.pathname + '#' + encodeURIComponent(e.id) : ''; };
/* v40 · far girare l'app: il messaggio già pronto e il link al sito, con la condivisione del telefono oppure copiato.
   Il link esiste solo sul sito vero aperto a tutta pagina: nell'anteprima si copia il solo messaggio e lo si dice */
const appUrl = () => { let top = false; try { top = window.top === window.self; } catch (err) {} return top && location.protocol.startsWith('http') ? location.origin + location.pathname : ''; };
const PASSA = 'Mandi! Guarda sfuei, la nostra mappa del Friuli: concerti, sagre e posti da vedere, giorno per giorno. Puoi attaccarci anche le tue cose.';
const gira = () => { store.set('giraFatto', Date.now()); const url = appUrl();
  const copy = () => (navigator.clipboard?.writeText(url ? PASSA + '\n' + url : PASSA) ?? Promise.reject()).then(() => toast(url ? 'Messaggio copiato, con il link: incollalo dove vuoi.' : 'Messaggio copiato. Il link c’è solo sul sito vero, non in questa anteprima.'), () => toast('Copia non riuscita su questo dispositivo.'));
  if (url && navigator.share) navigator.share({ title: 'sfuei · la nostra mappa', text: PASSA, url }).catch(err => { if (err && err.name !== 'AbortError') copy(); }); else copy(); };
/* v44 · far girare sfuei: le strade si vedono una per una. WhatsApp e Telegram aprono l'app col messaggio già scritto;
   «Copia il link» lo mette negli appunti; «Altre app» è il foglio del telefono, dove c'è */
const copiaTesto = t => (navigator.clipboard?.writeText(t) ?? Promise.reject()).catch(() => new Promise((si, no) => { const a = document.createElement('textarea'); a.value = t; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  document.body.append(a); a.select(); let fatto = false; try { fatto = document.execCommand('copy'); } catch (err) {} a.remove(); fatto ? si() : no(); }));   /* dove gli appunti nuovi non rispondono, la strada vecchia */
const giraCopia = () => { store.set('giraFatto', Date.now()); const url = appUrl();
  copiaTesto(url ? PASSA + '\n' + url : PASSA).then(() => toast(url ? 'Copiato, con il link: incollalo dove vuoi.' : 'Messaggio copiato. Il link c’è solo sul sito vero, non in questa anteprima.'), () => toast('Copia non riuscita su questo dispositivo.')); };
const giraOpz = () => { const url = appUrl(), msg = encodeURIComponent(PASSA + (url ? '\n' + url : ''));
  const v = (k, ic, n, href) => url ? `<a class="sf-btn gira-o is-${k}" data-gira="${k}" href="${href}" target="_blank" rel="noopener"><i class="ti ti-${ic}" aria-hidden="true"></i>${n}</a>` : `<button type="button" class="sf-btn gira-o is-${k}" data-gira="${k}"><i class="ti ti-${ic}" aria-hidden="true"></i>${n}</button>`;
  return v('wa', 'brand-whatsapp', 'WhatsApp', 'https://wa.me/?text=' + msg) + v('tg', 'brand-telegram', 'Telegram', 'https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(PASSA))
    + '<button type="button" class="sf-btn gira-o is-copia" data-gira="copia"><i class="ti ti-copy" aria-hidden="true"></i>Copia il link</button>'
    + (url && navigator.share ? '<button type="button" class="sf-btn gira-o is-altro" data-gira="altro"><i class="ti ti-dots" aria-hidden="true"></i>Altre app</button>' : ''); };
document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('[data-gira]'); if (!b) return; const k = b.dataset.gira;
  if (k === 'copia') return giraCopia(); if (k === 'altro') return gira(); store.set('giraFatto', Date.now());
  if (!appUrl()) { ev.preventDefault(); toast('In questa anteprima non c’è un link da mandare. Sul sito vero da qui si apre ' + (k === 'wa' ? 'WhatsApp' : 'Telegram') + '.', 4500); } });
const gmaps = e => 'https://www.google.com/maps/dir/?api=1&destination=' + e.ll[1] + ',' + e.ll[0];
const osm = e => 'https://www.openstreetmap.org/?mlat=' + e.ll[1] + '&mlon=' + e.ll[0] + '#map=17/' + e.ll[1] + '/' + e.ll[0];
const PR = { f: ['gift', 'Gratis'], p: ['ticket', 'A pagamento'], s: ['ticket-off', 'Tutto esaurito'] };
/* fascia d'età: solo se la fonte la scrive. Campo eta: "3-8", "3+", "0-3", "fino a 5", "18-36 mesi", [3, 8] oppure 6 */
const fromAge = n => n === 1 ? 'da 1 anno' : (n === 8 || n === 11 ? 'dagli ' : 'dai ') + n + ' anni';
const ageOf = e => { let v = e.eta; if (v == null || v === '') return ''; if (Array.isArray(v)) v = v[1] == null ? v[0] + '+' : v[0] + '-' + v[1];
  v = String(v).trim().slice(0, 24).replace(/\s*[–—-]\s*/g, '-').replace(/\s*anni$/i, ''); let m;
  return (m = /^(\d{1,2})-(\d{1,2})$/.exec(v)) ? (+m[1] >= +m[2] ? fromAge(+m[1]) : `${+m[1]}-${+m[2]} anni`) : (m = /^(?:da |dai |dagli )?(\d{1,2})\s*(?:\+|in su)?$/i.exec(v)) ? fromAge(+m[1])
    : (m = /^fino a (\d{1,2})$/i.exec(v)) ? `fino a ${+m[1]} anni` : /\d/.test(v) ? v.toLowerCase() : ''; };
const kid = (e, long) => { const a = esc(ageOf(e)); return e.kids ? `<span class="price kid">${ART.palloncino}${long ? 'Per i più piccoli' + (a ? ' · ' + a : '') : a || 'Piccoli'}</span>` : a ? `<span class="price age">${long ? 'Età: ' : ''}${a}</span>` : ''; };
/* la stessa età come intervallo in anni, per il filtro della pagina «Per i più piccoli» */
const AGES = [['0-3', 0, 3, 'da 0 a 3 anni'], ['4-6', 4, 6, 'da 4 a 6 anni'], ['7-10', 7, 10, 'da 7 a 10 anni'], ['11+', 11, 99, 'dagli 11 anni in su']];
const ageRange = e => { const a = ageOf(e); if (!a) return null; const k = /mes/i.test(a) ? 1 / 12 : 1; let m;
  return (m = /^(\d+)-(\d+)/.exec(a)) ? [m[1] * k, m[2] * k] : (m = /^fino a (\d+)/.exec(a)) ? [0, m[1] * k] : (m = /(\d+)/.exec(a)) ? [m[1] * k, 99] : null; };
const ageHit = e => { const r = ageRange(e), b = AGES[kidsAge]; return !!r && r[0] <= b[2] && r[1] >= b[1]; };
const ageNote = () => { if (kidsAge == null) return ''; const k = all().filter(e => e.kids && isFinite(e.e) && !ageRange(e) && (!kidsFree || (e.price && e.price[0] === 'f'))).length;
  return k ? (k === 1 ? ' Un’altra non dice l’età' : ` Altre ${k} non dicono l’età`) + ': togli l’età per vederle.' : ''; };
const agesRow = () => `<div class="ages" role="group" aria-label="Quanti anni ha"><small>quanti anni ha?</small>${AGES.map((a, i) => `<button class="nearbtn agebtn" data-a="${i}" aria-pressed="${kidsAge === i}" aria-label="${a[3]}">${a[0]}</button>`).join('')}</div>`;
const sagraTag = e => isSagra(e) ? `<span class="price sagra">${ART.spiedo}Sagra</span>` : '';
const price = (e, long) => e.price ? `<span class="price ${e.price[0]}"><i class="ti ti-${PR[e.price[0]][0]}" aria-hidden="true"></i>${PR[e.price[0]][1]}${long && e.price[1] ? ' · ' + esc(e.price[1]) : ''}</span>`
  : long && !e.user && isFinite(e.e) ? '<span class="price"><i class="ti ti-help" aria-hidden="true"></i>Prezzo non indicato</span>' : '';
const count = e => cloud ? (R.go[e.id] || 0) : e.g + (going.includes(e.id) ? 1 : 0);
/* Regola: gli eventi e i posti sono veri; tutto ciò che è inventato per mostrare come funziona porta il bollino ESEMPIO. */
const ES = (cls = '', t = 'Esempio') => `<span class="esempio ${cls}">${t}</span>`;
const fakeN = e => !cloud && e.g > 0;   // presenze di esempio
const es = e => fakeN(e) ? '<em class="es" title="Numero di esempio">es.</em>' : '';
const notes = id => cloud ? (R.notes[id] || []) : (NOTES[id] || []).map(([u, t]) => ({ u, t, demo: true })).concat(myNotes[id] || []);
const me = () => nick.trim() || 'tu';
/* v41 · entrare con Google: c'è solo dove il sito lo offre. dentro() = questa persona è entrata (non è un ospite anonimo).
   La foto profilo (myFace, un percorso nel deposito) la sceglie la persona: quella di Google non si usa mai */
const conGoogle = () => !!(cloud && cloud.login && cloud.who);
const dentro = () => { try { const w = conGoogle() && cloud.who(); return !!w && w.anon === false; } catch (err) { return false; } };
let myFace = store.get('face', null);
const face = (p, cls = '') => { const u = p && cloud && cloud.avatarUrl ? cloud.avatarUrl(p) : ''; return u ? `<img class="face ${cls}" src="${esc(u)}" alt="" loading="lazy" decoding="async">` : ''; };
document.addEventListener('error', ev => { if (ev.target && ev.target.classList && ev.target.classList.contains('face')) ev.target.remove(); }, true);   /* una foto che non si carica sparisce, resta il soprannome */
const entra = keep => { toast('Ti porto su Google…', 6000); Promise.resolve().then(() => cloud.login(keep)).catch(err => { console.warn(err); toast('Non riesco ad aprire Google: riprova tra poco.'); }); };

/* ---------- bacheca condivisa ---------- */
const fail = err => { console.warn(err); toast(err?.status === 422 || /anonymous/i.test(err?.message || '') ? 'Accesso non ancora attivo: riprova tra poco.' : 'Non riesco a salvare: controlla la connessione.'); return sync(); };
/* v38 · soprannome chiesto sul posto (rimedio nato sul sito il 23/12, commit c383dbd del repo): prima chi non aveva un soprannome
   veniva portato nel Profilo e il modulo già scritto andava perso. Ora il modulo o il tasto da cui si è partiti resta com'è
   e riparte da solo appena il soprannome è salvato. */
const needNick = () => { if (!cloud || nick.trim()) return false; if ($('nickAsk')) return true;
  const ev = window.event, form = ev?.type === 'submit' ? ev.target : null, btn = form ? null : ev?.target?.closest?.('button'), fid = form?.id, bid = btn?.id;
  const w = document.createElement('div'); w.id = 'nickAsk'; w.className = 'nick-ask'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'nickAskT');
  w.innerHTML = `<form class="sf-form nick-ask__card" novalidate><h2 class="sf-title" id="nickAskT">Come ti chiami?</h2><p class="sf-small">Scegli un soprannome: è la firma su quello che attacchi e scrivi. Lo scegli una volta sola.</p><label class="sf-field"><span>Soprannome</span><input class="sf-input" id="nickQ" maxlength="20" placeholder="Es. marta.ud" autocapitalize="none" autocomplete="nickname" enterkeyhint="done"><span class="sf-err" id="nickQErr" hidden><i class="ti ti-alert-triangle" aria-hidden="true"></i>Scrivi un soprannome.</span></label><button class="sf-btn sf-btn--primary sf-btn--block" type="submit">Salva e continua</button><button class="sf-btn sf-btn--ghost sf-btn--block" type="button" id="nickNo">Annulla</button></form>`;
  document.body.appendChild(w);
  const shut = () => w.remove();
  w.onclick = e2 => { if (e2.target === w) shut(); }; w.querySelector('#nickNo').onclick = shut;
  w.addEventListener('keydown', e2 => { if (e2.key === 'Escape') { e2.stopPropagation(); shut(); } });
  w.firstElementChild.onsubmit = e2 => { e2.preventDefault(); e2.stopPropagation(); const v = $('nickQ').value.trim().replace(/^@/, '').slice(0, 24);
    if (!v) { $('nickQErr').hidden = false; $('nickQ').focus(); return; }
    nick = v; store.set('nick', nick); shut();
    cloud.nick(nick).then(() => { toast('Mandi @' + nick + '!'); const f = form?.isConnected ? form : fid && $(fid), b = btn?.isConnected ? btn : bid && $(bid);
      /* requestSubmit manca nei Safari più vecchi: lì si preme il tasto d'invio del modulo */
      if (f) { if (f.requestSubmit) f.requestSubmit(); else (f.querySelector('[type="submit"]') || f.querySelector('button'))?.click(); } else if (b) b.click(); else sync(); }, fail); };
  setTimeout(() => $('nickQ')?.focus(), 50); return true; };
let boardOk; const boardReady = new Promise(r => { boardOk = r; });   /* v40 · risolta alla prima lettura della bacheca, riuscita o no */
async function sync() {
  if (!cloud) return boardOk();
  try {
    const [d, pv] = await Promise.all([cloud.pull(), cloud.placeVotes ? cloud.placeVotes().catch(() => null) : null]), uid = cloud.uid();
    R.pins = d.pins.map(r => ({ id: r.id, c: 'utenti', k: r.kind, user: r.profiles?.nick || 'qualcuno', mine: r.author === uid, t: r.title, s: +new Date(r.starts_at), e: +new Date(r.ends_at),
      p: r.place || 'Punto sulla mappa', a: r.address || '', tag: r.kind === 'poi' ? 'Posto' : CATS[r.kind].n, ll: [r.lon, r.lat], d: r.descr || '', g: 0, h: r.tag || '', uf: r.profiles?.photo || null, photo: r.photo || null, ...(r.photo && cloud.photoUrl ? { ph: cloud.photoUrl(r.photo) } : {}) }));
    /* voti ai posti: il conto è di tutti, il mio voto arriva dal server */
    if (pv) { R.pv = {}; const my = {}; pv.forEach(v => { const o = (R.pv[v.place] ||= { up: 0, dn: 0 }); v.v > 0 ? o.up++ : o.dn++; if (v.who === uid) my[v.place] = v.v; });
      /* i voti dati prima che la mappa fosse condivisa salgono una volta sola */
      if (!store.get('pvSent', false)) { store.set('pvSent', true); Object.entries(pvotes).slice(0, 60).forEach(([k, v]) => { if (!my[k] && (v === 1 || v === -1) && byId(k)) { my[k] = v; const o = (R.pv[k] ||= { up: 0, dn: 0 }); v > 0 ? o.up++ : o.dn++; cloud.votePlace(k, v).catch(() => {}); } }); }
      pvotes = my; store.set('pvotes', pvotes); }
    R.go = {}; R.mine = new Set(); d.goings.forEach(g => { R.go[g.target] = (R.go[g.target] || 0) + 1; if (g.who === uid) R.mine.add(g.target); });
    going = [...R.mine]; store.set('going', going);
    R.notes = {}; d.notes.forEach(n => (R.notes[n.target] ||= []).push({ u: n.profiles?.nick || 'qualcuno', t: n.body, f: n.profiles?.photo || null }));
    R.still = {}; still = []; d.stills.forEach(x => { if (x.yes) R.still[x.pin] = (R.still[x.pin] || 0) + 1; if (x.yes && x.who === uid) still.push(x.pin); });
    R.marks = (d.marks || []).map(m => { const vs = (d.mark_votes || []).filter(v => v.mark === m.id);
      return { id: m.id, t: m.body, ll: [m.lon, m.lat], u: m.profiles?.nick || 'qualcuno', uf: m.profiles?.photo || null, mine: m.author === uid, at: +new Date(m.created_at), up: vs.filter(v => v.v > 0).length, dn: vs.filter(v => v.v < 0).length, my: vs.find(v => v.who === uid)?.v || 0 }; });
    drawMarks();
    R.ok = true; boardOk();
    if (selected && $('sayT') && !$('sayT').value && document.activeElement !== $('sayT') && byId(selected)) open(selected, false); else if (!selected || !byId(selected)) render();
  } catch (err) { console.warn(err); boardOk(); }
}

/* ---------- filtri ---------- */
function drawDays() {
  const d0 = new Date();
  const on = w => !(SPEC[only] && kidsAll) && when === w;
  $('days').innerHTML = `<button class="now ${on('now') ? 'is-on' : ''}" data-w="now" aria-label="Adesso: solo quello che è in corso"><span>Ora</span><b><i class="live-dot" aria-hidden="true"></i></b></button>` +
    [0, 1, 2, 3, 4, 5, 6].map(o => { const d = new Date(d0); d.setDate(d.getDate() + o); const n = o === 0 ? 'Oggi' : GG[d.getDay()];
      return `<button data-w="${o}" class="${on(o) ? 'is-on' : ''}" aria-label="${o === 1 ? 'Domani, ' : ''}${n} ${d.getDate()}"><span>${n}</span><b>${d.getDate()}</b></button>`; }).join('') +
    (d => { d.setDate(d.getDate() + 7); return `<button class="later ${on('later') ? 'is-on' : ''}" data-w="later" aria-label="Più avanti: dal ${d.getDate()} ${MESI[d.getMonth()]} in poi"><span>poi</span><b>→</b></button>`; })(new Date(d0));
}
$('days').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; if (SPEC[only]) kidsAll = false; when = b.dataset.w === 'now' || b.dataset.w === 'later' ? b.dataset.w : +b.dataset.w; drawDays(); render(); listTop();
  if (!only && !q.trim() && view === 'map' && !visible().some(e => isFinite(e.e) && !e.demo)) { const nx = nextDay(); if (nx) toast(`${when === 'now' ? 'Adesso niente in corso' : when === 'later' ? 'Più avanti ancora niente' : 'Per questo giorno ancora niente'}. ${nx.o === 'later' ? 'Guarda più avanti.' : 'Il primo è ' + nx.n + '.'}`); } };
let sagreOn = false;   // il cartellino «Sagre» è in vista?
function drawCats() {
  const chip = (k, i, n) => `<button class="sf-chip c-${k} ${!only || only === k ? 'is-on' : ''}" data-c="${k}" aria-pressed="${only === k}">${csym(k)}${n}</button>`;
  $('cats').innerHTML = (only ? '<button class="sf-chip all" data-c=""><i class="ti ti-x" aria-hidden="true"></i>Tutte</button>' : '') +
    Object.entries(CATS).map(([k, c]) => chip(k, c.i, c.n)).join('') +
    ((sagreOn = hasSagre()) || only === 'sagre' ? `<button class="sf-chip c-sagre is-special ${!only || only === 'sagre' ? 'is-on' : ''}" data-c="sagre" aria-pressed="${only === 'sagre'}">${ART.spiedo}Sagre</button>` : '') +
    `<button class="sf-chip c-kids is-special ${!only || only === 'kids' ? 'is-on' : ''}" data-c="kids" aria-pressed="${only === 'kids'}">${ART.palloncino}Per i più piccoli</button>` + chip('note', 'note', 'Note');
}
const setOnly = k => { only = k || null; kidsAll = true; kidsFree = false; kidsAge = null; cats = new Set(only ? [only] : ALLC); drawCats(); drawDays(); if (only && only !== 'note') closeMark(); render();
  if (only) $('cats').querySelector(`[data-c="${only}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest' }); else $('cats').scrollLeft = 0;
  if (only && only !== 'note' && !visible().length) { const nx = nextDay(); if (only === 'utenti' && !nx) return; toast(`Niente in “${SPEC[only] ? SPEC[only].n : CATS[only].n}” ${when === 'now' ? 'adesso' : when === 'later' ? 'più avanti' : 'per questo giorno'}${nx ? (nx.o === 'later' ? '. Qualcosa c’è più avanti.' : '. Il primo è ' + nx.n + '.') : ': prova un altro giorno.'}`); } };
const nextDay = () => { if (only === 'note' || only === 'poi' || q.trim() || kidsPage()) return null; const keep = when;
  for (const o of (typeof keep === 'number' ? [0, 1, 2, 3, 4, 5, 6].map(i => (keep + 1 + i) % 7) : [0, 1, 2, 3, 4, 5, 6])) { if (o === keep) continue; when = o; const hit = visible().some(e => isFinite(e.e) && !e.demo); if (hit) { when = keep; const d = new Date(); d.setDate(d.getDate() + o); return { o, n: o === 0 ? 'oggi' : o === 1 ? 'domani' : GGL[d.getDay()] + ' ' + d.getDate() }; } }
  if (keep !== 'later') { when = 'later'; const hit = visible().some(e => isFinite(e.e) && !e.demo); when = keep; if (hit) return { o: 'later', n: 'più avanti' }; }
  when = keep; return null; };
const showCat = k => { if (!cats.has(k)) setOnly(null); };
$('cats').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; const k = b.dataset.c; setOnly(!k || only === k ? null : k); listTop(); };
drawCats();
$('q').value = q;
/* v40 · mentre si sceglie il posto la ricerca cerca paesi e posti e sposta la mappa: gli eventi restano come sono */
$('q').oninput = () => { if ($('place').classList.contains('is-on')) return doveCerca($('q').value); q = $('q').value; render(); listTop(); };
$('q').addEventListener('keydown', ev => { if (ev.key === 'Enter' && $('place').classList.contains('is-on')) { ev.preventDefault(); doveInvio(); } });

/* ---------- mappa ---------- */
const base = new URL('.', location.href).href;
/* Le tessere della mappa (OpenStreetMap, ridotte ai soli strati usati) sono impacchettate in pochi file
   map/*.json: chiave "z/x/y", valore tessera gzip in base64. Nell'app vera arriveranno da un server di mappe. */
/* v44.1 · un pacchetto che non arriva si richiede altre due volte, e se fallisce non resta in memoria come fallito */
const getJson = (u, n = 0) => fetch(base + u).then(r => r.ok ? r.json() : Promise.reject(new Error('map ' + r.status))).catch(err => n < 2 ? new Promise(r => setTimeout(r, 1200 * (n + 1))).then(() => getJson(u, n + 1)) : Promise.reject(err));
const packs = {}, getPack = k => packs[k] ||= getJson('map/' + k + '.json').catch(err => { delete packs[k]; throw err; });
const tileIndex = window.SF_LIVE ? Promise.resolve({}) : getJson('map/index.json');   /* sul sito vero le tessere le dà live.js */
tileIndex.catch(() => {});
const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
maplibregl.addProtocol('sf', async p => {
  const path = p.url.slice(5);
  if (path.startsWith('fonts/')) { const g = (await getPack('fonts'))[path.slice(6, -4)]; return { data: g ? bytes(g).buffer : new ArrayBuffer(0) }; }
  const key = path.slice(6, -4), k = (await tileIndex)[key];
  if (!k) return { data: new ArrayBuffer(0) };
  const stream = new Blob([bytes((await getPack(k))[key])]).stream().pipeThrough(new DecompressionStream('gzip'));
  return { data: await new Response(stream).arrayBuffer() };
});
/* mappa come foglio stampato: carta, inchiostro, due colori piatti e retini */
/* i colori della mappa: quelli del foglio stampato. Una variabile CSS li può cambiare (--map-paper, --map-water...); muro, acido e rosa seguono i colori dell'app */
const cssv = (k, d) => getComputedStyle(document.documentElement).getPropertyValue(k).trim() || d;
const PAL = { paper: cssv('--foglio-paper', '#E9E2CE'), white: cssv('--foglio-white', '#FBF8EE'), ink: '#151515', soft: '#5E5A50', pale: '#9A9483', water: cssv('--foglio-water', '#8FB6EF'), waterInk: cssv('--foglio-water-ink', '#3F6FD8'), wood: cssv('--foglio-wood', '#D2E0B5'), woodInk: cssv('--foglio-wood-ink', '#3F9A63'), built: cssv('--foglio-built', '#DDD3B8'), rock: cssv('--foglio-rock', '#DAD5C5'), wall: cssv('--wall', '#B9C8E0'), acid: cssv('--acid', '#D4FF00'), hot: cssv('--hot', '#FF2E88') };
const PAT = {
  'p-paper': (c, s) => { c.fillStyle = PAL.paper; c.fillRect(0, 0, s, s); for (let i = 0; i < 900; i++) { c.fillStyle = i % 3 ? 'rgba(60,50,20,.05)' : 'rgba(255,255,255,.16)'; c.fillRect(Math.random() * s, Math.random() * s, Math.random() < .2 ? 1.5 : .8, .8); } },
  'p-wood': (c, s) => { c.fillStyle = PAL.woodInk; [[2, 2], [8, 8]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 1.15, 0, 7); c.fill(); }); }
};
const pat = id => { const s = id === 'p-paper' ? 128 : 12, cv = document.createElement('canvas'); cv.width = cv.height = s * 2; const c = cv.getContext('2d'); c.scale(2, 2); PAT[id](c, s);
  return { width: s * 2, height: s * 2, data: new Uint8Array(c.getImageData(0, 0, s * 2, s * 2).data.buffer) }; };
/* la cartina illustrata: i segni disegnati a mano stanno in carta.js (SF_CARTA: nome → tracciato su una griglia). Qui si dice con che colore e quanto forte.
   r-… sono retini che si ripetono, gli altri sono disegnini singoli. Se carta.js manca la mappa resta senza segni ma funziona. */
const CARTA = window.SF_CARTA || {};
const MANO = { 'm-tetti': ['r-tetti', PAL.soft, .5], 'm-case': ['r-case', PAL.ink, .6], 'm-campi': ['r-campi', '#A08B55', .5], 'm-erba': ['r-erba', PAL.woodInk, .5], 'm-macchia': ['r-macchia', '#75803F', .65],
  'm-vigna': ['r-vigna', '#99608A', .7], 'm-sabbia': ['r-sabbia', '#A08B55', .8], 'm-palude': ['r-palude', PAL.waterInk, .6], 'm-onde': ['r-onde', PAL.waterInk, .7], 'm-sassi': ['r-sassi', PAL.pale, .8],
  'm-cima1': ['cima1', PAL.soft, 1], 'm-cima2': ['cima2', PAL.soft, 1], 'm-cima3': ['cima3', PAL.soft, 1],
  'm-borgo1': ['borgo1', PAL.ink, 1], 'm-borgo2': ['borgo2', PAL.ink, 1], 'm-borgo3': ['borgo3', PAL.ink, 1], 'm-citta': ['citta', PAL.ink, 1] };
const mano = id => { const [name, color, alpha] = MANO[id], a = CARTA[name]; if (!a) return null;
  const w = Math.ceil(a.w), h = Math.ceil(a.h), cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h * 2;
  const c = cv.getContext('2d'); c.scale(2, 2); c.fillStyle = color; c.globalAlpha = alpha; c.fill(new Path2D(a.d), 'evenodd');
  return { width: cv.width, height: cv.height, data: new Uint8Array(c.getImageData(0, 0, cv.width, cv.height).data.buffer) }; };
const W = (a, b, c, d) => ['interpolate', ['exponential', 1.5], ['zoom'], a, b, c, d];
const cls = (...a) => ['in', ['get', 'class'], ['literal', a]], sub = (...a) => ['in', ['get', 'subclass'], ['literal', a]];
const road = (id, cls, color, w, minzoom = 6) => ({ id, type: 'line', source: 'o', 'source-layer': 'transportation', minzoom,
  filter: ['in', ['get', 'class'], ['literal', cls]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': w } });
const label = (id, kinds, minzoom, size, color, font = 'Caveat', more = {}) => ({ id, type: 'symbol', source: 'o', 'source-layer': 'place', minzoom,
  filter: cls(...kinds),
  layout: { 'text-field': ['get', 'name'], 'text-font': [font], 'text-size': size, 'text-max-width': 6.5, 'text-line-height': 0.95, 'symbol-sort-key': ['get', 'rank'], 'text-padding': 6, ...more },
  paint: { 'text-color': color, 'text-halo-color': PAL.paper, 'text-halo-width': 1.7 } });
/* il gruppetto di case sta sopra il nome; da vicino sparisce e restano le casette del retino */
const CASE = { 'icon-anchor': 'bottom', 'text-anchor': 'top', 'text-offset': [0, 0.02] };
/* v37: il nome sta sotto le casette; se lì c'è un evento o un timbro prova a destra, a sinistra, poi sopra. Le casette possono mancare, il nome no */
/* gli scarti sono in altezze di lettera e contano il timbro di un posto (27 px, sta 8 px sopra il punto): di lato vuol dire di fianco al timbro, sopra vuol dire sopra il timbro */
const GIRA = { 'icon-anchor': 'bottom', 'text-variable-anchor-offset': ['top', [0, 0.25], 'left', [1.7, -1.0], 'right', [-1.7, -1.0], 'top-left', [1.3, 0.3], 'top-right', [-1.3, 0.3], 'bottom', [0, -3.0]], 'text-justify': 'auto', 'icon-optional': true, 'text-padding': 3 };
const borgo = (a, b, c) => ['match', ['%', ['coalesce', ['get', 'rank'], 0], 3], 0, a, 1, b, c];
const CIMA = ['match', ['%', ['coalesce', ['get', 'ele'], 0], 3], 0, 'm-cima1', 1, 'm-cima2', 'm-cima3'];
const cover = (id, layer, filter, color, pattern) => [{ id, type: 'fill', source: 'o', 'source-layer': layer, ...(filter ? { filter } : {}), paint: { 'fill-color': color } }]
  .concat(pattern ? [{ id: id + '-retino', type: 'fill', source: 'o', 'source-layer': layer, ...(filter ? { filter } : {}), paint: { 'fill-pattern': pattern } }] : []);
const style = {
  version: 8, glyphs: 'sf://fonts/{fontstack}-{range}.pbf',
  sources: { o: { type: 'vector', tiles: ['sf://tiles/{z}/{x}/{y}.pbf'], minzoom: 6, maxzoom: 12, bounds: [12.3, 45.55, 13.95, 46.67],
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a> · <a href="https://openfreemap.org/">OpenFreeMap</a> · Timbri dei posti: <a href="https://lucide.dev/">Lucide</a>, <a href="https://tabler.io/icons">Tabler</a> · Confini: <a href="https://github.com/openpolis/geojson-italy">ISTAT, via openpolis</a> (CC BY 4.0)' } },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': PAL.paper } },
    /* ogni terra col suo colore e il suo segno, dai dati veri (prati, landa, vigne e frutteti, roccia, sabbia, bosco, barena).
       La pianura: dove non c'è altro ci sono campi, e i solchi stanno sulla carta stessa, così è tutta uguale */
    { id: 'bg-campi', type: 'background', paint: { 'background-pattern': 'm-campi' } },
    ...cover('erba', 'landcover', ['all', cls('grass'), ['!', sub('scrub', 'heath')]], '#E2E8C4', 'm-erba'),
    ...cover('macchia', 'landcover', sub('scrub', 'heath'), '#E6E2BF', 'm-macchia'),
    ...cover('vigna', 'landcover', sub('vineyard', 'orchard'), '#EDDDD8', 'm-vigna'),
    ...cover('rock', 'landcover', cls('rock', 'ice'), PAL.rock, 'm-sassi'),
    ...cover('sabbia', 'landcover', cls('sand'), '#F4E9C0', 'm-sabbia'),
    ...cover('wood', 'landcover', cls('wood'), PAL.wood, 'p-wood'),
    { id: 'wood-pen', type: 'line', source: 'o', 'source-layer': 'landcover', minzoom: 10.6, filter: cls('wood'), layout: { 'line-join': 'round' }, paint: { 'line-color': PAL.woodInk, 'line-width': W(10, 0.7, 14, 1.4), 'line-opacity': 0.5 } },
    ...cover('wet', 'landcover', cls('wetland'), '#CFE0D8', 'm-palude'),
    /* i paesi: da lontano dei tettucci (quadratini messi a mano), da vicino tante casette. v36: prima c'era un tratteggio a matita, tolto perché le lineette erano troppe */
    ...cover('built', 'landuse', cls('residential', 'industrial', 'commercial', 'retail', 'suburb', 'neighbourhood'), PAL.built, ['step', ['zoom'], 'm-tetti', 11.4, 'm-case']),
    ...cover('water', 'water', null, PAL.water, 'm-onde'),
    { id: 'coast', type: 'line', source: 'o', 'source-layer': 'water', paint: { 'line-color': PAL.waterInk, 'line-width': W(7, 0.6, 14, 1.6), 'line-opacity': 0.8 } },
    { id: 'river', type: 'line', source: 'o', 'source-layer': 'waterway', layout: { 'line-cap': 'round' }, paint: { 'line-color': PAL.waterInk, 'line-width': W(8, 0.7, 14, 4.5), 'line-opacity': 0.75 } },
    { id: 'border', type: 'line', source: 'o', 'source-layer': 'boundary', filter: ['all', ['<=', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': PAL.soft, 'line-width': 1.3, 'line-dasharray': [5, 3, 1, 3] } },
    { id: 'runway', type: 'line', source: 'o', 'source-layer': 'aeroway', filter: ['==', ['get', 'class'], 'runway'], paint: { 'line-color': PAL.pale, 'line-width': W(10, 1, 14, 12) } },
    road('minor-b', ['minor', 'service'], PAL.pale, W(11, 0.5, 14, 4.6), 11),
    { id: 'rail', type: 'line', source: 'o', 'source-layer': 'transportation', minzoom: 8, filter: ['==', ['get', 'class'], 'rail'], paint: { 'line-color': PAL.ink, 'line-width': 1.1, 'line-dasharray': [6, 3] } },
    road('tertiary-b', ['tertiary'], PAL.soft, W(9, 0.5, 14, 6.6), 9),
    road('secondary-b', ['secondary'], '#55524A', W(7, 0.5, 14, 8.6)),
    road('primary-b', ['primary', 'trunk'], '#2B2925', W(6, 0.8, 14, 10.6)),
    /* l'autostrada: una riga a penna dentro una passata di evidenziatore */
    { ...road('motorway', ['motorway'], PAL.acid, W(6, 2.6, 14, 15), 7.5), paint: { 'line-color': PAL.acid, 'line-width': W(6, 2.6, 14, 15), 'line-opacity': 0.95 } },
    road('motorway-b', ['motorway'], PAL.ink, W(6, 1.0, 14, 3.4)),
    road('minor', ['minor', 'service'], PAL.white, W(12.5, 0.3, 14, 2.8), 12.5),
    road('tertiary', ['tertiary'], PAL.white, W(12, 0.4, 14, 4.4), 12),
    road('secondary', ['secondary'], PAL.white, W(11, 0.4, 14, 6.2), 11),
    road('primary', ['primary', 'trunk'], PAL.white, W(10, 0.4, 14, 7.8), 10),
    /* le cime disegnate: da lontano solo il disegno, da vicino col nome scritto a mano sotto */
    { id: 'cime', type: 'symbol', source: 'o', 'source-layer': 'mountain_peak', minzoom: 7, maxzoom: 10, filter: ['all', ['==', ['get', 'class'], 'peak'], ['<=', ['get', 'rank'], 4]],
      layout: { 'icon-image': CIMA, 'icon-size': W(7, 0.42, 10, 0.6), 'icon-padding': 4, 'symbol-sort-key': ['get', 'rank'] }, paint: { 'icon-opacity': 0.75 } },
    { id: 'peak', type: 'symbol', source: 'o', 'source-layer': 'mountain_peak', minzoom: 10, filter: ['all', ['==', ['get', 'class'], 'peak'], ['<=', ['get', 'rank'], 2]],
      layout: { 'text-field': ['get', 'name'], 'text-font': ['Caveat'], 'text-size': 14, 'text-max-width': 8, 'icon-image': CIMA, 'icon-size': 0.62, 'icon-anchor': 'bottom', 'text-anchor': 'top', 'text-offset': [0, 0.05], 'text-optional': true },
      paint: { 'text-color': PAL.soft, 'text-halo-color': PAL.paper, 'text-halo-width': 1.2 } },
    { id: 'wname', type: 'symbol', source: 'o', 'source-layer': 'water_name', filter: ['==', ['geometry-type'], 'Point'],
      layout: { 'text-field': ['get', 'name'], 'text-font': ['Caveat'], 'text-size': 15, 'text-letter-spacing': 0.02, 'text-max-width': 6 }, paint: { 'text-color': '#234FB4', 'text-halo-color': PAL.water, 'text-halo-width': 1.2 } },
    { id: 'street', type: 'symbol', source: 'o', 'source-layer': 'transportation_name', minzoom: 11.5,
      layout: { 'symbol-placement': 'line', 'text-field': ['coalesce', ['get', 'name'], ['get', 'ref']], 'text-font': ['Caveat'], 'text-size': W(12, 13.5, 14.5, 17), 'symbol-spacing': 260, 'text-max-angle': 40 },
      paint: { 'text-color': PAL.ink, 'text-halo-color': PAL.white, 'text-halo-width': 1.5 } },
    label('hamlet', ['hamlet', 'suburb'], 12.5, 14, PAL.soft),
    label('village', ['village'], 10, W(10, 14, 14, 19), '#3B3833', 'Caveat', { ...GIRA, 'icon-image': ['step', ['zoom'], borgo('m-borgo3', 'm-borgo2', 'm-borgo3'), 12.4, ''], 'icon-size': 0.6, 'icon-optional': true }),
    label('town', ['town'], 8, W(8, 13.5, 14, 21), PAL.ink, 'Londrina', { ...GIRA, 'text-letter-spacing': 0.02, 'icon-image': ['step', ['zoom'], borgo('m-borgo1', 'm-borgo2', 'm-borgo3'), 11.2, ''], 'icon-size': W(8, 0.5, 11, 0.72) })
    /* v37: i quattro capoluoghi non sono più qui: li scrive la pagina (CAPO, più sotto), grandi, e li sposta se un evento ci finisce sopra */
  ]
};
/* v37 · su telefono, alla prima vista, il Friuli deve stare sopra il pulsante «attacca» (prima Trieste ci finiva sotto).
   Il margine sotto arriva fino al pulsante e alla striscia «da non perdere»; alla mappa restano comunque almeno 110 px */
const padSotto = () => { const base = Math.round(Math.min(205, innerHeight * .3)), su = Math.round(($('count')?.getBoundingClientRect().bottom || 196) + 4), a = $('dock')?.getBoundingClientRect().top;   /* #dock è fermo anche mentre il pulsante saluta */
  if (!a) return base; const fino = Math.round(innerHeight - a + 2);
  return Math.round(Math.min(fino, innerHeight - su - 110)); };
const pad0 = padSotto();
const map = new maplibregl.Map({ container: 'map', style, bounds: [[12.3, 45.55], [13.95, 46.67]], fitBoundsOptions: { padding: wide.matches ? { top: 40, bottom: 92, left: 40, right: 48 } : { top: Math.round(($('count')?.getBoundingClientRect().bottom || 196) + 4), bottom: pad0, left: 10, right: 16 } },
  minZoom: 6.2, maxZoom: 14.5, maxBounds: wide.matches ? [[10.9, 44.5], [15.4, 47.7]] : [[10.9, 43.3], [15.4, 48.5]], dragRotate: false, pitchWithRotate: false, attributionControl: false });
map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');
map.touchZoomRotate.disableRotation();
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
map.on('error', e => console.warn('mappa:', e.error?.message || e));
const meEl = document.createElement('div'); meEl.className = 'me'; const meLabel = () => { meEl.title = 'Parti da ' + homeName() + ': tocca per cambiare'; meEl.innerHTML = '<span>tu · ' + esc(home ? home.n : 'Udine') + '</span>'; };
meLabel(); meEl.setAttribute('role', 'button'); meEl.tabIndex = 0; meEl.onclick = ev => { ev.stopPropagation(); openHome(); };
const meMk = new maplibregl.Marker({ element: meEl }).setLngLat(origin()).addTo(map);

const line = e => { const src = map.getSource('line'); if (!src) return;
  src.setData({ type: 'FeatureCollection', features: e ? [{ type: 'Feature', geometry: { type: 'LineString', coordinates: [origin(), e.ll] }, properties: {} }] : [] }); };
const ZONE = [];
map.on('load', () => {
  /* il Friuli è un foglio ritagliato a forbice e attaccato al muro: fuori c'è il muro, sotto due fogli colorati */
  const E = window.SF_EDGE;
  if (E) {
    /* v37 · il muro arriva più lontano (vedi maxBounds): stesso buco a forma di Friuli, cornice più grande */
    const muro = { ...E.mask, geometry: { ...E.mask.geometry, coordinates: [[[9.4, 42.2], [9.4, 49.6], [16.9, 49.6], [16.9, 42.2], [9.4, 42.2]], ...E.mask.geometry.coordinates.slice(1)] } };
    map.addSource('edge', { type: 'geojson', data: muro });
    map.addLayer({ id: 'edge-acid', type: 'fill', source: 'edge', paint: { 'fill-color': PAL.acid, 'fill-antialias': false } });
    const SH = wide.matches ? 6 : 4; /* spessore dell'ombra: più sottile su telefono, dove il foglio è piccolo */
    map.addLayer({ id: 'edge-hot', type: 'fill', source: 'edge', paint: { 'fill-color': PAL.hot, 'fill-translate': [SH, SH], 'fill-antialias': false } });
    map.addSource('sheet', { type: 'geojson', data: E.sheet });
    map.addLayer({ id: 'edge-in', type: 'line', source: 'sheet', paint: { 'line-color': PAL.ink, 'line-width': 2.5 } }, 'edge-acid');
    map.addLayer({ id: 'edge-wall', type: 'fill', source: 'edge', paint: { 'fill-color': PAL.wall, 'fill-translate': [SH * 2, SH * 2], 'fill-antialias': false } });
    /* v35: il muro a puntini (icon/muro-puntini.svg, scelto da Roberto) anche attorno alla regione. Sulla mappa i retini crescono con lo zoom:
       alla vista di partenza i puntini hanno la stessa misura di quelli del muro di fianco */
    { const im = new Image(); im.onload = () => { try { const S = 640, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'); c.fillStyle = PAL.wall; c.fillRect(0, 0, S, S); c.drawImage(im, 0, 0, S, S);
      const f = Math.pow(2, map.getZoom() - Math.floor(map.getZoom()));
      if (!map.hasImage('muro')) map.addImage('muro', c.getImageData(0, 0, S, S), { pixelRatio: 2 * f }); if (map.getLayer('edge-wall')) map.setPaintProperty('edge-wall', 'fill-pattern', 'muro'); } catch (e) {} }; im.src = 'icon/muro-puntini.svg'; }
    map.addLayer({ id: 'edge-out', type: 'line', source: 'sheet', paint: { 'line-color': PAL.ink, 'line-width': 1.5, 'line-translate': [SH * 2, SH * 2] } });
    /* v36: i nomi di città e paesi stanno sopra il bordo del foglio, così un nome sul confine (Gorizia) si legge intero anche da lontano:
       se serve passa sopra le strisce gialla e rosa e sopra il muro, come già fanno i nomi delle zone. Salgono solo i posti del Friuli
       (E.dentro = il confine vero, fatto da strumenti/edge36.py): il foglio arriva 1 km oltre il confine e senza questo filtro
       sul muro finirebbero anche Nova Gorica, Cordignano e gli altri paesi di là. Quelli non si disegnano più */
    ['hamlet', 'village', 'town', 'city'].forEach(id => { if (!map.getLayer(id)) return;
      map.setFilter(id, ['all', map.getFilter(id), ['within', E.dentro || E.sheet]]); map.moveLayer(id); });
    E.tapes.forEach(([lo, la, rot]) => { const el = document.createElement('div'); el.className = 'tape-m'; el.innerHTML = `<span style="transform:rotate(${rot}deg)"></span>`;
      new maplibregl.Marker({ element: el, anchor: 'center', offset: [6, 6] }).setLngLat([lo, la]).addTo(map); });
  }
  /* nomi delle zone scritti a mano, ognuno col suo disegno: abete, guglie, grappolo, gubana, sassi, pannocchia, muretto, casone, pesce, vela */
  const ZD = { 'Carnia': 'z-carnia', 'Val Canale': 'z-canale', 'Alpi Giulie': 'z-giulie', 'Dolomiti Friulane': 'z-dolomiti', 'Magredi': 'z-magredi', 'Valli del Natisone': 'z-natisone', 'Collio': 'z-collio', 'Carso': 'z-carso',
    'Laguna di Marano': 'z-marano', 'Laguna di Grado': 'z-grado', 'Golfo di Trieste': 'z-golfo', 'Bassa friulana': 'z-bassa' };
  const zd = t => { const a = CARTA[ZD[t]]; return a ? `<svg class="area-d${/Laguna|Golfo/.test(t) ? ' is-sea' : ''}" viewBox="0 0 ${a.w} ${a.h}" aria-hidden="true"><path d="${a.d}" fill="currentColor" fill-rule="evenodd"/></svg>` : ''; };
  [['Carnia', 12.93, 46.46, -6, 1], ['Val Canale', 13.44, 46.5, 4], ['Alpi Giulie', 13.5, 46.39, -3, 1], ['Dolomiti Friulane', 12.52, 46.32, 5, 1], ['Magredi', 12.78, 46.05, -4], ['Valli del Natisone', 13.53, 46.15, 6],
    ['Collio', 13.5, 45.985, -5], ['Carso', 13.71, 45.775, -8], ['Laguna di Marano', 13.15, 45.732, 3], ['Laguna di Grado', 13.41, 45.712, -3], ['Golfo di Trieste', 13.56, 45.625, -4, 1], ['Bassa friulana', 13.2, 45.86, 3]].forEach(([t, lo, la, rot, big]) => {
    const el = document.createElement('div'); el.className = 'area' + (big ? '' : ' is-minor'); el.innerHTML = zd(t) + `<span style="transform:rotate(${rot}deg)">${t}</span>`;
    ZONE.push({ el, mk: new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([lo, la]).addTo(map) });
  });
  map.addSource('poi', { type: 'geojson', data: { type: 'FeatureCollection', features: PLACES.map(e => ({ type: 'Feature', geometry: { type: 'Point', coordinates: e.ll }, properties: { id: e.id, col: e.fam === 'memoria' ? '#44403C' : e.col } })) } });
  /* v37: i puntini dei posti sono simboli della cartina, sotto tutti i nomi: così dove c'è una scritta, un pin o un timbro il puntino non si disegna
     (prima erano cerchi sempre sopra, e finivano dentro le parole). Valgono a ogni zoom: ci tornano anche i timbri che non trovano spazio */
  map.addLayer({ id: 'poi-dots', type: 'symbol', source: 'poi', filter: ['in', ['get', 'id'], ['literal', []]],
    layout: { 'icon-image': ['concat', 'dot-', ['coalesce', ['get', 'col'], '#151515']], 'icon-size': W(7, 0.6, 9.4, 1), 'icon-padding': 0 } }, map.getLayer('cime') ? 'cime' : undefined);
  map.on('mousemove', 'poi-dots', () => { map.getCanvas().style.cursor = 'pointer'; }); map.on('mouseleave', 'poi-dots', () => { map.getCanvas().style.cursor = ''; });
  /* v37 · 'ingombri': quadratini invisibili messi sopra pin, timbri e nomi scritti in pagina (li aggiorna ordina()). È l'ultimo livello di scritte,
     quindi la cartina lo sistema per primo e i suoi nomi non finiscono lì sotto: si spostano di lato o spariscono */
  map.addImage('vuoto', { width: 8, height: 8, data: new Uint8Array(8 * 8 * 4) });
  map.addSource('ingombri', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'ingombri', type: 'symbol', source: 'ingombri', layout: { 'icon-image': 'vuoto', 'icon-size': ['get', 's'], 'icon-allow-overlap': true, 'icon-padding': 1 } });
  map.addSource('line', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'line', type: 'line', source: 'line', paint: { 'line-color': PAL.hot, 'line-width': 3, 'line-dasharray': [2, 1.6] } });
});
let markers = [];
/* Gerarchia: più gente dice "ci vado", più il pin è grande. Sopra le 100 persone mostra anche il numero. */
const tier = e => { const n = count(e); return n >= 100 ? 3 : n >= 50 ? 2 : n >= 25 ? 1 : 0; };
const SIZE = [[36, 20], [42, 23], [50, 28], [58, 32]], DOTS_Z = 9.4;
function pinHtml(e) {
  const fv = isFav(e.id), fnew = fv && favNew === e.id ? 'is-new' : '';
  if (fv && isPlace(e)) return `<span class="favp ${selected === e.id ? 'is-selected' : ''} ${e.r === 1 ? 'is-top' : ''} ${fnew}">${selected === e.id ? `<span class="sf-pin__title">${esc(e.t)}</span>` : ''}${heart(true)}${artOf(e)}</span>`;
  if (e.c === 'poi' && !e.user) return stamp(e, `poi-art ${selected === e.id ? 'is-selected' : ''} ${e.r === 1 ? 'is-top' : ''}`, (selected === e.id ? `<span class="sf-pin__title">${esc(e.t)}</span>` : '') + (pvotes[e.id] > 0 ? '<i class="liked" aria-hidden="true"></i>' : ''));
  const sel = selected === e.id, live = isLive(e), exp = live && left(e) <= 30, t = tier(e), [w, f] = SIZE[t];
  const cls = ['sf-pin', 'c-' + e.c, sel ? 'is-selected' : '', e.user ? 'is-user' : '', exp ? 'is-expiring' : '', 't' + t, e.ph && !fv ? 'has-ph' : '', fv ? 'is-fav' : '', fnew].join(' ');
  const state = exp ? `<span class="sf-pin__state sf-tag">-${left(e)}'</span>`
    : live ? `<span class="sf-pin__ring"></span><span class="sf-pin__state sf-tag"><span class="sf-dot" aria-hidden="true"></span>Live</span>` : '';
  const kind = e.user && e.k ? `<span class="pin-k c-${e.k}" aria-hidden="true"></span>` : '';
  const crowd = t >= 2 ? `<span class="pin-n"><i class="ti ti-walk" aria-hidden="true"></i>${count(e)}${es(e)}</span>` : '';
  return `<div class="${cls}" style="--size-pin:${w}px;--size-pin-selected:${Math.max(48, w + 6)}px;font-size:${f}px">${sel ? `<span class="sf-pin__title">${esc(e.t)}</span>` : ''}${fv ? heart(true, 'pin-heart') : ''}${state}${kind}${e.ph && !fv ? `<img class="pin-ph" src="${esc(e.ph)}" alt="">` : sym(e)}${crowd}${e.demo ? ES('is-pin') : ''}${hash(e) && !sel ? `<span class="pin-h">${esc(hash(e))}</span>` : ''}</div>`;
}
const isPlace = e => e.c === 'poi' && !e.user;
/* voti ai posti nella versione condivisa: quanti dicono che vale la visita */
const pvText = id => { const o = R.pv[id] || { up: 0, dn: 0 }, t = []; if (o.up) t.push(o.up === 1 ? '1 persona dice che vale la visita' : o.up + ' persone dicono che vale la visita'); if (o.dn) t.push((o.dn === 1 ? '1 persona dice' : o.dn + ' dicono') + ' che si può saltare');
  return t.length ? t.join(', ') + '.' : 'Nessuno ha ancora votato questo posto: il tuo sarebbe il primo voto.'; };
const likeT = e => { const up = cloud ? (R.pv[e.id]?.up || 0) : 0, mine_ = pvotes[e.id] > 0;
  return mine_ ? (up > 1 ? 'Vale la visita per te e ' + (up === 2 ? 'un’altra persona' : 'altre ' + (up - 1)) : 'Per te vale la visita') : up ? 'Vale la visita per ' + (up === 1 ? '1 persona' : up + ' persone') : ''; };
/* ---------- già che sei lì: i posti attorno a un evento, e attorno a un posto gli eventi veri dei prossimi giorni ---------- */
const fmtNear = k => k < 0.95 ? 'a ' + Math.max(1, Math.round(k * 10)) * 100 + ' m' : 'a ' + (k < 9.5 ? k.toFixed(1).replace('.', ',').replace(',0', '') : Math.round(k)) + ' km';
const nb = (x, sub) => `<button type="button" class="nb" data-near="${esc(x.id)}">${isPlace(x) ? stamp(x, 'in-row') : `<span class="sq c-${x.c}">${sym(x)}</span>`}<span><b>${esc(x.t)}</b><small>${esc(sub)}</small></span><i class="ti ti-chevron-right" aria-hidden="true"></i></button>`;
function nearBlock(e) {
  const d = x => dist(x.ll, e.ll), byD = (a, b) => d(a) - d(b);
  if (isPlace(e)) { const sober = e.pk === 'memoria';
    const ev = sober ? [] : all().filter(x => isFinite(x.e) && !x.user && d(x) <= 8).sort((a, b) => a.s - b.s).slice(0, 3);
    const pl = PLACES.filter(x => x.id !== e.id && (!sober || x.fam === 'memoria' || x.fam === 'storia') && d(x) <= 4).sort(byD).slice(0, 3);
    return ev.length || pl.length ? `<div class="nearby"><b>${sober ? 'Nei dintorni' : 'Da queste parti'}</b>${ev.map(x => nb(x, span(x) + ' · ' + fmtNear(d(x)))).join('')}${pl.map(x => nb(x, (x.tag || 'Posto') + ' · ' + fmtNear(d(x)))).join('')}</div>` : ''; }
  let pl = PLACES.filter(x => x.pk !== 'memoria' && d(x) <= 3).sort((a, b) => (a.r - b.r) || byD(a, b)).slice(0, 3);
  if (pl.length < 2) pl = PLACES.filter(x => x.pk !== 'memoria' && d(x) <= 10).sort(byD).slice(0, 3);
  return pl.length ? `<div class="nearby"><b>Già che sei lì</b>${pl.sort(byD).map(x => nb(x, (x.tag || 'Posto') + ' · ' + fmtNear(d(x)))).join('')}</div>` : '';
}
/* ---------- ricorrenze: i posti con una data fissa nel loro «quando» tornano nel giorno giusto. Sono promemoria, non eventi verificati ---------- */
const MI = { gennaio: 0, febbraio: 1, marzo: 2, aprile: 3, maggio: 4, giugno: 5, luglio: 6, agosto: 7, settembre: 8, ottobre: 9, novembre: 10, dicembre: 11 };
const MRE = Object.keys(MI).join('|');
const recDays = wn => { const out = [], t = nrm(wn), rng = new RegExp('dal (\\d{1,2}) al (\\d{1,2}) (' + MRE + ')').exec(t);
  if (rng) { for (let g = +rng[1]; g <= +rng[2]; g++) out.push([MI[rng[3]], g]); return out; }
  const re = new RegExp('(\\d{1,2})º?(?: e (\\d{1,2}))? (' + MRE + ')', 'g'); let m; while ((m = re.exec(t))) { out.push([MI[m[3]], +m[1]]); if (m[2]) out.push([MI[m[3]], +m[2]]); } return out; };
let REC = null;
const recOn = k => { REC ||= PLACES.filter(x => x.wn).map(x => ({ p: x, days: recDays(x.wn) })).filter(x => x.days.length);
  const g = new Date(); g.setDate(g.getDate() + k); return REC.filter(x => x.days.some(([m, n]) => m === g.getMonth() && n === g.getDate())).map(x => x.p); };
const recBlock = (k, sub) => { const r = recOn(k); return r.length ? `<div class="group ${sub ? 'is-sub' : ''}">Ricorrenze · ${r.length}</div><p class="sf-small rec-lead">${ill('pignarul', 'ill-rec')}Si usa da sempre in questo giorno. Il programma di quest’anno va controllato.</p>${r.map(row).join('')}` : ''; };
let largoK = { chiave: '', k: 1 };
function drawPins(list) {
  markers.forEach(m => m.remove()); markers = [];
  let groups = []; const z = map.getZoom(), allPlaces = only === 'poi' || !!q.trim();
  /* i luoghi fissi non devono affollare: da lontano solo i luoghi simbolo, gli altri compaiono avvicinandosi */
  dotIds = allPlaces || z >= DOTS_Z ? [] : list.filter(e => isPlace(e) && e.r !== 1 && e.id !== selected && !isFav(e.id)).map(e => e.id);   /* v37: il filtro dei puntini lo mette ordina() */
  list = list.filter(e => !isPlace(e) || e.id === selected || allPlaces || isFav(e.id) || (e.r === 1 ? z >= 6.8 : z >= DOTS_Z));
  const ord = list.slice().sort((a, b) => (b.id === selected) - (a.id === selected) || isFav(b.id) - isFav(a.id) || (a.r || 0) - (b.r || 0) || count(b) - count(a));
  const fai = k => { const gs = []; ord.forEach(e => {
    const p = map.project(e.ll), solo = e.id === selected || isFav(e.id) || !!e.mine;   /* il proprio pin non finisce mai in un mucchio */
    const g = solo ? null : gs.find(g => !g.solo && g.place === isPlace(e) && Math.hypot(g.p.x - p.x, g.p.y - p.y) < (g.place ? (z < 8 ? 20 : 26) : (30 + SIZE[tier(g.items[0])][0] / 4) * k));
    g ? g.items.push(e) : gs.push({ p, items: [e], solo, place: isPlace(e) }); }); return gs; };
  /* v39 · i giorni pieni (cento e passa eventi): se sullo schermo ci sono più mucchi di quanti ce ne stanno comodi, si raccolgono a distanza
     più larga. Restano pochi numeri ben staccati e c'è posto per i nomi; nei giorni normali non cambia niente. La misura scelta resta ferma
     finché non cambia la vista, così aprire una scheda non rimescola i mucchi */
  { const C = map.getContainer(), cw = C.clientWidth, ch = C.clientHeight, ce = map.getCenter();
    const su = wide.matches ? 40 : Math.round(($('count')?.getBoundingClientRect().bottom || 196) - C.getBoundingClientRect().top + 4), giu = wide.matches ? 92 : padSotto();
    const posto = Math.max(8, Math.min(40, Math.round((cw - 26) * Math.max(120, ch - su - giu) / 15000)));
    const inVista = gs => gs.filter(g => !g.place && !g.solo && g.p.x > 0 && g.p.x < cw && g.p.y > 0 && g.p.y < ch).length;
    const chiave = [z.toFixed(2), ce.lng.toFixed(3), ce.lat.toFixed(3), cw, ch, when, only, q.trim(), list.length].join('|');
    let k = 1;
    if (largoK.chiave === chiave) k = largoK.k; else { while (k < 2.3 && inVista(fai(k)) > posto) k *= 1.2; largoK = { chiave, k }; }
    groups = fai(k); }
  const disegna = () => { markers.forEach(m => m.remove()); markers = []; groups.forEach(g => {
    const e = g.items[0], el = document.createElement('div');
    el.className = 'mk'; el.tabIndex = 0; el.setAttribute('role', 'button');
    if (g.items.length > 1) {
      el.setAttribute('aria-label', g.items.length + (g.place ? ' posti vicini' : ' eventi vicini'));
      const tot = g.items.reduce((n, x) => n + count(x), 0), big = tot >= 100 ? 50 : tot >= 50 ? 44 : 36;
      el.innerHTML = `<div class="sf-cluster" style="width:${big}px;height:${big}px"><span class="c-${g.items[0].c}"></span><span class="c-${g.items[1].c}"></span><b>${g.items.length}</b></div>`;
      if (g.place) el.innerHTML = stamp(e, `poi-art ${e.r === 1 ? 'is-top' : ''}`, `<b class="poi-n">${g.items.length}</b>`);
      el.onclick = ev => { ev.stopPropagation();
        const b = new maplibregl.LngLatBounds(); g.items.forEach(x => b.extend(x.ll));
        /* v39 · eventi nello stesso identico punto (la stessa piazza, lo stesso teatro): avvicinarsi non li separa mai, quindi si apre il loro elenco */
        mossa = true;   /* toccare un mucchio è muovere la mappa: da qui non si rimette più da sola su tutto il Friuli (succedeva aprendo l'elenco di un mucchio) */
        const a = map.project(b.getSouthWest()), c = map.project(b.getNorthEast()), daVicino = Math.hypot(a.x - c.x, a.y - c.y) * Math.pow(2, 14.5 - map.getZoom());
        if (!g.place && (daVicino < 34 || map.getZoom() > 13.5)) return openGroup(g.items);
        if (map.getZoom() > 13.5) return open(e.id);
        /* il tocco su un mucchio deve sempre avvicinare. Nei giorni pieni i mucchi sono larghi, e l'inquadratura che li contiene tutti può
           essere quella in cui si è già: allora ci si avvicina comunque di un livello abbondante, sul punto dove stanno in media i suoi eventi */
        const cam = map.cameraForBounds(b, { padding: 120, maxZoom: 14 }), zOra = map.getZoom();
        if (cam && cam.zoom >= zOra + .9) map.fitBounds(b, { padding: 120, maxZoom: 14, animate: !calm.matches });
        else map.easeTo({ center: [g.items.reduce((n, x) => n + x.ll[0], 0) / g.items.length, g.items.reduce((n, x) => n + x.ll[1], 0) / g.items.length], zoom: Math.min(14, zOra + 1.3), animate: !calm.matches }); };
    } else {
      el.setAttribute('aria-label', (isFav(e.id) ? 'Tra i tuoi preferiti: ' : '') + e.t);
      el.innerHTML = pinHtml(e);
      el.onclick = ev => { ev.stopPropagation(); open(e.id); };
    }
    el.onkeydown = ev => { if (ev.key === 'Enter') el.click(); };
    const m = new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -8] }).setLngLat(g.items.length > 1 ? g.items[0].ll : e.ll).addTo(map);
    el.style.zIndex = e.id === selected ? 9 : isFav(e.id) ? 8 : g.place ? 0 : (g.items.length > 1 ? 1 : 2 + tier(e)) + (isLive(e) ? 1 : 0);
    m._g = g; markers.push(m);
  }); };
  disegna();
  /* v39 · due foglietti non si devono mai pestare. Dopo averli disegnati si misurano come sono davvero (bordo, ombra e testa della puntina
     compresi): se due si toccano diventano un mucchio solo, e si ridisegna. Chi sta fuori dai mucchi (scelto, preferiti, i propri) lo scosta ordina() */
  for (let giro = 0; giro < 6; giro++) {
    const B = markers.filter(m => m._g && !m._g.place && !m._g.solo).map(m => ({ g: m._g, r: [...m.getElement().querySelectorAll('.sf-pin, .sf-cluster, .sf-pin__state, .sf-pin__title, .pin-n, .esempio')].map(x => { const r = x.getBoundingClientRect(); if (r.width < .5) return null;
      const su = x.matches('.sf-pin') ? parseFloat(getComputedStyle(x).fontSize) * .66 + 3 : x.matches('.sf-cluster') ? 8 : 1, d = x.matches('.sf-pin, .sf-cluster') ? 8 : 1; return { l: r.left - d, t: r.top - su, r: r.right + d + 1, b: r.bottom + d }; }).filter(Boolean) }));
    const via = new Set(), tocca = (a, b) => a.r.some(p => b.r.some(o => Math.min(p.r, o.r) - Math.max(p.l, o.l) > 0 && Math.min(p.b, o.b) - Math.max(p.t, o.t) > 0));
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j]; if (via.has(a.g) || via.has(b.g) || !tocca(a, b)) continue;
      const [tiene, entra] = a.g.items.length >= b.g.items.length ? [a.g, b.g] : [b.g, a.g]; tiene.items.push(...entra.items); via.add(entra); }
    if (!via.size) break; groups = groups.filter(g => !via.has(g)); disegna(); }
}
/* ---------- v37 · ordine sulla mappa: a ogni zoom niente deve coprire niente ----------
   Chi vince, dall'alto:
   1. eventi, mucchi di eventi, il posto scelto e i preferiti: non si nascondono e non si spostano mai;
   2. i nomi dei quattro capoluoghi: grandi, scritti in pagina (non dentro la cartina) così si possono spostare di fianco a un evento;
   3. i nomi delle zone col loro disegno: si spostano di poco, e se non c'è posto spariscono finché non ci si avvicina;
   4. i timbri dei posti: restano dove c'è spazio, gli altri tornano puntini (si toccano lo stesso);
   5. i nomi scritti nella cartina (cittadine, paesi, monti, acque): li sposta o li toglie la cartina stessa, che vede tutto quello
      che c'è sopra attraverso il livello invisibile 'ingombri'. */
const CAPO = [['Udine', 13.2358, 46.0634], ['Trieste', 13.7677, 45.6501], ['Pordenone', 12.6601, 45.9544], ['Gorizia', 13.6253, 45.9454]].map(([n, lo, la]) => {
  const el = document.createElement('div'), a = CARTA.citta; el.className = 'capo is-via';
  el.innerHTML = (a ? `<svg class="capo-d" viewBox="0 0 ${a.w} ${a.h}" aria-hidden="true"><path d="${a.d}" fill="currentColor" fill-rule="evenodd"/></svg>` : '') + `<span class="capo-n">${n}</span>`;
  return { n, ll: [lo, la], el, mk: new maplibregl.Marker({ element: el, anchor: 'top-left' }).setLngLat([lo, la]).addTo(map), dx: 0, dy: 0 }; });
/* grandezza del nome di un capoluogo: da lontano già ben più grande di una cittadina (che sta sui 13-14 px), poi cresce con lo zoom */
const capoPx = z => { const S = [[6.2, 19], [6.9, 21], [8, 24], [10, 29], [12.6, 33]]; if (z <= S[0][0]) return S[0][1];
  for (let i = 1; i < S.length; i++) if (z <= S[i][0]) return Math.round(S[i - 1][1] + (z - S[i - 1][0]) / (S[i][0] - S[i - 1][0]) * (S[i][1] - S[i - 1][1])); return S[S.length - 1][1]; };
const rc = el => { if (!el) return null; const r = el.getBoundingClientRect(); return r.width > 0.5 && r.height > 0.5 ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null; };
const ovl = (a, b, pad = 0) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l) - pad) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t) - pad);
const GIRI = [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
let dotIds = [], dotsK = '', ingombriK = '', ordinaT = 0;
const spinte = {};   /* di quanto è scostato ogni pin che sta fuori dai mucchi, per non farlo saltare a ogni ridisegno */
function ordina() {
  const M = map.getContainer().getBoundingClientRect(); if (M.width < 50) return;
  const z = map.getZoom(), fermi = [], molli = [];
  markers.forEach(m => m.getElement().classList.remove('is-giu', 'no-h'));
  /* 1 · quello che non si tocca: eventi e mucchi, il posto scelto, i preferiti, il segnaposto «tu», le note */
  const eventi = markers.filter(m => m._g && (!m._g.place || m._g.solo)), timbri = markers.filter(m => m._g && m._g.place && !m._g.solo);
  /* il foglietto di un evento è più grande della sua scatola: ha il bordo, l'ombra netta e la testa della puntina che sporge sopra */
  const largo = (x, r) => { if (!x.matches('.sf-pin, .sf-cluster, .poi-art, .favp')) return r; const su = x.matches('.sf-pin') ? parseFloat(getComputedStyle(x).fontSize) * .66 + 1 : 6; return { l: r.l - 6, t: r.t - su, r: r.r + 7, b: r.b + 6 }; };
  /* 0 · il proprio pin e i preferiti restano fuori dai mucchi, così non spariscono dentro un numero. Se però finiscono sopra un mucchio
     o un altro pin si scostano di lato quel tanto che basta, come una puntina messa accanto: da lontano sono pochi chilometri,
     da vicino non serve più e tornano al loro posto */
  { const PEZZI = '.sf-pin, .sf-cluster, .poi-art, .favp, .sf-pin__state, .sf-pin__title, .pin-n, .esempio', pezzi = m => [...m.getElement().querySelectorAll(PEZZI)].map(x => { const r = rc(x); return r && largo(x, r); }).filter(Boolean);
    eventi.filter(m => m._g.solo && m._g.items[0].id !== selected).forEach(m => { const id = m._g.items[0].id; m.setOffset([0, -8]); const miei = pezzi(m); if (!miei.length) return;
      const altri = eventi.filter(o => o !== m).flatMap(pezzi), prima = spinte[id] || [0, 0];
      const urto = (dx, dy) => miei.reduce((n, r) => n + altri.reduce((k, o) => k + ovl({ l: r.l + dx, t: r.t + dy, r: r.r + dx, b: r.b + dy }, o), 0), 0);
      if (!urto(0, 0)) { delete spinte[id]; return; }
      let best = [0, 0, urto(0, 0) * 10];
      GIRI.forEach(([ux, uy]) => { for (let k = 1; k <= 7; k++) { const dx = ux * k * 8, dy = uy * k * 8, c = urto(dx, dy) * 10 + Math.hypot(dx, dy) - (dx === prima[0] && dy === prima[1] ? 5 : 0); if (c < best[2]) best = [dx, dy, c]; } });
      spinte[id] = [best[0], best[1]]; m.setOffset([best[0], best[1] - 8]); }); }
  eventi.forEach(m => m.getElement().querySelectorAll('.sf-pin, .sf-cluster, .poi-art, .favp, .sf-pin__state, .sf-pin__title, .pin-n, .esempio').forEach(x => { const r = rc(x); if (r) fermi.push({ ...largo(x, r), o: m }); }));
  { const d = rc(meEl), t = meEl.querySelector('span'); if (d) fermi.push(d);   /* la scritta «tu · …» sparisce se un evento le sta sopra */
    if (t) { t.style.visibility = ''; const r = rc(t); if (r) { if (fermi.some(o => o.o && ovl(r, o, 1) > 0)) t.style.visibility = 'hidden'; else fermi.push(r); } } }
  document.querySelectorAll('#map .tape-m span').forEach(x => { const r = rc(x); if (r) fermi.push(r); });   /* le puntine rosa sul bordo del foglio */
  markEls.forEach(m => { const r = rc(m.getElement()); if (r) { const cx = (r.l + r.r) / 2, cy = (r.t + r.b) / 2; fermi.push({ l: cx - 6, r: cx + 6, t: cy - 6, b: cy + 6, nota: 1 }); } });
  /* l'hashtag sotto un pin resta solo se non finisce sopra un altro evento */
  eventi.forEach(m => { const h = m.getElement().querySelector('.pin-h'), r = rc(h); if (!r) return;
    if (fermi.some(o => o.o !== m && !o.nota && ovl(r, o, 1) > 0)) m.getElement().classList.add('no-h'); else fermi.push({ ...r, o: m }); });
  /* i comandi appoggiati sopra la mappa: un nome non ci deve finire sotto */
  document.querySelectorAll('#count, #leg, #spinta, #scarica, #add, #add .attacca__pin, #rail, #addMenu:not([hidden]), .maplibregl-ctrl-top-right, .maplibregl-ctrl-bottom-left, #side .top, #days, #cats, #side .tabs').forEach(x => { const r = rc(x); if (r && ovl(r, { l: M.left, t: M.top, r: M.right, b: M.bottom }) > 0) molli.push(r); });
  const tR = timbri.map(m => ({ m, r: rc(m.getElement().querySelector('.poi-art, .favp') || m.getElement()) })).filter(x => x.r);
  /* 2 · i capoluoghi */
  const px = capoPx(z), casette = z < 11.2, pieni = [];
  CAPO.forEach(c => { c.el.style.setProperty('--capo', px + 'px'); c.el.classList.toggle('no-d', !casette); c.el.classList.remove('is-via'); });
  const metti = ordine => { pieni.length = 0; ordine.forEach(c => { c.el.classList.remove('is-via'); c.el.classList.toggle('no-d', !casette); c.stretto = false;
    const p = map.project(c.ll), X = M.left + p.x, Y = M.top + p.y; c.box = null;
    /* fuori dallo schermo non serve; e da molto vicino nemmeno: sei dentro la città, lì contano strade e posti */
    if (z >= 12.6 || X < M.left - 40 || X > M.right + 40 || Y < M.top - 40 || Y > M.bottom + 40) { c.el.classList.add('is-via'); return; }
    /* la città è finita sotto un comando (la testata, il pulsante attacca, le schede in basso): il suo nome da solo non direbbe niente */
    if (molli.some(o => X > o.l && X < o.r && Y > o.t && Y < o.b)) { c.el.classList.add('is-via'); return; }
    /* v39 · il nome resta vicino alla sua città: al massimo una settantina di pixel. Un nome finito lontano non dice più
       dov'è la città. Se con le casette non trova posto prova col solo nome, che è più piccolo; se nemmeno così, sparisce */
    const w = c.el.offsetWidth, d = c.el.querySelector('.capo-d');
    const prova = conD => { c.el.classList.toggle('no-d', !conD); const h = c.el.offsetHeight, dr = conD && d ? d.getBoundingClientRect() : null, dw = dr ? dr.width : 0, dh = dr ? dr.height : 0;
      /* di base: le casette sopra il punto e il nome appena sotto, come nella cartina */
      const bx = -w / 2, by = conD ? -dh : 3;
      const pezzi = (dx, dy) => { const l = X + bx + dx, t = Y + by + dy; return [{ l, t: t + dh, r: l + w, b: t + h }].concat(dh ? [{ l: l + w / 2 - dw / 2, t, r: l + w / 2 + dw / 2, b: t + dh }] : []); };
      const costo = (dx, dy) => { let s = Math.hypot(dx, dy) * 1.2 - (dx === c.dx && dy === c.dy ? 6 : 0), duro = 0, taglio = 0;
        pezzi(dx, dy).forEach(b => {
          fermi.forEach(o => { const a = ovl({ l: b.l - 3, t: b.t - 1, r: b.r + 3, b: b.b + 1 }, o, 1); s += a * (o.nota ? 15 : 100); if (!o.nota) duro += a; });   /* un filo d'aria: il nome non deve nemmeno sfiorare un foglietto */
          pieni.forEach(o => { const a = ovl(b, o); s += a * 100; duro += a; });
          molli.forEach(o => { s += ovl(b, o) * 40; });
          tR.forEach(o => { const a = ovl(b, o.r, 2); s += a * (z >= 10 ? 60 : 0.05); if (z >= 10) duro += a; });
          const fuori = (Math.max(0, M.left + 3 - b.l) + Math.max(0, b.r - M.right + 3)) * (b.b - b.t) + (Math.max(0, M.top + 3 - b.t) + Math.max(0, b.b - M.bottom + 3)) * (b.r - b.l);   /* tagliato dal bordo dello schermo = coperto */
          s += fuori * 100; taglio += fuori; });
        return [s, duro, taglio]; };
      let best = [0, 0, ...costo(0, 0)];
      GIRI.forEach(([ux, uy]) => { for (let k = 1; k <= 5; k++) { const dx = ux * k * 14, dy = uy * k * 11; if (Math.hypot(dx, dy) > 72) continue; const [s, duro, taglio] = costo(dx, dy); if (s < best[2]) best = [dx, dy, s, duro, taglio]; } });
      return { best, bx, by, pezzi, ok: best[3] <= 40 && best[4] <= 30 }; };
    let P = prova(casette); if (!P.ok && casette) P = prova(false);
    /* un nome coperto o mozzato dal bordo dello schermo non si mostra: meglio niente che mezzo nome */
    if (!P.ok) { c.el.classList.add('is-via'); c.stretto = true; return; }
    c.dx = P.best[0]; c.dy = P.best[1]; c.mk.setOffset([Math.round(P.bx + c.dx), Math.round(P.by + c.dy)]);
    c.box = P.pezzi(c.dx, c.dy); pieni.push(...c.box.map(b => ({ l: b.l - 6, t: b.t - 3, r: b.r + 6, b: b.b + 4 })));   /* un po' d'aria attorno: niente deve toccare il nome */
  }); return ordine.filter(c => c.stretto).length; };
  /* v39 · chi viene messo per primo si prende il posto migliore. Se così un nome resta senza posto si riprova mettendo prima quello,
     e si tiene il giro che ne lascia fuori di meno */
  { const fuori = metti(CAPO); if (fuori) { const st = CAPO.filter(c => c.stretto); if (metti([...st, ...CAPO.filter(c => !st.includes(c))]) >= fuori) metti(CAPO); } }
  /* 3 · i nomi delle zone: si spostano di poco; se il nome non ha posto spariscono, se manca posto solo al disegno resta il nome */
  ZONE.forEach(a => { a.el.classList.remove('is-via', 'no-d'); a.mk.setOffset([0, 0]); });
  ZONE.forEach(a => { if (z < 6.8) { a.el.classList.add('is-via'); return; }   /* col Friuli piccolo così non c'è posto per i nomi delle zone */
    const s0 = rc(a.el.querySelector('span')); if (!s0) return; const d0 = rc(a.el.querySelector('.area-d'));
    const sh = (r, dx, dy) => ({ l: r.l + dx, r: r.r + dx, t: r.t + dy, b: r.b + dy });
    const costo = (dx, dy) => { const S = sh(s0, dx, dy), D = d0 && sh(d0, dx, dy); let s = Math.hypot(dx, dy), nome = 0, dis = 0;
      [...fermi, ...pieni].forEach(o => { if (o.nota) return; nome += ovl(S, o, 1); if (D) dis += ovl(D, o, 1); });
      tR.forEach(o => { s += (ovl(S, o.r, 2) + (D ? ovl(D, o.r, 2) : 0)) * 0.05; });
      nome += (Math.max(0, M.left + 2 - S.l) + Math.max(0, S.r - M.right + 2)) * (S.b - S.t);   /* un nome tagliato dal bordo dello schermo è come coperto */
      molli.forEach(o => { nome += ovl(S, o); if (D) dis += ovl(D, o); });   /* e così uno finito sotto un comando */
      return [s + nome * 100 + dis * 12, nome, dis]; };
    let best = [0, 0, ...costo(0, 0)];
    GIRI.forEach(([ux, uy]) => { for (let k = 1; k <= 3; k++) { const dx = ux * k * 13, dy = uy * k * 11, c = costo(dx, dy); if (c[0] < best[2]) best = [dx, dy, ...c]; } });
    if (best[3] > 12) { a.el.classList.add('is-via'); return; }
    a.mk.setOffset([best[0], best[1]]); pieni.push(sh(s0, best[0], best[1]));
    if (d0) { if (best[4] > 12) a.el.classList.add('no-d'); else pieni.push(sh(d0, best[0], best[1])); }
  });
  /* 4 · i timbri dei posti: in ordine d'importanza, resta chi non tocca niente di più importante né un timbro già messo */
  const tenuti = [], giu = [];
  tR.forEach(({ m, r }) => { const cx = (r.l + r.r) / 2, cy = (r.t + r.b) / 2, rad = (r.r - r.l) / 2;
    const tocca = [...fermi, ...pieni].some(o => !o.nota && ovl(r, o, 2) > 0) || tenuti.some(o => Math.hypot(o.cx - cx, o.cy - cy) < o.rad + rad - 1);
    if (tocca) { m.getElement().classList.add('is-giu'); m._g.items.forEach(e => giu.push(e.id)); } else tenuti.push({ ...r, cx, cy, rad }); });
  /* i puntini: i posti minori da lontano, più i timbri che non hanno trovato posto. Sono simboli della cartina messi per ultimi:
     dove c'è un nome, un pin o un timbro il puntino non si disegna */
  if (map.getLayer('poi-dots')) { const ids = [...new Set([...dotIds, ...giu])], k = ids.join(); if (k !== dotsK) { dotsK = k; map.setFilter('poi-dots', ['in', ['get', 'id'], ['literal', ids]]); } }
  /* 5 · la cartina deve sapere dove stanno queste cose, per non scriverci sotto i suoi nomi */
  const src = map.getSource('ingombri');
  if (src) { const F = [], put = r => { const w = r.r - r.l, h = r.b - r.t, s = Math.max(8, Math.min(w, h)), nx = Math.max(1, Math.round(w / s)), ny = Math.max(1, Math.round(h / s));
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const q = map.unproject([r.l + (i + .5) * w / nx - M.left, r.t + (j + .5) * h / ny - M.top]);
        F.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [+q.lng.toFixed(5), +q.lat.toFixed(5)] }, properties: { s: +(Math.max(w / nx, h / ny) / 8).toFixed(2) } }); } };
    [...fermi.filter(o => !o.nota), ...pieni, ...tenuti].forEach(put);
    const k = JSON.stringify(F.map(f => [f.geometry.coordinates, f.properties.s])); if (k !== ingombriK) { ingombriK = k; src.setData({ type: 'FeatureCollection', features: F }); } }
}
const riordina = () => { try { ordina(); } catch (e) { console.warn('ordine della mappa:', e.message); } };
const ordinaPoi = () => { cancelAnimationFrame(ordinaT); ordinaT = requestAnimationFrame(riordina); };
/* dopo un ridisegno i pin entrano, crescono, si assestano e i caratteri finiscono di arrivare: si rimisura anche a cose ferme */
let ordinaDopo = 0;
const riordinaTutto = () => { riordina(); clearTimeout(ordinaDopo); ordinaDopo = setTimeout(ordinaPoi, 420); };
map.on('moveend', ordinaPoi); map.on('resize', ordinaPoi);
document.fonts?.ready?.then(ordinaPoi); document.fonts?.addEventListener?.('loadingdone', ordinaPoi);
map.once('load', () => { setTimeout(ordinaPoi, 1500); setTimeout(ordinaPoi, 2800); });
/* la vista di partenza su telefono: finché nessuno muove la mappa e non c'è una scheda aperta, il Friuli sta sopra i comandi in basso.
   Alla partenza la striscia «da non perdere» non c'è ancora, quindi il margine si rimisura a ogni ridisegno */
let padOra = pad0, casaK = '', mossa = false; map.on('movestart', e => { if (e.originalEvent) mossa = true; });
const casa = () => { if (wide.matches || mossa || selected) return; const b = padSotto(), k = innerWidth + 'x' + innerHeight; if (Math.abs(b - padOra) <= 6 && k === casaK) return; padOra = b; casaK = k;
  map.fitBounds([[12.3, 45.55], [13.95, 46.67]], { padding: { top: Math.round(($('count')?.getBoundingClientRect().bottom || 196) + 4), bottom: b, left: 10, right: 16 }, animate: false }); };
/* la striscia in basso cambia altezza quando arrivano i caratteri o i foglietti, e il telefono cambia misura quando il browser
   mostra o nasconde le sue barre: in tutti e due i casi il Friuli si rimette al suo posto (se nessuno ha ancora mosso la mappa) */
if (window.ResizeObserver) new ResizeObserver(() => { casa(); ordinaPoi(); }).observe($('dock'));
map.on('resize', casa);
const zoomTag = () => { $('map').dataset.z = Math.floor(map.getZoom()); };
map.on('zoom', zoomTag); zoomTag();
/* v37: il puntino di un posto, un cerchietto di carta col bordo del colore del posto */
const dotImg = col => { const S = 12, cv = document.createElement('canvas'); cv.width = cv.height = S * 2; const c = cv.getContext('2d'); c.scale(2, 2);
  c.beginPath(); c.arc(S / 2, S / 2, 4, 0, 7); c.fillStyle = '#FBF8EE'; c.fill(); c.lineWidth = 1.9; try { c.strokeStyle = col; } catch (e) {} c.stroke();
  return { width: S * 2, height: S * 2, data: new Uint8Array(c.getImageData(0, 0, S * 2, S * 2).data.buffer) }; };
map.on('styleimagemissing', e => { if (map.hasImage(e.id)) return; const im = e.id.startsWith('dot-') ? dotImg(e.id.slice(4)) : PAT[e.id] ? pat(e.id) : MANO[e.id] ? mano(e.id) : null; if (im) map.addImage(e.id, im, { pixelRatio: 2 }); });
/* i segni della cartina si caricano subito: il retino dei campi sta sul fondo, e un fondo non chiede da solo il disegno che gli manca */
map.once('style.load', () => Object.keys(MANO).forEach(id => { if (map.hasImage(id)) return; const im = mano(id); if (im) map.addImage(id, im, { pixelRatio: 2 }); }));
map.on('zoomend', () => { drawPins(visible()); drawMarks(); riordinaTutto(); });
map.once('load', () => { const a = document.querySelector('.maplibregl-ctrl-attrib'); a?.classList.remove('maplibregl-compact-show'); a?.removeAttribute('open'); });
map.on('click', ev => { addMenu(false);
  if ($('place').classList.contains('is-on')) return;
  const f = map.getLayer('poi-dots') && map.queryRenderedFeatures([[ev.point.x - 11, ev.point.y - 11], [ev.point.x + 11, ev.point.y + 11]], { layers: ['poi-dots'] })[0];
  if (f) return open(f.properties.id);
  if (selected) close(true); });
function focusOn(e) {
  const r = map.getContainer().getBoundingClientRect();
  const o = { center: e.ll, zoom: Math.max(map.getZoom(), 13.2), offset: wide.matches ? [Math.min(210, r.width / 4), 0] : [0, ((document.querySelector('header').getBoundingClientRect().bottom + (document.querySelector('.sf-sheet')?.getBoundingClientRect().top ?? r.height * 0.5)) / 2 + 14) - r.height / 2] };
  calm.matches ? map.jumpTo(o) : map.easeTo({ ...o, duration: 500 });
}

/* ---------- scheda evento ---------- */
let full = false, fresh = null;
/* ---------- cronologia: una scheda aperta è un passo indietro del telefono; eventi e posti hanno il loro indirizzo (#id) ---------- */
let hOn = false, hBack = 0, hWant = null;   // nostro passo in cima · «indietro» nostri in arrivo · scheda che aspetta il suo passo
let back = null;                            // da dove si è aperta la scheda su telefono: { v, y }
const hBase = () => location.pathname + location.search;
const hUrl = id => id ? '#' + encodeURIComponent(id) : hBase();
/* arrivando da un link la scheda deve trovare il suo foglietto sulla mappa: si va al giorno dell'evento */
const showDay = e => { if (!isFinite(e.e) || visible().some(x => x.id === e.id)) return; const k = dayOff(Math.max(e.s, Date.now()) - 6 * H); when = k > 6 ? 'later' : Math.max(0, k); drawDays(); render(); };
const linkId = () => { const e = selected && byId(selected); return e && hasLink(e) ? e.id : null; };
function hOpen(id) {
  try { if (hBack) { hWant = { id }; return; }
    if (hOn) history.replaceState({ sf: 1 }, '', hUrl(id)); else { history.pushState({ sf: 1 }, '', hUrl(id)); hOn = true; } } catch (err) { /* cronologia non disponibile: l'app va lo stesso */ }
}
function hClose() { hWant = null; if (!hOn) return; hOn = false; try { hBack++; history.back(); } catch (err) { hBack = 0; } }
addEventListener('popstate', () => {
  if (hBack) { hBack--; if (!hBack && hWant) { const w = hWant; hWant = null; hOpen(w.id); } return; }
  const id = decodeURIComponent(location.hash.slice(1)), st = history.state && history.state.sf;
  if (id && byId(id)) { if (!st) try { history.replaceState({ sf: 1 }, '', hUrl(id)); } catch (err) {} hOn = true; if (selected !== id) { if (!st) showDay(byId(id)); open(id); } return; }
  hOn = !!st; if (hOn) return;
  if ($('place').classList.contains('is-on')) placing(false); else if ($('sheetWrap').firstElementChild) close();
});
function sheet(html, same = false) {
  html ? hOpen(linkId()) : hClose();
  const keep = html && same && document.querySelector('.sf-sheet') ? document.querySelector('.sf-sheet').scrollTop : 0; if (!html) full = false;
  $('sheetWrap').innerHTML = html ? `<div class="sf-sheet ${full ? 'is-full' : ''}"><button class="sf-sheet__grip" id="grip" aria-label="Allarga o riduci la scheda"></button>${html}</div>` : ''; $('dock').hidden = !!html;
  const el = document.querySelector('.sf-sheet'); if (!el) return;
  el.scrollTop = keep;
  const set = v => { full = v; el.classList.toggle('is-full', v); };
  let y0 = null;
  $('grip').onclick = () => set(!full);
  el.addEventListener('touchstart', ev => { y0 = el.scrollTop <= 0 || ev.target.id === 'grip' ? ev.touches[0].clientY : null; }, { passive: true });
  el.addEventListener('touchend', ev => { if (y0 === null) return; const dy = ev.changedTouches[0].clientY - y0; y0 = null;
    if (dy < -50 && !full) set(true); else if (dy > 70 && el.scrollTop <= 0) full ? set(false) : close(); }, { passive: true });
}
/* v44 · da dove viene: il sito e la pagina originale, in chiaro, in ogni scheda (Roberto, 28/12: «più chiaro il sito e la
   source da dove si arriva, così posso vedere effettivamente dal sito tutte le informazioni») */
const sitoDi = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (err) { return ''; } };
const fonteRiga = (x, dice) => `<a class="fonte__a" href="${esc(x.u)}" target="_blank" rel="noopener"><span class="fonte__n"><b>${esc(x.n)}</b>${sitoDi(x.u) ? `<em>${esc(sitoDi(x.u))}</em>` : ''}</span><span class="fonte__go">${dice}<i class="ti ti-external-link" aria-hidden="true"></i></span></a>`;
const fonteBox = e => { if (e.user) return '';
  if (e.c === 'poi') { const f = e.srcs || []; if (!f.length && !e.web) return '';
    return `<div class="fonte" id="fonte"><span class="fonte__k"><i class="ti ti-world" aria-hidden="true"></i>Da dove viene</span>${f.map(x => fonteRiga(x, 'Apri')).join('')}${e.web ? fonteRiga({ n: 'Sito ufficiale', u: e.web }, 'Apri') : ''}<em class="ver v${e.v}">${e.v === 2 ? 'confermato da più fonti' : e.v === 1 ? V1(e.srcs) : 'posizione verificata, storia da completare'}</em></div>`; }
  const a = e.src1 || (e.own ? null : SRC), b = e.src2, p = a || b; if (!p) return '';
  return `<div class="fonte" id="fonte"><span class="fonte__k"><i class="ti ti-world" aria-hidden="true"></i>Da dove viene</span>${fonteRiga(p, 'Apri la pagina originale')}${a && b ? fonteRiga(b, 'Confermato anche qui') : ''}</div>`; };
let tt; function toast(t, ms = 2800) { $('toast').textContent = t; $('toast').classList.add('is-on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('is-on'), ms); }
function open(id, move = true) {
  const e = byId(id); if (!e) return;
  closeMark();
  if (!wide.matches && view !== 'map') { back = { v: view, y: $('panel').scrollTop }; setView('map', false); } else if (!selected) back = null;
  const same = selected === id; if (!same) full = false;
  selected = id;
  render();
  const live = isLive(e), on = going.includes(id), ok = still.includes(id), ns = notes(id), fv = isFav(id);
  sheet(`<button class="sf-iconbtn sheet-x" id="x" aria-label="Chiudi"><i class="ti ti-x" aria-hidden="true"></i></button>
    <button class="sheet-fav ${fv ? 'is-on' : ''} ${fv && favNew === id ? 'is-new' : ''}" id="fav" aria-pressed="${fv}" aria-label="${fv ? 'Togli dai preferiti' : 'Metti nei preferiti'}">${heart(fv)}</button>
    <div class="sf-card__row"><span class="sf-cat c-${e.c}">${csym(e.c)}${CATS[e.c].n}</span>${hash(e) ? `<button class="genre hash" id="hb">${esc(hash(e))}</button>` : e.tag ? `<span class="genre">${esc(e.tag)}</span>` : ''}
    ${live ? (left(e) <= 30 ? `<span class="sf-tag">Finisce tra ${left(e)}'</span>` : `<span class="sf-tag"><span class="sf-dot" aria-hidden="true"></span>Live</span>`) : ''}</div>
    ${isPlace(e) ? stamp(e, 'in-sheet') : ''}${e.demo ? ES('is-big') : ''}<h2 class="sf-display-l" style="margin-top:12px">${esc(e.t)}</h2>${e.fur ? `<p class="fur">par furlan: ${esc(e.fur)}</p>` : ''}
    ${on && isFinite(e.e) ? `<span class="stamp-go ${fresh === id ? 'is-new' : ''}" aria-hidden="true">Ci vado!</span>` : ''}<div class="sf-label">${esc(isPlace(e) ? (e.wn || e.p) : span(e))}</div>
    ${isPlace(e) ? '' : `<div class="prices">${price(e, true)}${sagraTag(e)}${kid(e, true)}</div>`}
    ${e.pic?.f ? `<figure class="shot"><span class="sf-card__tape" aria-hidden="true"></span><img src="${esc(e.pic.f)}" alt="${esc(e.pic.cap || e.t)}" loading="lazy" onerror="this.parentNode.hidden=true"><figcaption>${e.pic.cap ? esc(e.pic.cap) + ' · ' : ''}Foto: <a href="${esc(e.pic.pg)}" target="_blank" rel="noopener">${esc(e.pic.c)}</a></figcaption></figure>` : ''}
    ${e.demo ? '<p class="sf-small es-why">Questo pin è inventato: serve solo a mostrare come si attacca un ritrovo.</p>' : ''}
    ${e.ph ? `<figure class="shot"><span class="sf-card__tape" aria-hidden="true"></span><img src="${esc(e.ph)}" alt="Foto di ${esc(e.t)}"><figcaption>Foto di @${esc(e.mine ? me() : e.user)}</figcaption></figure>` : ''}
    <p class="sf-body-l desc">${esc(e.d)}</p>
    ${fonteBox(e)}
    ${e.st ? `<div class="tale ${e.pk === 'memoria' ? 'is-sober' : ''}"><b>${e.pk === 'leggende' ? 'Si racconta che…' : e.pk === 'memoria' ? 'Cosa è successo qui' : 'La storia'}</b><p>${esc(e.st)}</p></div>` : ''}
    ${isPlace(e) && LORE.some(x => (x.pl || []).includes(id)) ? `<div class="rel"><b>Si racconta da queste parti</b>${LORE.filter(x => (x.pl || []).includes(id)).map(x => `<details class="lore"><summary><h3>${esc(x.t)}</h3>${x.w ? `<span class="lore-w"><i class="ti ti-map-pin" aria-hidden="true"></i>${esc(x.w)}</span>` : ''}</summary><p>${esc(x.x)}</p><small>Fonti: ${(x.src || []).map(f => `<a href="${esc(f.u)}" target="_blank" rel="noopener">${esc(f.n)}</a>`).join(' · ')}${x.v === 1 ? ` · <em>${V1(x.src)}</em>` : ''}</small></details>`).join('')}</div>` : ''}
    ${e.nt ? `<p class="sf-small pnote"><i class="ti ti-info-circle" aria-hidden="true"></i>${esc(e.nt)}</p>` : ''}
    ${e.pic && !e.pic.f ? `<p class="sf-small pnote"><i class="ti ti-photo" aria-hidden="true"></i><a href="${esc(e.pic.pg)}" target="_blank" rel="noopener">Guarda la foto su Wikimedia Commons</a> (${esc(e.pic.c)})</p>` : ''}
    ${e.img?.length ? `<div class="shots">${e.img.map(g => `<figure><img src="${esc(g.u)}" alt="${esc(e.t)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.hidden=true"><figcaption>${esc(g.c || '')}</figcaption></figure>`).join('')}</div>` : ''}
    <div class="where"><i class="ti ti-map-pin" aria-hidden="true"></i><div><b>${esc(e.p)}</b><span>${esc(e.a || 'Punto segnato sulla mappa')}</span><small>${km(e.ll)} in linea d’aria da ${esc(homeName())} · ${trip(e)}</small></div></div>
    <div class="go">
      <button class="sf-btn" id="cpA"><i class="ti ti-copy" aria-hidden="true"></i>Copia indirizzo</button>
      <a class="sf-btn sf-btn--ghost" href="${osm(e)}" target="_blank" rel="noopener">Vedi su OpenStreetMap</a></div>
    ${nearBlock(e)}
    ${e.user ? `<div class="src sf-meta">${face(e.mine ? myFace || e.uf : e.uf) || '<i class="ti ti-user-circle" aria-hidden="true" style="font-size:18px"></i>'}@${esc(e.mine ? me() : e.user)}</div>` : e.c === 'poi' && !(e.srcs || []).length && !e.web ? '<div class="src sf-meta"><i class="ti ti-building" aria-hidden="true" style="font-size:18px"></i>Posto consigliato</div>' : ''}
    ${isPlace(e) ? `<div class="pvote" id="pv"><b>Ci sei stato? Dagli un voto</b><div><button data-v="1" class="${pvotes[id] > 0 ? 'is-on' : ''}" aria-pressed="${pvotes[id] > 0}">${ART.voto}Vale la visita</button><button data-v="-1" class="${pvotes[id] < 0 ? 'is-on' : ''}" aria-pressed="${pvotes[id] < 0}">Si può saltare</button></div>
      <small>${cloud && cloud.votePlace ? pvText(id) : pvotes[id] ? 'Voto salvato su questo dispositivo. Nella versione condivisa i voti di tutti si sommano.' : 'Nessuno ha ancora votato questo posto: il tuo sarebbe il primo voto.'}</small></div>` : ''}
    ${e.user && !e.mine ? `<div class="still"><p class="sf-small">È ancora così? ${cloud ? (R.still[id] || 0) : e.g + 2 + ok} ${(cloud ? (R.still[id] || 0) : 3) === 1 ? 'persona conferma' : 'persone confermano'}.${cloud ? '' : ' ' + ES('is-mini', 'numero di esempio')}</p><button class="sf-btn ${ok ? 'sf-btn--primary' : ''}" id="ok"><i class="ti ti-check" aria-hidden="true"></i>${ok ? 'Confermato' : 'C’è ancora'}</button><button class="sf-btn sf-btn--ghost" id="gone">Finito</button></div>` : ''}
    <div class="sf-sheet__actions">${isFinite(e.e) && fakeN(e) ? `<span class="fake-n"><i class="ti ti-walk" aria-hidden="true"></i>${count(e)}</span>${ES('is-mini', 'presenze di esempio')}` : ''}
      <button class="sf-btn" id="share"><i class="ti ti-share" aria-hidden="true"></i>Invita</button><span style="flex:1"></span>
      ${e.mine ? `<button class="sf-btn sf-btn--ghost sf-btn--danger" id="del"><i class="ti ti-trash" aria-hidden="true"></i>Stacca</button>` : `<button class="sf-btn sf-btn--ghost rep-b" id="rep" type="button"><i class="ti ti-flag" aria-hidden="true"></i>Segnala</button>`}</div>
    <div class="wall"><h3 class="sf-headline">Bacheca</h3>
      ${ns.length ? ns.map(n => `<div class="note"><b>${face(n.f)}@${esc(n.u)}</b>${n.demo ? ES('is-mini', 'messaggio di esempio') : ''}<p>${esc(n.t)}</p></div>`).join('') : `<p class="sf-small" style="color:var(--text-secondary);margin:0">Ancora nessun messaggio. Scrivi il primo.</p>`}
      <form class="say" id="say"><input class="sf-input" id="sayT" maxlength="120" placeholder="Scrivi sulla bacheca" aria-label="Scrivi sulla bacheca"><button class="sf-btn sf-btn--primary" aria-label="Attacca il messaggio"><i class="ti ti-send" aria-hidden="true"></i></button></form>
    </div>
    <div class="actbar">${isFinite(e.e) ? `<button class="sf-going ${on ? 'is-on' : ''}" id="go"><i class="ti ti-walk" aria-hidden="true"></i>${on ? 'Ci vai' : 'Ci vado'}${count(e) ? ` <b>${count(e)}</b>${es(e)}` : ''}</button>` : isPlace(e) && e.pk !== 'memoria' ? `<button class="sf-going ${pvotes[id] > 0 ? 'is-on' : ''}" id="pvq" aria-pressed="${pvotes[id] > 0}">${ART.voto}Vale la visita</button>` : ''}<a class="sf-btn sf-btn--primary" href="${gmaps(e)}" target="_blank" rel="noopener"><i class="ti ti-route" aria-hidden="true"></i>Portami lì</a></div>`, same);
  $('x').onclick = close;
  $('fav').onclick = () => { const now = setFav(e); open(id, false); toast(now ? 'Nei preferiti. Li ritrovi tutti nel Profilo.' : 'Tolto dai preferiti.'); };
  document.querySelectorAll('.sf-sheet [data-near]').forEach(b => { b.onclick = () => { const t = byId(b.dataset.near); if (!t) return; showDay(t); open(t.id); }; });
  const votePl = v => { const cur = pvotes[id] || 0, nv = cur === v ? 0 : v;
    if (cloud && cloud.votePlace) { const o = (R.pv[id] ||= { up: 0, dn: 0 }); if (cur > 0) o.up--; if (cur < 0) o.dn--; if (nv > 0) o.up++; if (nv < 0) o.dn++;
      /* se il voto non arriva, torna com'era */
      cloud.votePlace(id, nv).then(sync, err => { if (nv > 0) o.up--; if (nv < 0) o.dn--; if (cur > 0) o.up++; if (cur < 0) o.dn++; cur ? pvotes[id] = cur : delete pvotes[id]; store.set('pvotes', pvotes); if (selected === id && $('pv')) open(id, false); return fail(err); }); }
    nv ? pvotes[id] = nv : delete pvotes[id]; store.set('pvotes', pvotes); open(id, false); toast(nv > 0 ? 'Segnato: vale la visita.' : nv < 0 ? 'Segnato: si può saltare.' : 'Voto tolto.'); };
  if ($('pv')) $('pv').onclick = ev => { const b = ev.target.closest('button'); if (b) votePl(+b.dataset.v); };
  if ($('pvq')) $('pvq').onclick = () => votePl(1);
  if ($('hb')) $('hb').onclick = () => { byHash(hash(e)); close(true); if (!wide.matches) setView('list'); };
  $('cpA').onclick = () => { const t = e.a ? e.p + ', ' + e.a : e.ll[1] + ', ' + e.ll[0];
    (navigator.clipboard?.writeText(t) ?? Promise.reject()).then(() => toast('Indirizzo copiato.'), () => toast('Copia non riuscita: ' + t)); };
  if ($('go')) $('go').onclick = () => { if (needNick()) return; fresh = on ? null : id; setTimeout(() => { fresh = null; }, 600); going = on ? going.filter(x => x !== id) : going.concat(id); store.set('going', going);
    if (cloud) { R.go[id] = Math.max(0, (R.go[id] || 0) + (on ? -1 : 1)); cloud.go(id, !on).then(sync, fail); } open(id, false); };
  if ($('ok')) $('ok').onclick = () => { if (needNick()) return; still = ok ? still.filter(x => x !== id) : still.concat(id); store.set('still', still);
    if (cloud) { R.still[id] = Math.max(0, (R.still[id] || 0) + (ok ? -1 : 1)); cloud.still(id, !ok).then(sync, fail); } open(id, false); };
  if ($('gone')) $('gone').onclick = () => { if (needNick()) return; if (cloud) cloud.still(id, false).then(sync, fail); toast('Grazie della segnalazione!'); };
  if ($('rep')) $('rep').onclick = () => openReport(e);
  if ($('del')) $('del').onclick = () => { if (cloud) { R.pins = R.pins.filter(x => x.id !== id); cloud.delPin(id, e.photo || null).then(sync, fail); } else { mine = mine.filter(x => x.id !== id); store.set('pins', mine); } close(); toast('Pin staccato.'); };
  $('share').onclick = () => {
    const url = shareUrl(e), t = `${e.t}\n${isFinite(e.e) ? span(e) + ', ' : ''}${e.p}${e.a && e.a !== e.p ? ' (' + e.a + ')' : ''}\nCi vediamo lì?`;
    const copy = () => (navigator.clipboard?.writeText(t + '\n' + (url || gmaps(e))) ?? Promise.reject()).then(() => toast(url ? 'Invito copiato, con il link alla scheda: incollalo in chat.' : 'Invito copiato: incollalo in chat.'), () => toast('Copia non riuscita su questo dispositivo.'));
    if (url && navigator.share) navigator.share({ title: e.t, text: t, url }).catch(err => { if (err && err.name !== 'AbortError') copy(); }); else copy();
  };

  $('say').onsubmit = ev => { ev.preventDefault(); const t = $('sayT').value.trim(); if (!t) return;
    if (needNick()) return;
    if (cloud) { (R.notes[id] ||= []).push({ u: me(), t, f: myFace }); cloud.say(id, t).then(sync, fail); } else { (myNotes[id] ||= []).push({ u: me(), t }); store.set('notes', myNotes); }
    open(id, false); };
  line(e);
  if (move) focusOn(e);
}
function close(stay) { const b = back; back = null; selected = null; sheet(''); line(null);
  if (b && stay !== true && !wide.matches) { setView(b.v); $('panel').scrollTop = b.y; } else render(); }

/* ---------- segnala: un motivo, due parole se servono. Parte davvero solo nella versione condivisa ---------- */
function openReport(e) {
  const why = ['Non c’è più o è finito', 'Giorno, ora o posto sbagliati', 'Non è vero', 'Offensivo o fuori luogo']; let pick = -1;
  sheet(`<button class="sf-iconbtn sheet-x" id="x" aria-label="Torna alla scheda"><i class="ti ti-x" aria-hidden="true"></i></button>
  <form class="sf-form" id="rf" novalidate>
    <h2 class="sf-title">Segnala</h2>
    <p class="sf-small mf-lead">«${esc(e.t)}». Cosa non va?</p>
    <div class="durs" id="rw" role="group" aria-label="Motivo">${why.map((w, i) => `<button type="button" data-i="${i}">${w}</button>`).join('')}</div>
    <span class="sf-err" id="rErr" hidden><i class="ti ti-alert-triangle" aria-hidden="true"></i>Scegli un motivo.</span>
    <label class="sf-field"><span>Due parole in più</span><textarea class="sf-input" id="rb" maxlength="300" placeholder="Facoltativo"></textarea></label>
    <button class="sf-btn sf-btn--primary sf-btn--block" type="submit"><i class="ti ti-flag" aria-hidden="true"></i>Manda la segnalazione</button>
    ${cloud && cloud.report ? '' : '<p class="sf-small">In questa anteprima la segnalazione non parte: funziona nella versione condivisa.</p>'}
  </form>`);
  const backTo = () => { if (byId(e.id)) open(e.id, false); else close(); };
  $('x').onclick = backTo;
  $('rw').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; pick = +b.dataset.i; [...$('rw').children].forEach(x => x.classList.toggle('is-on', x === b)); $('rErr').hidden = true; };
  $('rf').onsubmit = ev => { ev.preventDefault(); if (pick < 0) { $('rErr').hidden = false; return; }
    const body = (why[pick] + ($('rb').value.trim() ? ': ' + $('rb').value.trim() : '')).slice(0, 500);
    if (cloud && cloud.report) cloud.report(String(e.id).slice(0, 80), body).then(() => toast('Segnalazione inviata. Grazie!'), err => { console.warn(err); toast('Non riesco a mandarla adesso: riprova tra poco.'); });
    else toast('Anteprima: la segnalazione non è stata inviata.');
    backTo(); };
}

/* ---------- legenda: come si legge la mappa ---------- */
function openLegend() {
  closeMark(); addMenu(false); selected = null; line(null); if (!wide.matches && view !== 'map') setView('map', false); render();
  const cat = k => `<span class="lg-i"><span class="sq c-${k}">${csym(k)}</span><b>${CATS[k].n}</b></span>`;
  const FA = { storia: 'castello', natura: 'monte', tipico: 'tazzina', foto: 'panorama', folklore: 'maschera', memoria: 'lapide' };
  const fam = f => `<span class="lg-i"><span class="stamp sh-${FAM[f].sh}" style="--pc:${FAM[f].col};--s:28px">${ART[FA[f]]}</span><span><b>${FAM[f].n}</b><small>${FAM[f].x}</small></span></span>`;
  sheet(`<button class="sf-iconbtn sheet-x" id="x" aria-label="Chiudi"><i class="ti ti-x" aria-hidden="true"></i></button>
    <div class="legend"><h2 class="sf-title">Come si legge la mappa</h2>
    <p class="sf-body lg-lead">La forma dice che cos’è. Il disegno dice cosa trovi.</p>
    <h3>Succede in questi giorni</h3>
    <p class="sf-small">Un <b>foglietto colorato</b> è un evento vero, con giorno e ora. Il colore è la categoria, il disegno il tipo di serata. Più gente ci va, più il foglietto è grande.</p>
    <div class="lg-g">${['musica', 'cultura', 'feste', 'cibo', 'sport', 'incontri'].map(cat).join('')}</div>
    <div class="lg-g lg-col"><span class="lg-i"><span class="sq c-kids">${ART.palloncino}</span><span><b>Palloncino</b><small>adatto ai più piccoli, secondo la fonte dell’evento. Il cartellino «Per i più piccoli» in alto mostra solo quelli. Dove la fonte la scrive c’è anche l’età: «3-8 anni», «dai 6 anni»</small></span></span></div>
    <div class="lg-g lg-col"><span class="lg-i"><span class="sq c-sagre">${ART.spiedo}</span><span><b>Spiedo</b><small>una sagra. Quando ce n’è almeno una in programma, in alto compare il cartellino «Sagre»</small></span></span></div>
    <div class="lg-g lg-col"><span class="lg-i"><span class="sq c-utenti is-user">${ART.puntina}</span><span><b>Foglietto rosa</b><small>l’ha attaccato una persona, e si stacca da solo quando finisce</small></span></span>
      <span class="lg-i"><span class="dot l2" aria-hidden="true"></span><span><b>Puntino giallo</b><small>una nota lasciata da qualcuno: resta finché la gente la trova utile</small></span></span>
      <span class="lg-i"><span class="lg-heart">${heart(true)}</span><span><b>Cuore rosa</b><small>un tuo preferito: tocca il cuore in una scheda o su una nota. Li ritrovi nel Profilo</small></span></span></div>
    <h3>C’è sempre</h3>
    <p class="sf-small">I <b>timbri</b> sono i posti: non scadono. Dentro ogni scheda trovi la storia, le fonti e il voto.</p>
    <div class="lg-g lg-col">${Object.keys(FA).map(fam).join('')}
      <span class="lg-i"><span class="lg-dot" aria-hidden="true"></span><span><b>Puntino bianco</b><small>un posto visto da lontano: avvicinati e diventa un timbro</small></span></span></div>
    <h3>La cartina sotto</h3>
    <p class="sf-small">È disegnata a mano sopra i dati veri di OpenStreetMap: puntini verdi i boschi, filari le vigne, solchi i campi, sassi la roccia, casette i paesi. Il tratto trema un pelo, i posti sono al punto giusto.</p>
    <h3>Occhio al bollino</h3>
    <p class="sf-small lg-es">${ES()} Quello che porta questo bollino è inventato, serve solo a far vedere come funziona. Eventi e posti sono veri: le fonti sono in ogni scheda.</p></div>`);
  $('x').onclick = close;
}
$('leg').onclick = ev => { ev.stopPropagation(); openLegend(); };
/* v39 · l'elenco degli eventi che stanno in un solo mucchio: prima quelli con un orario, poi quelli che durano più giorni */
function openGroup(items) {
  closeMark(); addMenu(false); selected = null; line(null); if (!wide.matches && view !== 'map') setView('map', false); render();
  const a = items.slice().sort((x, y) => (lungo(x) - lungo(y)) || (lungo(x) ? x.e - y.e : x.s - y.s)), dove = a.every(x => (x.a || x.p || '') === (a[0].a || a[0].p || '')) ? (a[0].a || a[0].p || '') : '';
  sheet(`<button class="sf-iconbtn sheet-x" id="x" aria-label="Chiudi"><i class="ti ti-x" aria-hidden="true"></i></button>
    <div class="mucchio"><h2 class="sf-title">${a.length} eventi qui</h2><p class="sf-small lead">${dove ? 'Stesso posto: ' + esc(dove) + '. ' : 'Stanno nello stesso punto della mappa. '}Tocca quello che ti interessa.</p>${a.map(row).join('')}</div>`);
  $('x').onclick = close;
  document.querySelector('.mucchio').onclick = ev => { const r = ev.target.closest('.row'); if (r) open(r.dataset.id); };
}

/* ---------- colonna / lista ---------- */
function row(e) {
  return `<button class="row c-${e.c} ${e.id === selected ? 'is-sel' : ''}" data-id="${esc(e.id)}">
    ${isPlace(e) ? stamp(e, 'in-row', isFav(e.id) ? heart(true, 'on-sq') : '') : `<span class="sq ${e.user ? 'is-user' : ''} ${e.ph ? 'has-ph' : ''}">${e.user && e.k ? `<span class="pin-k c-${e.k}"></span>` : ''}${e.ph ? `<img src="${esc(e.ph)}" alt="">` : sym(e)}${isFav(e.id) ? heart(true, 'on-sq') : ''}</span>`}
    <span><h3>${esc(e.t)}${isFav(e.id) ? '<span class="sf-sr"> (tra i tuoi preferiti)</span>' : ''}${e.demo ? ES('is-card') : ''}</h3><div class="sf-meta">${isPlace(e) ? (likeT(e) ? '<b class="liked-t">' + esc(likeT(e)) + '</b> · ' : '') + esc([e.wn || (e.st ? (e.pk === 'leggende' ? 'Con una leggenda' : 'Con una storia') : ''), e.tag].filter(Boolean).join(' · ')) : esc(isFinite(e.e) ? span(e) : 'Sempre') + (hash(e) ? ` · <b class="hash">${esc(hash(e))}</b>` : e.tag ? ' · ' + esc(e.tag) : '')}</div><div class="sf-meta addr"><i class="ti ti-map-pin" aria-hidden="true"></i><span>${esc(e.a || e.p)}${e.ll ? ` <em class="km">· ${kmShort(e.ll)}</em>` : ''}</span></div></span>
    <span class="r">${price(e)}${sagraTag(e)}${kid(e)}${isLive(e) ? `<span class="sf-tag"><span class="sf-dot" aria-hidden="true"></span>${left(e) <= 30 ? '-' + left(e) + "'" : 'Live'}</span>` : ''}${isFinite(e.e) && count(e) ? `<span class="n"><i class="ti ti-walk" aria-hidden="true"></i>${count(e)}${es(e)}</span>` : ''}</span></button>`;
}
let toolsX = 0;
const fromRow = sort => `<div class="fromrow"><button class="from" id="fromBtn" aria-label="Parto da ${esc(homeName())}: cambia"><i class="ti ti-current-location" aria-hidden="true"></i><span>da <b>${esc(homeName())}</b></span></button>${sort ? `<button class="nearbtn" id="nearBtn" aria-pressed="${near}" aria-label="Ordina dal più vicino"><i class="ti ti-arrows-sort" aria-hidden="true"></i>più vicini</button>` : ''}${kidsPage() ? (only === 'kids' ? `<button class="nearbtn" id="freeBtn" aria-pressed="${kidsFree}"><i class="ti ti-gift" aria-hidden="true"></i>gratis</button>` : '') : SPEC[only] && !q.trim() ? `<button class="nearbtn" id="allDaysBtn"><i class="ti ti-calendar" aria-hidden="true"></i>tutti i giorni</button>` : ''}</div>`;
const wireFrom = () => { if ($('freeBtn')) $('freeBtn').onclick = () => { kidsFree = !kidsFree; render(); }; document.querySelectorAll('.agebtn').forEach(b => { b.onclick = () => { kidsAge = kidsAge === +b.dataset.a ? null : +b.dataset.a; render(); }; }); if ($('allDaysBtn')) $('allDaysBtn').onclick = () => { kidsAll = true; drawDays(); render(); $('panel').scrollTop = 0; };
  if ($('fromBtn')) $('fromBtn').onclick = openHome; if ($('nearBtn')) $('nearBtn').onclick = () => { near = !near; store.set('near', near); render(); }; };
const setHome = h => { home = h; store.set('home', h); meMk.setLngLat(origin()); meLabel(); close(); toast('Ora le distanze partono da ' + homeName() + '.'); };
function openHome() {
  closeMark(); selected = null; line(null);
  const quick = ['Udine', 'Trieste', 'Pordenone', 'Gorizia'];
  sheet(`<button class="sf-iconbtn sheet-x" id="x" aria-label="Chiudi"><i class="ti ti-x" aria-hidden="true"></i></button>
    <div class="homepick"><h2 class="sf-title">Da dove parti?</h2>
    <p class="sf-small">Serve solo a calcolare le distanze. Resta su questo dispositivo. Ora parti da <b>${esc(homeName())}</b>.</p>
    <label class="sf-field"><span>Il tuo comune</span><input class="sf-input" id="hq" autocomplete="off" placeholder="Es. Codroipo"></label>
    <div class="hlist" id="hl"></div>
    <button class="sf-btn" id="hgeo"><i class="ti ti-current-location" aria-hidden="true"></i>Usa la posizione del telefono</button></div>`);
  const draw = () => { const n = nrm($('hq').value);
    const hits = (n ? TW.filter(t => nrm(t[0]).includes(n)).sort((a, b) => nrm(b[0]).startsWith(n) - nrm(a[0]).startsWith(n)) : TW.filter(t => quick.includes(t[0])).sort((a, b) => quick.indexOf(a[0]) - quick.indexOf(b[0]))).slice(0, 8);
    $('hl').innerHTML = hits.map(t => `<button data-i="${TW.indexOf(t)}"><b>${esc(t[0])}</b><small>${esc(t[1])}</small></button>`).join('') || '<p class="sf-small">Nessun comune con questo nome. Controlla come l’hai scritto.</p>'; };
  draw(); $('hq').oninput = draw; $('x').onclick = close;
  $('hl').onclick = ev => { const b = ev.target.closest('button'); if (!b) return; const t = TW[+b.dataset.i]; setHome({ n: t[0], ll: [t[2], t[3]] }); };
  $('hgeo').onclick = () => { if (!navigator.geolocation) return toast('Qui non posso leggere la posizione: scegli il comune.');
    navigator.geolocation.getCurrentPosition(p => { const ll = [p.coords.longitude, p.coords.latitude]; const t = TW.slice().sort((a, b) => dist([a[2], a[3]], ll) - dist([b[2], b[3]], ll))[0];
      setHome({ n: t && dist([t[2], t[3]], ll) < 25 ? 'vicino a ' + t[0] : 'la tua posizione', ll }); }, () => toast('Non riesco a leggere la posizione qui: scegli il comune.'), { timeout: 8000, maximumAge: 600000 }); };
}
const byDay = (ev, rec) => { const m = new Map(); ev.slice().sort((a, b) => a.s - b.s).forEach(e => { const k = Math.max(0, dayOff(Math.max(e.s, Date.now()) - (e.s > Date.now() ? 6 * H : 0))); if (!m.has(k)) m.set(k, []); m.get(k).push(e); });
  if (rec && m.size) { const hi = Math.max(...m.keys()); for (let k = 7; k <= hi; k++) if (!m.has(k) && recOn(k).length) m.set(k, []); }
  return [...m].sort((a, b) => a[0] - b[0]).map(([k, rows]) => (rows.length ? block(dayLabel(k), rows) : `<div class="group">${dayLabel(k)}</div>`) + (rec ? recBlock(k, true) : '')).join(''); };
const block = (title, rows) => rows.length ? `<div class="group">${title} · ${rows.length}</div>${rows.map(row).join('')}` : '';
let lunghiOn = false, lunghiK = '';
const lunghiBlock = rows => { const tutti = lunghiOn || !!q.trim() || rows.length <= 6;
  return `<div class="group is-lunghi">Aperti più giorni · ${rows.length}</div><p class="sf-small lunghi-lead">Presepi, mostre, mercatini: durano più giorni, vacci quando vuoi. In cima quelli che finiscono prima.</p>${(tutti ? rows : rows.slice(0, 4)).map(row).join('')}${tutti ? '' : `<button class="sf-btn morepoi" id="moreLunghi"><i class="ti ti-chevron-down" aria-hidden="true"></i>Mostra tutti i ${rows.length}</button>`}`; };
/* v40 · «Dagli utenti» senza niente: non è che mancano gli eventi, è che nessuno ha ancora attaccato. Lo si dice e si invita a farlo */
const vuotoUtenti = (d, nxBtn) => { const g = when === 'now' ? 'adesso' : when === 0 ? 'oggi' : when === 1 ? 'domani' : when === 'later' ? 'i prossimi giorni' : GGL[d.getDay()] + ' ' + d.getDate();
  return `<div class="empty sf-body is-invito">${ill('gatto', 'ill-empty')}Nessuno ha ancora attaccato niente per ${g}. Fallo tu per primo: un ritrovo, una partita, una cosa che hai visto.</div><button class="sf-btn sf-btn--primary gonext" id="goAttacca"><i class="ti ti-pin" aria-hidden="true"></i>Attacca qualcosa</button>${nxBtn.replace('sf-btn--primary ', '')}`; };
/* v41 · il riquadro dell'accesso nel Profilo. Da ospite: il pulsante e due righe su cosa arriva da Google.
   Da dentro: chi sei (nome ed email li vede solo la persona), la foto profilo, e come uscire */
const accBlock = () => { if (!conGoogle()) return ''; const w = cloud.who();
  if (!w || w.anon) return `<div class="acc is-lock" id="acc"><div class="acc__chi"><button type="button" class="face is-big is-lock" id="accFace" aria-label="Foto profilo: si sblocca entrando con Google"><i class="ti ti-camera" aria-hidden="true"></i><i class="ti ti-lock" aria-hidden="true"></i></button><p class="acc__t"><b>Foto profilo e foto sui pin</b><span>Si sbloccano entrando con Google: serve solo per quello. Pin e soprannome restano i tuoi.</span></p></div><button class="sf-btn sf-btn--primary" id="accIn" type="button"><i class="ti ti-login-2" aria-hidden="true"></i>Entra con Google</button><p class="sf-small acc__n">Da Google ci arrivano solo nome, email e immagine dell’account. Li vedi solo tu: agli altri resta il soprannome, e la foto profilo la scegli tu.</p></div>`;
  const chi = [w.name, w.email].filter(Boolean).map(esc).join(' · ');
  return `<div class="acc is-in" id="acc"><div class="acc__chi">${face(myFace, 'is-big') || '<span class="face is-big is-none" aria-hidden="true"><i class="ti ti-user"></i></span>'}<p class="acc__t"><b>Sei dentro con Google</b>${chi ? `<span>${chi}</span>` : ''}<small>Nome ed email li vedi solo tu.</small></p></div>
      <div class="acc__foto"><label class="sf-btn ph-b"><i class="ti ti-camera" aria-hidden="true"></i>${myFace ? 'Cambia foto profilo' : 'Metti una foto profilo'}<input type="file" accept="image/*" id="avIn"></label>${myFace ? '<button class="sf-btn sf-btn--ghost" id="avX" type="button">Togli</button>' : ''}</div>
      <p class="sf-small acc__n">La foto profilo si vede piccola accanto al tuo soprannome, a tutti.</p><button class="sf-btn sf-btn--ghost acc__out" id="accOut" type="button">Esci</button></div>`; };
const avErr = err => { console.warn(err); if ($('acc')) $('acc').classList.remove('is-busy'); toast(err && err.code === 'no-profile' ? 'Prima scegli un soprannome, qui sopra.' : err && err.code === 'anon' ? 'Per la foto profilo entra con Google.' : 'Non sono riuscito a salvare la foto: riprova tra poco.', 4000); };
const avFatto = (p, t) => { myFace = p || null; store.set('face', myFace); toast(t); sync(); if (view === 'me') drawPanel(); };
const accWire = () => {
  if ($('accIn')) $('accIn').onclick = () => entra({ vista: 'me' }); if ($('accFace')) $('accFace').onclick = () => entra({ vista: 'me' });
  if ($('accOut')) $('accOut').onclick = () => { const b = $('accOut'); if (!b.dataset.ok) { b.dataset.ok = '1'; b.textContent = 'Sicuro? Tocca ancora per uscire'; setTimeout(() => { if (b.isConnected) { delete b.dataset.ok; b.textContent = 'Esci'; } }, 4000); return; }
    cloud.logout().then(ok => { if (ok === false) return toast('Qui non sei entrato con Google.'); myFace = null; store.set('face', null); toast('Sei uscito. I tuoi pin restano sulla mappa: li ritrovi rientrando con Google.', 5000); sync(); render(); }, fail); };
  /* la foto profilo: ritagliata quadrata al centro e ridotta a 256 px sul dispositivo, poi caricata */
  if ($('avIn')) $('avIn').onchange = () => { const f = $('avIn').files && $('avIn').files[0]; if (!f) return; if (!/^image\//.test(f.type)) return toast('Scegli una foto.');
    const u = URL.createObjectURL(f), im = new Image();
    im.onload = () => { let d = null; try { const k = Math.min(im.naturalWidth, im.naturalHeight), cv = document.createElement('canvas'); cv.width = cv.height = 256;
        cv.getContext('2d').drawImage(im, (im.naturalWidth - k) / 2, (im.naturalHeight - k) / 2, k, k, 0, 0, 256, 256); d = cv.toDataURL('image/jpeg', 0.82); } catch (err) { d = null; }
      URL.revokeObjectURL(u); if (!d) return toast('Non riesco a leggere questa foto.');
      if ($('acc')) $('acc').classList.add('is-busy'); cloud.setAvatar(d).then(p => avFatto(p, 'Foto profilo messa.'), avErr); };
    im.onerror = () => { URL.revokeObjectURL(u); toast('Non riesco a leggere questa foto.'); };
    im.src = u; };
  if ($('avX')) $('avX').onclick = () => { if ($('acc')) $('acc').classList.add('is-busy'); cloud.setAvatar(null).then(() => avFatto(null, 'Foto profilo tolta.'), avErr); };
};
/* v41 · mettere sfuei sul telefono: l'oggetto SFInstall lo dà il sito (installa.js). Qui solo le parole e il pulsante */
const inst = window.SFInstall || null;
const instStato = () => { try { if (!inst || inst.done()) return ''; return inst.can() ? 'ready' : inst.ios ? 'ios' : (inst.state ? inst.state() : ''); } catch (err) { return ''; } };
const instCome = (st, id) => st === 'ready' ? `<button class="sf-btn sf-btn--primary" id="${id}" type="button"><i class="ti ti-download" aria-hidden="true"></i>${wide.matches ? 'Installala adesso' : 'Mettila sul telefono'}</button>`
    : st === 'ios' ? '<ol class="inst__passi"><li>Tocca <b>Condividi</b>: il quadrato con la freccia in su. Se non lo vedi, sta dietro i tre puntini.</li><li>Scegli <b>Aggiungi alla schermata Home</b>.</li></ol>'
    : st === 'inapp' ? '<span class="inst__nota">Da qui dentro non si può. Apri sfuei nel browser (nel menu c’è «Apri nel browser») e riprova da lì.</span>'
    : st === 'manual' ? `<span class="inst__nota">${wide.matches ? 'Apri il menu del browser e scegli <b>Installa</b>. In Safari è <b>Aggiungi al Dock</b>, nel menu File.' : 'Apri il menu del browser e scegli <b>Installa app</b> oppure <b>Aggiungi a schermata Home</b>.'}</span>` : '';
const instBlock = () => { const come = instCome(instStato(), 'instB');
  return come ? `<div class="gira inst" id="inst"><p><b>${wide.matches ? 'Scarica sfuei' : 'Metti sfuei sul telefono'}</b><span>${wide.matches ? 'Un’icona tra le tue app, e si apre in una finestra tutta sua.' : 'Un’icona tra le tue app, e si apre a tutto schermo.'}</span></p>${come}</div>` : ''; };
const instChiedi = () => { try { inst.ask().then(ok => { if (ok) toast('Fatto! La trovi tra le tue app.', 4000); if (view === 'me') drawPanel(); if (window.__spinta) window.__spinta.posa(); }, err => console.warn(err)); } catch (err) { console.warn(err); } };
const instWire = () => { if ($('instB')) $('instB').onclick = instChiedi; };
if (inst) addEventListener('sf-install', () => { if (view === 'me' && !document.activeElement?.matches?.('input,textarea')) drawPanel(); });
function drawPanel() {
  const p = $('panel'), v = view === 'map' ? 'list' : view;
  p.classList.toggle('is-on', view !== 'map');
  $('app').classList.toggle('on-board', view !== 'map'); $('app').dataset.view = view;
  if (v === 'list') {
    const list = visible(), timed = list.filter(e => isFinite(e.e)), F = q.trim() ? find(q.trim().toLowerCase()) : null, evAll = timed.filter(e => !e.demo), ev = F ? evAll.filter(e => !F.around.has(e.id)) : evAll, aro = F ? evAll.filter(e => F.around.has(e.id)).sort((x, y) => x.s - y.s) : [], fake = timed.filter(e => e.demo), d = new Date(); if (typeof when === 'number') d.setDate(d.getDate() + when);
    const nx = ev.length ? null : nextDay();
    /* v39 · con gli eventi automatici un giorno ne ha più di cento, e quattro su cinque sono presepi, mostre e mercatini aperti per settimane:
       stanno in un gruppo a parte in fondo, chiuso, così in cima resta quello che succede a un'ora precisa. Sotto gli otto non vale la pena */
    const piuGiorni = (typeof when === 'number' || when === 'now') && !near && !kidsPage() ? ev.filter(lungo).sort((a, b) => a.e - b.e || a.s - b.s) : [], aParte = piuGiorni.length > 8;
    { const kL = when + '|' + only; if (kL !== lunghiK) { lunghiK = kL; lunghiOn = false; } }
    const nxBtn = nx ? `<button class="sf-btn sf-btn--primary gonext" id="goNext" data-o="${nx.o}"><i class="ti ti-arrow-right" aria-hidden="true"></i>${nx.o === 'later' ? 'Guarda più avanti' : 'Vai a ' + nx.n}</button>` : '';
    const nEv = ev.length, nSt = ev.filter(star).length, kd = only === 'kids' ? ' per i più piccoli' : only === 'sagre' ? ' tra le sagre' : '';
    const tags = Object.entries(ev.reduce((o, e) => { const h = hash(e); if (h) o[h] = (o[h] || 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const showFrom = only !== 'note' && (list.length > 0 || !!SPEC[only]), showTags = tags.length > 1 || (tags.length > 0 && q.trim()[0] === '#');
    const KP = kidsPage(), nFree = ev.filter(e => e.price && e.price[0] === 'f').length;
    const title = only === 'note' ? 'Note' : KP ? SPEC[only].n : only === 'poi' && !q.trim() ? 'Posti e leggende' : q.trim() ? (q.trim()[0] === '#' ? esc(q.trim()) : 'Risultati') : when === 'later' ? 'Più avanti' : when === 'now' ? 'Adesso' : when === 0 ? 'Oggi' : GG[d.getDay()] + ' ' + d.getDate();
    p.innerHTML = `<div class="phead"><h2 class="sf-title">${title}</h2><p class="sf-small lead">${only === 'note' ? 'Lasciate dalle persone. Restano sulla mappa finché sono utili.' : KP && only === 'sagre' ? (nEv ? (nEv === 1 ? '1 sagra' : nEv + ' sagre') + ' in programma, da oggi al ' + (y => y.getDate() + ' ' + MESI[y.getMonth()])(new Date(Math.max(...ev.map(e => e.s)))) + '.' : 'Per ora non c’è nessuna sagra in programma.') : KP ? (nEv ? (nEv === 1 ? '1 cosa' : nEv + ' cose') + (kidsFree ? ' gratis' : '') + ' da fare con i bambini' + (kidsAge != null ? ' ' + AGES[kidsAge][3] : '') + ', da oggi al ' + (y => y.getDate() + ' ' + MESI[y.getMonth()])(new Date(Math.max(...ev.map(e => e.s)))) + '.' + (!kidsFree && nFree ? (nFree === 1 ? ' Una è gratis.' : ' ' + nFree + ' sono gratis.') : '') + ageNote() : 'Per ora non c’è niente' + (kidsFree ? ' di gratuito' : '') + ' in programma per i più piccoli' + (kidsAge != null ? ' ' + AGES[kidsAge][3] : '') + '.' + ageNote()) : only === 'poi' && !q.trim() ? list.filter(isPlace).length + ' luoghi tra piazze, castelli, riti e leggende, ognuno con le sue fonti.' : q.trim() ? (F.fix ? `Con «${esc(q.trim())}» non trovo niente: ti mostro «${esc(F.fix)}». ` : '') + (!list.length ? 'Ricerca in tutte le date, anche oltre questi sette giorni.' : (F.wl ? WLAB[F.wl] + ': ' : '') + (list.length === 1 ? '1 risultato' : list.length + ' risultati') + (F.wl ? '.' : ' in tutte le date.')) : only === 'utenti' && !nEv && !fake.length ? 'Qui sta quello che attaccano le persone: ritrovi, partite, cose viste in giro.' + (nx ? (nx.o === 'later' ? ' Qualcosa c’è più avanti.' : ' Il primo è ' + nx.n + '.') : '') : !nEv ? (when === 'now' ? 'In questo momento non c’è niente in corso' : when === 'later' ? 'Più avanti non c’è ancora niente' + kd + ' in programma' : 'Per questo giorno non c’è ancora niente' + kd + ' in programma') + (nx ? (nx.o === 'later' ? '. Qualcosa c’è più avanti.' : '. Il primo è ' + nx.n + '.') : '.') : when === 'later' ? (nEv === 1 ? '1 evento' : nEv + ' eventi') + kd + ' ' + (a => { const x = new Date(Math.min(...ev.map(e => e.s))), y = new Date(Math.max(...ev.map(e => e.s))); return 'dal ' + x.getDate() + ' ' + MESI[x.getMonth()] + ' al ' + y.getDate() + ' ' + MESI[y.getMonth()] + ', giorno per giorno.'; })() : nEv === 1 ? '1 evento' + kd + ' in Friuli' + (nSt ? ', di musica e cultura.' : '.') : nEv + ' eventi' + kd + ' in Friuli' + (nSt === nEv ? ', tutti di musica e cultura.' : nSt ? ', di cui ' + nSt + ' di musica e cultura.' : '.')}</p></div>${koBox()}${KP && only === 'kids' ? agesRow() : ''}${showFrom || showTags ? `<div class="tools" id="tools">${showFrom ? fromRow(true) : ''}${showTags ? `<div class="tagsrow" id="tagsrow">${tags.map(([h, n]) => `<button data-h="${esc(h)}" class="${q.trim().toLowerCase() === h ? 'is-on' : ''}">${esc(h)}<small>${n}</small></button>`).join('')}</div>` : ''}</div>` : ''}${list.length ? nxBtn : ''}
      ${only === 'note' ? marksBlock() : ''}
      ${near ? block('Dal più vicino', ev.slice().sort(byDist)) : KP ? byDay(ev, false) : when === 'later' && !q.trim() ? byDay(ev, !only) : block('In corso', ev.filter(isLive)) + block('Musica e cultura', ev.filter(e => !isLive(e) && star(e) && !(aParte && lungo(e)))) + block('Altro in programma', ev.filter(e => !isLive(e) && !star(e) && !(aParte && lungo(e)))) + (aParte ? lunghiBlock(piuGiorni) : '')}${typeof when === 'number' && !only && !q.trim() ? recBlock(when) : ''}${block('Nei dintorni, entro 12 km', aro)}${block('Dalle persone, per ora esempi', fake)}${only === 'poi' || q.trim() ? (near ? block('Posti, dal più vicino', list.filter(e => !isFinite(e.e)).sort(byDist)) : Object.entries(PC).map(([k, c]) => block(c.n, list.filter(e => isPlace(e) && e.pk === k))).join('') + block('Posti segnalati', list.filter(e => !isFinite(e.e) && !e.pk)))
        : block(near ? 'Posti qui vicino' : 'Posti da vedere', near ? list.filter(e => !isFinite(e.e)).sort(byDist).slice(0, 5) : list.filter(e => !isFinite(e.e) && (!e.pk || e.r === 1)).slice(0, 5)) + (PLACES.length && !only ? `<button class="sf-btn morepoi" id="morePoi"><i class="ti ti-map-search" aria-hidden="true"></i>Tutti i ${PLACES.length} posti e le leggende</button>` : '')}
      ${only === 'poi' && !q.trim() && LORE.length ? `<div class="group is-lore">Si racconta in Friuli · ${LORE.length}</div><p class="sf-small lore-lead">Creature, fiabe, riti e storie che non stanno in un punto solo. Tocca un titolo per leggerla.</p>${loreBlock(LORE)}` : ''}
      ${only !== 'note' && loreHit(q).length ? `<div class="group is-lore">Si racconta in Friuli · ${loreHit(q).length}</div>${loreHit(q).map(loreCard).join('')}` : ''}
      ${list.length || only === 'note' || loreHit(q).length ? '' : only === 'utenti' && !q.trim() ? vuotoUtenti(d, nxBtn) : nx && !q.trim() ? ill('gatto', 'ill-empty') + nxBtn : `<div class="empty sf-body">${ill('gatto', 'ill-empty')}${q.trim() ? `Niente che si chiami «${esc(q.trim())}». Controlla come l’hai scritto oppure cerca un paese. Puoi anche scrivere «stasera», «domani» o «gratis».` : ((ev.length ? '' : 'Per questo momento non ho eventi veri caricati. ') + 'Prova un altro giorno o un’altra categoria.')}</div>`}`;
    wireFrom();
    if ($('tools')) { $('tools').scrollLeft = toolsX; $('tools').onscroll = () => { toolsX = $('tools').scrollLeft; }; $('tools').addEventListener('wheel', ev => { if (Math.abs(ev.deltaY) > Math.abs(ev.deltaX) && $('tools').scrollWidth > $('tools').clientWidth) { $('tools').scrollLeft += ev.deltaY; ev.preventDefault(); } }, { passive: false }); }
    if ($('goAttacca')) $('goAttacca').onclick = () => startPlace('pin');
    if ($('goNext')) $('goNext').onclick = () => { when = $('goNext').dataset.o === 'later' ? 'later' : +$('goNext').dataset.o; drawDays(); render(); $('panel').scrollTop = 0; };
    if ($('tagsrow')) $('tagsrow').onclick = ev => { const b = ev.target.closest('button'); if (b) { byHash(b.dataset.h); render(); } };
    if ($('morePoi')) $('morePoi').onclick = () => { setOnly('poi'); $('panel').scrollTop = 0; };
    if ($('moreLunghi')) $('moreLunghi').onclick = () => { const y = $('panel').scrollTop; lunghiOn = true; drawPanel(); $('panel').scrollTop = y; };
    p.querySelectorAll('[data-mark]').forEach(b => { b.onclick = () => { if (!wide.matches) setView('map'); openMark(b.dataset.mark); }; });
  } else if (v === 'saved') {
    const list = all().filter(e => going.includes(e.id)).sort((a, b) => a.s - b.s);
    p.innerHTML = `<h2 class="sf-title">Ci vado</h2><p class="sf-small lead">Gli eventi dove hai detto che vai.</p>
      ${list.length ? list.map(row).join('') : `<div class="empty sf-body">Ancora niente. Apri un evento e premi «Ci vado».</div>`}`;
  } else {
    const pins = (cloud ? R.pins.filter(e => e.mine) : mine).filter(e => e.e > Date.now()), wrote = Object.values(myNotes).reduce((n, a) => n + a.length, 0), F = favList();
    const fsub = (t, a, f) => a.length ? (F.kinds > 1 ? `<div class="group is-sub">${t} · ${a.length}</div>` : '') + a.map(f).join('') : '';
    p.innerHTML = `<h2 class="sf-title">Profilo</h2><p class="sf-small lead">Il nome con cui firmi pin e messaggi, e il posto da cui parti.</p>
      <form class="nick" id="nickF"><label class="sf-field"><span>Soprannome</span><input class="sf-input" id="nick" maxlength="20" placeholder="Es. marta.ud" value="${esc(nick)}"></label><button class="sf-btn sf-btn--primary">Salva</button></form>
      ${accBlock()}
      <div class="conti" id="conti">${[['fav', 'heart', F.n, 'preferiti'], ['pin', 'pinned', pins.length, 'pin'], ['go', 'walk', going.length, 'ci vado'], ['msg', 'message-circle', wrote, 'messaggi']].map(([k, ic, n, t]) => `<button type="button" data-k="${k}"${k === 'msg' ? ' tabindex="-1"' : ''}><i class="ti ti-${ic}" aria-hidden="true"></i><b>${n}</b><span>${t}</span></button>`).join('')}</div>
      <div class="gira"><p><b>Fai girare sfuei</b><span>È la nostra mappa: più siamo, più si riempie.</span></p><div class="gira__o" id="giraO">${giraOpz()}</div></div>
      ${instBlock()}
      <div class="group is-favs" id="gFav">${heart(true)}Preferiti · ${F.n}</div>
      ${F.n ? fsub('Eventi', F.ev, row) + fsub('Posti', F.pl, row) + fsub('Note', F.nt, mrow) + '<p class="sf-small fav-foot">Tocca una voce e ti porto lì sulla mappa. Gli eventi escono da soli quando finiscono.</p>'
        : `<div class="empty sf-body fav-empty">${heart(false)}Ancora nessun preferito. Apri un evento, un posto o una nota e tocca il cuore.</div>`}
      <div class="group" id="gPin">I tuoi pin · ${pins.length}</div>
      ${pins.length ? pins.map(row).join('') : `<div class="empty sf-body" style="margin-top:12px">Non hai ancora attaccato niente. Premi «Attacca» sulla mappa.</div>`}
      <p class="sf-small" style="color:var(--text-muted);margin-top:24px">${cloud ? 'Pin, messaggi, voti e soprannome li vede chi usa la mappa. Il posto da cui parti resta solo su questo dispositivo.' : 'In questo prototipo pin, messaggi e profilo restano solo su questo dispositivo.'}</p>`;
    accWire(); instWire();
    $('conti').onclick = ev => { const b = ev.target.closest('button'), k = b && b.dataset.k; if (k === 'go') setView('saved'); else if (k === 'fav' || k === 'pin') $(k === 'fav' ? 'gFav' : 'gPin').scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' }); };   /* v43 · i numeri portano alle loro liste */
    $('nickF').onsubmit = ev => { ev.preventDefault(); nick = $('nick').value.trim().replace(/^@/, '').slice(0, 24); store.set('nick', nick); toast(nick ? 'Mandi @' + nick + '!' : 'Soprannome tolto.'); if (cloud && nick) cloud.nick(nick).then(sync, fail); };
    p.querySelectorAll('[data-mark]').forEach(b => { b.onclick = () => { if (q.trim()) { q = ''; $('q').value = ''; } if (only && only !== 'note') setOnly(null); if (!wide.matches) setView('map'); openMark(b.dataset.mark); }; });
  }
}
$('panel').onclick = ev => { const b = ev.target.closest('[data-poi]'); if (b) { if (!wide.matches) setView('map'); return open(b.dataset.poi); } const r = ev.target.closest('.row'); if (r) { const t = byId(r.dataset.id); if (t && (view === 'me' || view === 'saved')) reveal(t); open(r.dataset.id); } };

function drawRail() {
  const fin = visible().filter(e => isFinite(e.e)), list = fin.filter(e => !e.demo).concat(fin.filter(e => e.demo)).slice(0, 12);
  $('dock').classList.toggle('no-rail', !list.length);
  $('rail').innerHTML = list.map(e => `<button class="mini ${e.user ? 'is-user' : ''}" data-id="${esc(e.id)}"><span class="sf-card__tape" aria-hidden="true" ${e.user ? 'style="background:var(--cat-utenti)"' : ''}></span>
    <span class="sf-card__row"><span class="sf-cat c-${e.c}">${csym(e.c)}${CATS[e.c].n}</span>${isLive(e) ? `<span class="sf-tag"><span class="sf-dot" aria-hidden="true"></span>${left(e) <= 30 ? '-' + left(e) + "'" : 'Live'}</span>` : ''}</span>
    ${e.demo ? ES('is-card') : ''}${e.ph ? `<img class="mini-ph" src="${esc(e.ph)}" alt="">` : ''}<h3>${esc(e.t)}</h3><span class="sf-meta">${esc(dayName(e.s) + (e.f === 't' ? '' : ' ' + hm(e.s)))}${hash(e) ? ` · <b class="hash">${esc(hash(e))}</b>` : e.tag ? ' · ' + esc(e.tag) : ''}</span><span class="sf-meta addr">${esc(e.a || e.p)}</span>${price(e)}</button>`).join('');
}
$('rail').onclick = ev => { const b = ev.target.closest('.mini'); if (b) open(b.dataset.id); };

function setView(v, redraw = true) {
  view = v;
  if (redraw) { back = null; selected = null; sheet(''); line(null); render(); } else drawTabs();
  hdReset();
}
function drawTabs() {
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('is-active', b.dataset.v === view || (wide.matches && view === 'map' && b.dataset.v === 'list')));
}
document.querySelector('.tabs').onclick = ev => { const b = ev.target.closest('button'); if (b) setView(b.dataset.v); };
wide.addEventListener('change', () => { render(); map.resize(); });

/* ---------- note sulla mappa: puntini piccoli, restano finché sono utili ---------- */
const allMarks = () => cloud ? R.marks : MARKS.concat(myMarks);
const myVote = m => cloud ? (m.my || 0) : (mvotes[m.id] || 0);
const ups = m => (m.up || 0) + (!cloud && myVote(m) > 0 ? 1 : 0);
const dns = m => (m.dn || 0) + (!cloud && myVote(m) < 0 ? 1 : 0);
const mscore = m => ups(m) - dns(m);
const mlevel = m => { const s = mscore(m); return s < 0 ? 0 : s < 3 ? 1 : s < 10 ? 2 : 3; };
const GONE = -3;   // sotto questo punteggio la nota si stacca
const ago = t => { const d = Math.floor((Date.now() - t) / (24 * H)); return d <= 0 ? 'oggi' : d === 1 ? 'ieri' : d < 30 ? d + ' giorni fa' : Math.floor(d / 30) === 1 ? 'un mese fa' : Math.floor(d / 30) + ' mesi fa'; };
let markEls = [], pop = null, popId = null;
function drawMarks() {
  markEls.forEach(m => m.remove()); markEls = [];
  if (!cats.has('note')) { closeMark(); return; }
  const z = map.getZoom(), needle = q.trim().toLowerCase();
  allMarks().filter(m => mscore(m) > GONE && (m.id === popId || isFav(m.id, 1) || ((z >= 8.6 || mlevel(m) >= 2) && (z >= 7.4 || mlevel(m) >= 3))) && (!needle || (F => F.toks.every(k => nrm(m.t + ' ' + m.u).includes(k)))(find(needle))))
    .sort((a, b) => mscore(a) - mscore(b)).forEach(m => {
      const el = document.createElement('button');
      const fv = isFav(m.id, 1);
      el.className = 'dot l' + mlevel(m) + (m.id === popId ? ' is-on' : '') + (m.demo ? ' is-demo' : '') + (fv ? ' is-fav' : '') + (fv && favNew === 'n:' + m.id ? ' is-new' : ''); el.setAttribute('aria-label', (fv ? 'Tra i tuoi preferiti. ' : '') + (m.demo ? 'Nota di esempio: ' : 'Nota: ') + m.t);
      if (fv) el.innerHTML = heart(true);
      el.onclick = ev => { ev.stopPropagation(); openMark(m.id); };
      markEls.push(new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat(m.ll).addTo(map));
    });
}
/* i preferiti che esistono ancora, per tipo. Quelli di un evento finito si tolgono qui */
function favList() {
  const now = Date.now(), keep = favs.filter(f => !(f.e && f.e < now)); if (keep.length !== favs.length) { favs = keep; store.set('favs', favs); }
  const ev = [], pl = [], nt = [];
  favs.forEach(f => { if (f.n) { const m = allMarks().find(x => x.id === f.id && mscore(x) > GONE); if (m) nt.push(m); } else { const e = byId(f.id); if (e) (isFinite(e.e) ? ev : pl).push(e); } });
  ev.sort((a, b) => a.s - b.s);
  return { ev, pl, nt, n: ev.length + pl.length + nt.length, kinds: !!ev.length + !!pl.length + !!nt.length };
}
/* far comparire sulla mappa quello che si apre da Profilo o da «Ci vado»: via la ricerca e il filtro che lo nascondono, e si va al suo giorno */
const reveal = e => { if (q.trim()) { q = ''; $('q').value = ''; } if (only && !(SPEC[only] ? SPEC[only].is(e) : cats.has(e.c))) setOnly(null); showDay(e); };
const mrow = m => `<button class="mrow l${mlevel(m)}" data-mark="${esc(m.id)}"><span class="dot l${mlevel(m)}" aria-hidden="true"></span><span class="mrow-t">${esc(m.t)}${isFav(m.id, 1) ? heart(true, 'in-t') : ''}${m.demo ? ' ' + ES('is-mini') : ''}</span><span class="mrow-n"><i class="ti ti-thumb-up" aria-hidden="true"></i>${ups(m)}</span></button>`;
function marksBlock() {
  const list = allMarks().filter(m => mscore(m) > GONE).sort((a, b) => mscore(b) - mscore(a));
  return `<div class="group">Note sulla mappa · ${list.length}</div>` + (list.length ? list.map(mrow).join('')
    : '<div class="empty sf-body">Ancora nessuna nota. Premi «Attacca» sulla mappa e scegli Nota.</div>');
}
function closeMark() { popId = null; if (pop) { const p = pop; pop = null; p.remove(); } }
function markHtml(m) {
  const v = myVote(m), own = cloud ? m.mine : myMarks.some(x => x.id === m.id), fv = isFav(m.id, 1);
  return `<div class="pn l${mlevel(m)} ${m.demo ? 'is-demo' : ''}"><span class="pn-pin" aria-hidden="true"></span><button data-fav="1" class="pn-fav ${fv ? 'is-on' : ''} ${fv && favNew === 'n:' + m.id ? 'is-new' : ''}" aria-pressed="${fv}" aria-label="${fv ? 'Togli dai preferiti' : 'Metti nei preferiti'}">${heart(fv)}</button>${m.demo ? ES('is-card') : ''}<p class="pn-t">${esc(m.t)}</p>
    <div class="pn-by">${face(own ? myFace || m.uf : m.uf)}@${esc(own ? me() : m.u)} · ${ago(m.at)}${m.demo ? ' · nota inventata' : ''}</div>
    <div class="pn-v">${own ? '' : `<button data-v="1" class="${v > 0 ? 'is-on' : ''}" aria-pressed="${v > 0}"><i class="ti ti-thumb-up" aria-hidden="true"></i>Utile <b>${ups(m)}</b></button>
      <button data-v="-1" class="${v < 0 ? 'is-on' : ''}" aria-pressed="${v < 0}"><i class="ti ti-thumb-down" aria-hidden="true"></i>Inutile <b>${dns(m)}</b></button>`}
      ${own ? `<span class="pn-s"><i class="ti ti-thumb-up" aria-hidden="true"></i>${ups(m)} · <i class="ti ti-thumb-down" aria-hidden="true"></i>${dns(m)}</span><button data-del="1"><i class="ti ti-trash" aria-hidden="true"></i>Stacca</button>` : ''}
      <a href="${gmaps(m)}" target="_blank" rel="noopener" aria-label="Portami lì"><i class="ti ti-route" aria-hidden="true"></i></a></div></div>`;
}
function openMark(id) {
  const m = allMarks().find(x => x.id === id); if (!m) return;
  if (selected) { selected = null; sheet(''); line(null); render(); }
  closeMark(); addMenu(false); popId = id;
  const box = document.createElement('div');
  const paint = () => { const cur = allMarks().find(x => x.id === id); if (!cur || mscore(cur) <= GONE) { closeMark(); drawMarks(); toast('Nota staccata: troppi “inutile”.'); return; } box.innerHTML = markHtml(cur); };
  box.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; const cur = allMarks().find(x => x.id === id); if (!cur) return;
    if (b.dataset.del) { if (cloud) { R.marks = R.marks.filter(x => x.id !== id); cloud.delMark(id).then(sync, fail); } else { myMarks = myMarks.filter(x => x.id !== id); store.set('marks', myMarks); } closeMark(); drawMarks(); toast('Nota staccata.'); return; }
    if (b.dataset.fav) { const now = setFav(cur, 1); paint(); drawMarks(); toast(now ? 'Nei preferiti. Li ritrovi tutti nel Profilo.' : 'Tolto dai preferiti.'); return; }
    if (needNick()) return;
    const want = +b.dataset.v, v = myVote(cur) === want ? 0 : want;
    if (cloud) { const old = cur.my || 0; if (old > 0) cur.up--; if (old < 0) cur.dn--; if (v > 0) cur.up++; if (v < 0) cur.dn++; cur.my = v; cloud.voteMark(id, v).then(sync, fail); }
    else { v ? mvotes[id] = v : delete mvotes[id]; store.set('mvotes', mvotes); }
    paint(); drawMarks(); };
  paint(); if (!popId) return;
  pop = new maplibregl.Popup({ closeButton: false, maxWidth: '270px', offset: 12, className: 'note-pop', focusAfterOpen: false }).setLngLat(m.ll).setDOMContent(box).addTo(map);
  const mineP = pop; pop.on('close', () => { if (pop === mineP) { pop = null; popId = null; drawMarks(); } });
  drawMarks();
  const head = wide.matches ? 0 : document.querySelector('header').getBoundingClientRect().bottom, pt = map.project(m.ll), r = map.getContainer().getBoundingClientRect();
  if (pt.y < head + 190 || pt.y > r.height - 240 || pt.x < 140 || pt.x > r.width - 140) map.easeTo({ center: m.ll, offset: [0, wide.matches ? 60 : 70], duration: calm.matches ? 0 : 350 });
}
function markForm() {
  sheet(`<button class="sf-iconbtn sheet-x" id="x" aria-label="Chiudi"><i class="ti ti-x" aria-hidden="true"></i></button>
  <form class="sf-form" id="mf" novalidate>
    <h2 class="sf-title">Lascia una nota</h2>
    <p class="sf-small mf-lead">Hai visto qualcosa di curioso? Un murale, uno scorcio, una dritta. Resta sulla mappa come un puntino finché la gente la trova utile.</p>
    <label class="mf-postit"><span class="sf-sr">Cosa hai visto</span><textarea id="mt" maxlength="140" rows="3" placeholder="Scrivi qui cosa hai visto…"></textarea><small id="mc">0 / 140</small></label>
    <span class="sf-err" id="mtErr" hidden><i class="ti ti-alert-triangle" aria-hidden="true"></i>Scrivi almeno qualche parola.</span>
    <button class="sf-btn sf-btn--primary sf-btn--block" type="submit"><i class="ti ti-note" aria-hidden="true"></i>Lascia la nota</button>
  </form>`);
  $('x').onclick = close;
  $('mt').oninput = () => { $('mc').textContent = $('mt').value.length + ' / 140'; };
  setTimeout(() => $('mt')?.focus(), 60);
  $('mf').onsubmit = ev => { ev.preventDefault(); if (needNick()) return;
    const t = $('mt').value.trim().replace(/\s+/g, ' '); if (t.length < 3) { $('mtErr').hidden = false; $('mt').focus(); return; }
    const m = { id: 'k' + Date.now(), t, ll: [+draft.at.lng.toFixed(5), +draft.at.lat.toFixed(5)], u: me(), at: Date.now(), up: 0, dn: 0, mine: true, my: 0 };
    if (cloud) { R.marks.push(m); cloud.nick(me()).then(() => cloud.addMark({ body: t, lat: m.ll[1], lon: m.ll[0] })).then(r => { m.id = r.id; return sync(); }, fail); }
    else { myMarks.push(m); store.set('marks', myMarks); }
    showCat('note');
    close(); toast('Nota lasciata. Ora è un puntino sulla mappa.'); setTimeout(() => openMark(m.id), 80);
  };
}

/* ---------- attacca un pin ---------- */
const STARTS = [['Adesso', () => Date.now()], ['Tra 1 ora', () => Date.now() + H], ['Stasera 21:00', () => Math.max(day(0, 21), Date.now())], ['Domani 18:00', () => day(1, 18)]];
const DURS = [['1 ora', H], ['3 ore', 3 * H], ['Fino a mezzanotte', -1], ['2 giorni', 48 * H]];
const endOf = (s, d) => { if (d !== -1) return s + d; const m = new Date(s); m.setHours(23, 59, 0, 0); return Math.max(+m, s + H); };
/* v40 · scegliere il posto. Prima si partiva da tutto il Friuli e «Qui» attaccava anche da lì: un pin finiva nei campi a 9 km da Udine.
   Ora la mappa si avvicina da sola, la ricerca porta in un paese o in un posto, e da lontano non si attacca.
   La cartina arriva a zoom 14,5: è lì che le vie si leggono. */
const Z_QUI = 13, Z_VIE = 14.5, Z_PAESE = 13.6;
const inTavola = ll => ll[0] > 12.3 && ll[0] < 14 && ll[1] > 45.5 && ll[1] < 46.7;   /* gli stessi limiti che controlla il server */
/* «vicino a <comune>»: il comune col centro più vicino. Accanto a un posto che conosciamo (entro mezzo chilometro) vale il comune di quel posto:
   il castello di Miramare è a Trieste anche se il centro di un altro comune è più vicino */
const presso = ll => { let b = null, bd = 1e9; TW.forEach(t => { const d = dist([t[2], t[3]], ll); if (d < bd) { bd = d; b = t; } });
  let pp = null, pd = 0.5; PLACES.forEach(p => { if (!p.p || p.p === p.t) return; const d = dist(p.ll, ll); if (d < pd) { pd = d; pp = p; } });
  return pp && TW.some(t => t[0] === pp.p) ? 'vicino a ' + pp.p : b && bd < 25 ? 'vicino a ' + b[0] : ''; };
const sceglie = () => $('place').classList.contains('is-on');
{ const s = document.createElement('div'); s.className = 'place-sug'; s.id = 'placeS'; s.hidden = true; $('placeT').parentNode.appendChild(s); }
const placeDove = () => { const el = $('placeW'); if (el) el.textContent = map.getZoom() < 10.5 ? '' : presso(map.getCenter().toArray()); };
const placeSay = (t, warn) => { $('placeT').innerHTML = `<span>${esc(t)}</span><span class="place-w" id="placeW"></span>`; $('place').classList.toggle('is-warn', !!warn); placeDove(); };
const placeBase = () => mode === 'note' ? 'Sposta la mappa finché il puntino è dove hai visto la cosa.' : 'Sposta la mappa finché il pin è sul posto giusto.';
let sugT = 0, sugL = [], inVolo = 0, primaVista = null, placeN = 0;
const sugOff = () => { clearTimeout(sugT); sugL = []; $('placeS').hidden = true; $('placeS').innerHTML = ''; };
/* la casella di ricerca cambia mestiere finché si sceglie il posto, poi torna com'era */
const cercaPosto = on => { $('q').value = on ? '' : q; $('q').placeholder = on ? 'Cerca paese o posto' : 'Cerca evento o paese'; $('q').setAttribute('aria-label', on ? 'Cerca un paese o un posto dove mettere il pin' : 'Cerca evento o paese'); sugOff(); };
/* uno spostamento fatto dall'app: finché dura «Qui» aspetta, e da qui la mappa non si rimette più da sola su tutto il Friuli */
const volo = (ll, z) => { mossa = true; inVolo = Date.now(); map.easeTo({ ...(ll ? { center: ll } : {}), zoom: z, duration: calm.matches ? 0 : 750 }); };
map.on('moveend', () => { inVolo = 0; if (sceglie()) placeDove(); });
const doveTrova = raw => { const k = wordsOf(raw).filter(w => !STOP.has(w)).join(' '); if (k.length < 2) return [];
  const a = [], b = []; TKEY.forEach((x, i) => { if (x === k) a.unshift(i); else if (x.startsWith(k)) a.push(i); else if ((' ' + x).includes(' ' + k)) b.push(i); });
  const paesi = a.concat(b).slice(0, 5).map(i => ({ n: TW[i][0], s: TW[i][1], ll: [TW[i][2], TW[i][3]], z: Z_PAESE, pieno: TKEY[i] === k }));
  if (k.length < 3) return paesi;
  const toks = k.split(' '), ha = t => { const v = nrm(t); return toks.every(w => v.includes(w)); }, visti = new Set(), posti = [];
  PLACES.forEach(p => { if (posti.length < 3 && ha(p.t)) { visti.add(nrm(p.t)); posti.push({ n: p.t, s: p.p && p.p !== p.t ? p.p : '', ll: p.ll, z: Z_VIE }); } });
  /* anche i posti dove c'è un evento vero: teatri, piazze, locali */
  all().forEach(e => { if (posti.length < 5 && isFinite(e.e) && !e.user && e.p && !visti.has(nrm(e.p)) && ha(e.p)) { visti.add(nrm(e.p)); posti.push({ n: e.p, s: (presso(e.ll) || '').replace('vicino a ', ''), ll: e.ll, z: Z_VIE }); } });
  return paesi.concat(posti).slice(0, 6); };
const doveVai = h => { clearTimeout(sugT); volo(h.ll, h.z); placeSay(placeBase()); if (!wide.matches) $('q').blur(); };
const doveCerca = raw => { clearTimeout(sugT); sugL = doveTrova(raw); const box = $('placeS'), vuoto = raw.trim().length < 2;
  box.hidden = vuoto; box.innerHTML = vuoto ? '' : sugL.length ? sugL.map((h, i) => `<button type="button" data-i="${i}"><b>${esc(h.n)}</b>${h.s ? `<small>${esc(h.s)}</small>` : ''}</button>`).join('') : '<span class="sf-small">Non trovo un paese o un posto che si chiami così.</span>';
  /* un nome scritto per intero, o che può essere uno solo, porta lì senza altri tocchi */
  if (sugL.length && (sugL.length === 1 || sugL[0].pieno)) sugT = setTimeout(() => { if (sceglie()) doveVai(sugL[0]); }, 650); };
const doveInvio = () => { if (sugL.length) doveVai(sugL[0]); };
$('placeS').onclick = ev => { const b = ev.target.closest('button'); if (b && sugL[+b.dataset.i]) doveVai(sugL[+b.dataset.i]); };
/* la posizione del telefono si usa solo se il permesso c'è già: qui non lo si chiede mai */
const posOra = async () => { try { const p = await navigator.permissions.query({ name: 'geolocation' }); if (p.state !== 'granted') return null;
    return await new Promise(r => navigator.geolocation.getCurrentPosition(x => r([x.coords.longitude, x.coords.latitude]), () => r(null), { timeout: 3000, maximumAge: 120000 })); } catch (err) { return null; } };
/* entrando nella scelta: vicino si resta dove si è; a mezza distanza la persona ha già mirato e ci si avvicina sul centro;
   da lontano il centro non dice niente, e si va dove sta la persona (se il telefono lo sa già) o da dove parte */
const avvicina = async () => { const z = map.getZoom(), n = ++placeN; if (z >= 13.5) return;
  primaVista = { c: map.getCenter().toArray(), z, mossa };
  const vai = (ll, testo) => { if (n !== placeN || !sceglie()) return; volo(ll, Z_VIE); if (testo) placeSay(testo); };
  if (z >= 10.5) return vai(null);
  mossa = true; inVolo = Date.now();   /* mentre si aspetta la posizione «Qui» sta fermo: sta per arrivare lo spostamento */
  const qui = await Promise.race([posOra(), new Promise(r => setTimeout(() => r(null), 1500))]), hn = homeName(), cerca = ' Sposta la mappa o cerca un paese ' + (wide.matches ? 'nella ricerca.' : 'qui sopra.');
  if (qui && inTavola(qui)) return vai(qui, 'Ti ho portato dove sei adesso.' + cerca);
  vai(origin(), 'Ti ho portato ' + (hn === 'la tua posizione' ? 'alla tua posizione' : hn.startsWith('vicino a ') ? hn : 'a ' + hn) + '.' + cerca); };
const placing = on => { const was = sceglie(); if (on && !was) hOpen(null); else if (!on && was && !$('sheetWrap').firstElementChild) hClose();
  $('app').classList.toggle('is-placing', on); $('place').classList.toggle('is-on', on); $('place').classList.toggle('is-note', on && mode === 'note'); $('dock').hidden = on;
  placeSay(placeBase()); if (on !== was) cercaPosto(on);
  /* scelta annullata: se la mappa l'avevamo avvicinata noi, torna dov'era */
  if (!on) { placeN++; if (was && primaVista) { const v = primaVista; map.easeTo({ center: v.c, zoom: v.z, duration: calm.matches ? 0 : 500 }); mossa = v.mossa; } primaVista = null; } };
const addMenu = on => { $('dock').classList.toggle('menu-open', on); $('addMenu').hidden = !on; $('add').setAttribute('aria-expanded', on); $('add').classList.toggle('is-open', on); };
const startPlace = m => { mode = m; addMenu(false); closeMark(); selected = null; sheet(''); line(null); if (view !== 'map' && !wide.matches) setView('map'); render(); placing(true); avvicina(); };
$('addMenu').onclick = ev => { const b = ev.target.closest('button'); if (b) startPlace(b.dataset.m); };
$('add').onclick = ev => { ev.stopPropagation(); addMenu($('addMenu').hidden); };
$('placeNo').onclick = () => placing(false);
/* la via la dice Nominatim, il servizio gratuito di OpenStreetMap: una richiesta sola per pin, quando il punto è scelto, mai mentre si scrive.
   Se non risponde entro 5 secondi il modulo va avanti lo stesso con «vicino a <comune>». Solo sul sito aperto a tutta pagina.
   Regole d'uso: https://operations.osmfoundation.org/policies/nominatim/ (al massimo una richiesta al secondo, uso moderato, citare OpenStreetMap).
   Si spegne mettendo window.SF_VIA = false (per esempio in config.js) */
let viaAt = 0; const viaMem = new Map();
const viaDi = async ll => { const k = ll[1].toFixed(4) + ',' + ll[0].toFixed(4); if (viaMem.has(k)) return viaMem.get(k);
  let top = false; try { top = window.top === window.self; } catch (err) {}
  if (window.SF_VIA === false || !top || !location.protocol.startsWith('http') || Date.now() - viaAt < 1500) return null; viaAt = Date.now();
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 5000);
  try { const r = await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&addressdetails=1&accept-language=it&lat=' + ll[1].toFixed(5) + '&lon=' + ll[0].toFixed(5), { signal: ac.signal });
    if (!r.ok) return null; const j = await r.json(), a = j && j.address; if (!a || typeof a !== 'object') return null;
    const S = v => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 56) : '', strada = S(a.road || a.pedestrian || a.square || a.footway || a.path || a.cycleway), paese = S(a.city || a.town || a.village || a.municipality || a.hamlet);
    const v = strada ? strada + (paese ? ', ' + paese : '') : ''; if (v) viaMem.set(k, v); return v || null;
  } catch (err) { return null; } finally { clearTimeout(t); } };
$('placeOk').onclick = () => {
  if (inVolo && Date.now() - inVolo < 1600) return;   /* la mappa si sta ancora avvicinando */
  const r = map.getContainer().getBoundingClientRect(), cosa = mode === 'note' ? 'puntino' : 'pin', c = map.unproject([r.width / 2, r.height / 2]);
  /* da lontano non si attacca: si avvisa, ci si avvicina e serve un secondo «Qui» */
  if (map.getZoom() < Z_QUI) { volo(null, Z_VIE); return placeSay('Da così lontano non capisco dove. Ti ho avvicinato: metti il ' + cosa + ' sul punto giusto e premi di nuovo Qui.', true); }
  if (!inTavola([c.lng, c.lat])) return placeSay('Qui siamo fuori dal Friuli Venezia Giulia: riporta il ' + cosa + ' dentro la regione.', true);
  draft.at = c; primaVista = null; placeN++;
  $('place').classList.remove('is-on', 'is-warn'); $('app').classList.remove('is-placing'); cercaPosto(false);
  if (mode === 'note') return markForm();
  pinForm();
};
/* pre: i campi salvati prima di partire per Google ({ t, np, na, nh, nx, more }); il punto e le scelte stanno già in draft */
function pinForm(pre) {
  const chips = Object.entries(CATS).filter(([k]) => k !== 'utenti');
  full = true;
  /* v40 · l'indirizzo si scrive da solo: subito «vicino a <comune>», poi la via se arriva. Chi scrive a mano vince sempre */
  const at = [+draft.at.lng.toFixed(5), +draft.at.lat.toFixed(5)]; draft.via = presso(at); draft.viaMia = false;
  sheet(`<button class="sf-iconbtn sheet-x" id="x" aria-label="Chiudi"><i class="ti ti-x" aria-hidden="true"></i></button>
  <form class="sf-form" id="f" novalidate>
    <h2 class="sf-title">Attacca un pin</h2>
    <div class="dove" id="dove"><i class="ti ti-map-pin" aria-hidden="true"></i><span id="doveT">${esc(draft.via)}</span><button type="button" class="dove-fix" id="doveFix" aria-expanded="false" aria-controls="doveIn">Correggi</button></div>
    <div class="dove-in" id="doveIn" hidden>
      <label class="sf-field"><span>Nome del posto, se ce l’ha</span><input class="sf-input" id="np" maxlength="60" placeholder="Es. Parco Moretti"></label>
      <label class="sf-field"><span>Via</span><input class="sf-input" id="na" maxlength="80" placeholder="Es. via Mentana, Udine" value="${esc(draft.via)}"><span class="sf-help" id="naHelp">Il punto sulla mappa l’hai già scelto: qui scrivi come si chiama.</span></label>
    </div>
    <label class="sf-field"><span>Cosa succede?</span><input class="sf-input" id="nt" maxlength="40" placeholder="Es. calcetto, ci manca uno"><span class="sf-err" id="ntErr" hidden><i class="ti ti-alert-triangle" aria-hidden="true"></i>Scrivi un titolo.</span></label>
    <div class="sf-field"><div class="sf-filters" id="nc" role="group" aria-label="Che cos’è">${chips.map(([k, c]) => `<button type="button" class="sf-chip c-${k} ${k === draft.cat ? 'is-on' : ''}" data-c="${k}">${csym(k)}${k === 'poi' ? 'Posto' : c.n}</button>`).join('')}</div></div>
    <div class="sf-field"><span>Quando?</span><div class="durs" id="ns">${STARTS.map(([n], i) => `<button type="button" data-i="${i}" class="${i === draft.start ? 'is-on' : ''}">${n}</button>`).join('')}</div></div>
    ${cloud && !cloud.addPhoto ? '' : conGoogle() && !dentro() ? `<div class="sf-field"><span>Foto</span><button type="button" class="phlock" id="phEntra"><span class="phlock__i" aria-hidden="true"><i class="ti ti-camera"></i><i class="ti ti-lock"></i></span><span class="phlock__t"><b>Aggiungi una foto</b><small>Si sblocca entrando con Google: tocca qui, ci vuole un attimo. Quello che hai scritto resta.</small></span><i class="ti ti-chevron-right phlock__go" aria-hidden="true"></i></button></div>` : `<div class="sf-field"><span>Foto, se vuoi</span><div class="phbox" id="phBox"></div><span class="sf-help">Si vede sul pin, in elenco e nella scheda${cloud ? ', a tutti' : ''}.</span></div>`}
    <button class="sf-btn sf-btn--primary sf-btn--block" type="submit"><i class="ti ti-pin" aria-hidden="true"></i>Attacca sulla mappa</button>
    <details class="more" id="nmore"><summary><i class="ti ti-plus" aria-hidden="true"></i><span>Altro, se vuoi: durata, hashtag, due righe in più</span><small id="nsum"></small></summary>
      <div class="sf-field"><span>Quanto resta attaccato</span><div class="durs" id="nd">${DURS.map(([n, d]) => `<button type="button" data-d="${d}" class="${d === draft.dur ? 'is-on' : ''}">${n}</button>`).join('')}</div><span class="sf-help">Alla scadenza il pin si stacca da solo.</span></div>
      <label class="sf-field"><span>Hashtag</span><input class="sf-input" id="nh" maxlength="20" placeholder="Es. acustico" autocapitalize="none"></label>
      <label class="sf-field"><span>Dettagli</span><textarea class="sf-input" id="nx" maxlength="200" placeholder="Due righe in più"></textarea></label>
      <button class="sf-btn sf-btn--primary sf-btn--block" type="submit"><i class="ti ti-pin" aria-hidden="true"></i>Attacca sulla mappa</button>
    </details>
  </form>`);
  const pick = (box, key, read) => { $(box).onclick = ev => { const b = ev.target.closest('button'); if (!b) return; draft[key] = read(b); [...$(box).children].forEach(x => x.classList.toggle('is-on', x === b)); }; };
  pick('nc', 'cat', b => b.dataset.c); pick('ns', 'start', b => +b.dataset.i); pick('nd', 'dur', b => +b.dataset.d);
  const sum = () => { $('nsum').textContent = 'Così com’è resta attaccato ' + (DURS.find(x => x[1] === draft.dur) || DURS[1])[0].toLowerCase() + '.'; }; sum(); $('nd').addEventListener('click', sum);
  setTimeout(() => $('nt')?.focus({ preventScroll: true }), 60);
  const doveDraw = () => { const n = $('np').value.trim(), v = $('na').value.trim(); $('doveT').textContent = [n, v].filter(Boolean).join(' · ') || 'Punto sulla mappa'; };
  $('doveFix').onclick = () => { const on = $('doveIn').hidden; $('doveIn').hidden = !on; $('doveFix').setAttribute('aria-expanded', on); $('doveFix').textContent = on ? 'Fatto' : 'Correggi'; if (on) $('np').focus(); };
  $('np').oninput = doveDraw; $('na').oninput = () => { draft.viaMia = true; doveDraw(); }; doveDraw();
  if (!pre) viaDi(at).then(v => { if (!v || draft.viaMia || !$('na') || draft.at.lng.toFixed(5) != at[0]) return; draft.via = v; $('na').value = v; $('naHelp').textContent = 'La via l’ho letta da OpenStreetMap: correggila se non è quella giusta.'; doveDraw(); });
  $('nt').oninput = () => { $('nt').classList.remove('is-error'); $('ntErr').hidden = true; };
  /* foto: scattata o scelta, ridotta a 900 px sul dispositivo prima di salvarla */
  draft.ph = null;
  const phDraw = () => { const box = $('phBox'); if (!box) return;
    box.innerHTML = draft.ph ? `<figure class="shot is-draft"><span class="sf-card__tape" aria-hidden="true"></span><img src="${draft.ph}" alt="La foto che hai scelto"><button type="button" class="sf-btn sf-btn--ghost" id="phX"><i class="ti ti-x" aria-hidden="true"></i>Togli la foto</button></figure>`
      : matchMedia('(hover: hover) and (pointer: fine)').matches ? `<label class="sf-btn ph-b"><i class="ti ti-photo" aria-hidden="true"></i>Scegli una foto<input type="file" accept="image/*" data-ph></label>`
      : `<label class="sf-btn ph-b"><i class="ti ti-camera" aria-hidden="true"></i>Scatta<input type="file" accept="image/*" capture="environment" data-ph></label><label class="sf-btn ph-b"><i class="ti ti-photo" aria-hidden="true"></i>Scegli dalla galleria<input type="file" accept="image/*" data-ph></label>`;
    if ($('phX')) $('phX').onclick = () => { draft.ph = null; phDraw(); };
    box.querySelectorAll('[data-ph]').forEach(inp => { inp.onchange = () => { const f = inp.files?.[0]; if (!f) return;
      if (!/^image\//.test(f.type)) return toast('Scegli una foto.');
      const u = URL.createObjectURL(f), im = new Image();
      im.onload = () => { const shot = (side, q) => { const k = Math.min(1, side / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement('canvas');
          cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); return cv.toDataURL('image/jpeg', q); };
        try { draft.ph = null; for (const [side, q] of [[900, 0.72], [900, 0.55], [720, 0.55], [600, 0.5]]) { const d = shot(side, q); if (!draft.ph || d.length < draft.ph.length) draft.ph = d; if (d.length * 0.75 < 480e3) break; } } catch { draft.ph = null; toast('Non riesco a leggere questa foto.'); }
        URL.revokeObjectURL(u); phDraw(); };
      im.onerror = () => { URL.revokeObjectURL(u); toast('Non riesco a leggere questa foto.'); };
      im.src = u; }; }); };
  phDraw();
  if ($('phEntra')) $('phEntra').onclick = () => entra({ bozza: { cat: draft.cat, start: draft.start, dur: draft.dur, at: [draft.at.lng, draft.at.lat], t: $('nt').value, np: $('np').value, na: $('na').value, nh: $('nh').value, nx: $('nx').value, more: true } });
  $('x').onclick = close;
  $('f').onsubmit = ev => { ev.preventDefault(); if (needNick()) return;
    const t = $('nt').value.trim(); if (!t) { $('nt').classList.add('is-error'); $('ntErr').hidden = false; $('nt').focus(); return; }
    const s = STARTS[draft.start][1]();
    const via = $('na').value.trim().slice(0, 80), nome = $('np').value.trim();
    const e = { id: 'm' + Date.now(), c: 'utenti', k: draft.cat, user: 'tu', mine: true, t, s, e: endOf(s, draft.dur), p: (nome || via || 'Punto sulla mappa').slice(0, 80), a: nome ? via : '',
      tag: draft.cat === 'poi' ? 'Posto' : CATS[draft.cat].n, ll: [+draft.at.lng.toFixed(5), +draft.at.lat.toFixed(5)], d: $('nx').value.trim() || 'Segnalato da @' + me() + '.', g: 0, h: slug($('nh').value) ? '#' + slug($('nh').value) : '', ...(draft.ph ? { ph: draft.ph } : {}) };
    if (cloud) { R.pins.push(e);
      const rowC = { tag: e.h || null, kind: draft.cat, title: t, descr: $('nx')?.value.trim() || e.d, place: e.p, address: e.a || null, lat: e.ll[1], lon: e.ll[0], starts_at: new Date(e.s).toISOString(), ends_at: new Date(isFinite(e.e) ? e.e : e.s + 7 * 24 * H).toISOString() }, shot = draft.ph;
      /* la foto sale per prima: se non ci riesce il pin si attacca lo stesso, senza foto, e lo diciamo */
      cloud.nick(me()).then(() => shot && cloud.addPhoto ? cloud.addPhoto(shot).catch(err => { console.warn(err); delete e.ph; toast('Pin attaccato senza foto: non sono riuscito a caricarla.'); return null; }) : null)
        .then(path => cloud.addPin(path ? { ...rowC, photo: path } : rowC))
        .then(r => { e.id = r.id; if (selected && String(selected).startsWith('m')) selected = r.id; return sync(); }, fail);
    } else { mine.push(e); store.set('pins', mine);
      /* se la memoria del dispositivo è piena la foto non entra: il pin resta, senza foto */
      if (e.ph && !store.get('pins', []).some(x => x.id === e.id)) { delete e.ph; store.set('pins', mine); toast('Memoria piena: pin attaccato senza foto.'); } }
    showCat('utenti');
    if (!(e.s < range()[1] && e.e > range()[0])) { when = Math.min(6, Math.max(0, dayOff(e.s))); drawDays(); }
    open(e.id); toast('Attaccato! Si stacca ' + dayName(e.e).toLowerCase() + ' alle ' + hm(e.e) + '.');
  };
  if (pre) { const S = v => typeof v === 'string' ? v : ''; $('nt').value = S(pre.t).slice(0, 40); $('np').value = S(pre.np).slice(0, 60); $('nh').value = S(pre.nh).slice(0, 20); $('nx').value = S(pre.nx).slice(0, 200);
    if (S(pre.na)) { $('na').value = S(pre.na).slice(0, 80); draft.viaMia = true; } if (pre.more) $('nmore').open = true; doveDraw(); }
}

/* ---------- disegno ---------- */
function render() {
  const v = visible();
  drawPins(v); drawMarks(); drawPanel(); drawRail(); drawTabs(); casa(); riordinaTutto();   /* v37: in fondo, quando la striscia in basso ha preso il suo posto */
  /* i pin inventati non contano tra gli eventi né tra i live */
  const n = v.filter(e => isFinite(e.e) && !e.demo).length, live = v.filter(e => isLive(e) && !e.demo).length;
  $('count').innerHTML = only === 'poi' ? `${v.filter(isPlace).length} posti e leggende` : only === 'note' ? (k => k === 1 ? '1 nota' : k + ' note')(allMarks().filter(m => mscore(m) > GONE).length) : `<span class="count__n">${n ? n + (n === 1 ? ' evento' : ' eventi') : 'nessun evento'}</span>${liveKo ? koChip() : live ? `<span class="count__l"> · <span class="sf-dot" aria-hidden="true"></span> ${live} live</span>` : ''}`;
  $('count').classList.toggle('is-ko', liveKo && only !== 'poi' && only !== 'note');   /* v44.1 · sugli schermi stretti il cartellino «riprova» prende il posto del numero */
}
/* ---------- intro ---------- */
{
  const el = $('intro'), seen = store.get('intro', false);
  const out = () => { if (el.hidden) return; store.set('intro', true); el.classList.add('is-out'); setTimeout(() => { el.hidden = true; }, calm.matches ? 0 : el.classList.contains('is-short') ? 300 : 520); };
  if (boot.view || boot.q) el.hidden = true;           // ricaricata a caldo: niente intro
  else if (seen && Date.now() - store.get('visto', 0) < 30 * 60000) el.hidden = true;   /* v43 · tornata da poco (dalla mappa di Google, da un messaggio): niente apertura */
  else if (seen) { el.classList.add('is-short'); setTimeout(out, calm.matches ? 700 : 1750); }
  { const visto = () => { if (!document.hidden) store.set('visto', Date.now()); }; visto(); setInterval(visto, 60000); document.addEventListener('visibilitychange', visto); addEventListener('pagehide', () => store.set('visto', Date.now())); }
  $('introGo').onclick = out;
  el.onclick = ev => { if (seen || ev.target === el) out(); };
  addEventListener('keydown', ev => { if (ev.key === 'Escape') out(); });
}
addEventListener('keydown', ev => { if (ev.key !== 'Escape' || !$('intro').hidden) return; if ($('place').classList.contains('is-on')) placing(false); else if ($('sheetWrap').firstElementChild) close(); else closeMark(); });
/* v44.1 · stato del file del mattino: serve già al primo disegno */
let liveKo = false, liveBusy = null, liveVoce = '', koGiri = 0, linkAttesa = null;
const koChip = () => `<button class="count__ko${liveBusy ? ' is-busy' : ''}" id="liveKo" type="button" aria-label="Mancano degli eventi: riprova a caricarli"><i class="ti ti-refresh" aria-hidden="true"></i><span class="count__kx">ne mancano: </span><span class="count__kw">riprova</span></button>`;
const koBox = () => liveKo && only !== 'poi' && only !== 'note' ? `<div class="liveko${liveBusy ? ' is-busy' : ''}" id="liveKoBox" role="status"><i class="ti ti-alert-triangle liveko__i" aria-hidden="true"></i><span class="liveko__t"><b>Mancano degli eventi</b><small>Quelli raccolti stamattina non sono arrivati: la rete ha inciampato. Per ora ne vedi solo una parte.</small></span><button class="sf-btn liveko__b" id="liveKoB" type="button"><i class="ti ti-refresh" aria-hidden="true"></i>Riprova</button></div>` : '';
drawDays(); render();
/* eventi del mattino: sul sito vero un file eventi.json viene riscritto ogni giorno. Se manca o è rotto si resta con data.js.
   Entra solo una riga completa, in regione, con la sua fonte https. Un doppione è la stessa pagina con l'inizio a meno di 12 ore:
   più date dello stesso spettacolo hanno spesso una pagina sola e devono entrare tutte. */
function addLive(rows) {
  if (!Array.isArray(rows)) return 0;
  const ids = new Set(EVENTS.map(e => e.id)), seen = EVENTS.filter(e => e.src1 && e.src1.u).map(e => [e.src1.u, e.s]), dup = (u, s) => seen.some(([a, b]) => a === u && Math.abs(b - s) < 12 * H), S = v => typeof v === 'string' ? v.trim().slice(0, 600) : '';
  let n = 0;
  rows.slice(0, 600).forEach(r => {
    if (!r || typeof r !== 'object' || !S(r.id) || ids.has(r.id) || r.c === 'poi' || !Object.prototype.hasOwnProperty.call(CATS, r.c) || !S(r.t) || !Number.isFinite(r.s) || !Number.isFinite(r.e) || r.e <= r.s) return;
    if (!Array.isArray(r.ll) || !(r.ll[0] > 12.2 && r.ll[0] < 14 && r.ll[1] > 45.5 && r.ll[1] < 46.75)) return;
    const u = r.src1 && S(r.src1.u); if (!u || !/^https:\/\//.test(u) || dup(u, r.s) || !S(r.a || r.p)) return;
    const pr = Array.isArray(r.price) && (r.price[0] === 'f' || r.price[0] === 'p') ? [r.price[0], S(r.price[1]) || null] : undefined;
    EVENTS.push({ id: S(r.id), c: r.c, t: S(r.t).slice(0, 140), s: r.s, e: r.e, p: S(r.p) || S(r.a), a: S(r.a) || S(r.p), ll: [+r.ll[0], +r.ll[1]], d: S(r.d), g: 0, tag: S(r.tag).slice(0, 40) || CATS[r.c].n,
      f: r.f === 't' || r.f === 'o' ? r.f : undefined, demo: false, price: pr, kids: r.kids === true, sagra: r.sagra === true || undefined, eta: typeof r.eta === 'number' && r.eta >= 0 && r.eta < 100 ? r.eta : S(r.eta).slice(0, 24) || undefined, src1: { n: S(r.src1.n).slice(0, 60) || 'fonte', u }, own: true });
    ids.add(r.id); seen.push([u, r.s]); n++;
  });
  return n;
}
/* v44.1 · il file del mattino si chiede tre volte (dal secondo tentativo saltando la memoria del browser, ogni volta al massimo
   8 secondi). Se non arriva lo si dice: un cartellino accanto al conto e un riquadro in cima all'elenco, tutti e due con «Riprova».
   Poi si riprova da soli quando torna la rete, quando si torna sulla pagina e tre volte a distanza. */
const liveGet = n => { const ac = new AbortController(), t = setTimeout(() => ac.abort(), 8000);
  return fetch('eventi.json', { cache: n ? 'reload' : 'no-cache', signal: ac.signal }).then(r => r.ok ? r.json() : Promise.reject(new Error('eventi ' + r.status)))
    .then(rows => Array.isArray(rows) ? rows : Promise.reject(new Error('eventi rotti'))).finally(() => clearTimeout(t)); };
const liveTry = n => liveGet(n).catch(err => n < 2 ? new Promise(r => setTimeout(r, n ? 4000 : 1500)).then(() => liveTry(n + 1)) : Promise.reject(err));
const liveDraw = () => { if (!document.activeElement?.matches?.('input,textarea')) render(); };
function liveLoad(come) {   /* come: 'auto' all'apertura, 'mano' dal pulsante, 'zitto' quando si riprova da soli */
  if (liveBusy) { if (come === 'mano') liveVoce = 'mano'; return liveBusy; }
  liveVoce = come;
  liveBusy = liveTry(come === 'auto' ? 0 : 1).then(rows => { const era = liveKo, v = liveVoce, n = addLive(rows); liveBusy = null; liveKo = false;
    if (n && hasSagre() !== sagreOn) drawCats(); if (n || era) liveDraw();
    if (v !== 'auto') toast(n ? 'Eccoli: gli eventi sono arrivati.' : 'Fatto. Non c’era altro da aggiungere.');
    if (linkAttesa) { const g = linkAttesa; linkAttesa = null; if (!g()) toast('Questo evento non c’è più: forse è già finito.'); }
  }, () => { const v = liveVoce; liveBusy = null; liveKo = true; liveDraw();
    if (v === 'auto') toast('Non sono arrivati tutti gli eventi.', 3200); else if (v === 'mano') toast('Ancora niente: la rete non risponde. Riprova tra poco.', 4200);
    if (koGiri < 3) setTimeout(() => { if (liveKo) liveLoad('zitto'); }, [15000, 45000, 120000][koGiri++]); });
  if (come === 'mano') liveDraw();
  return liveBusy;
}
const liveReady = location.protocol.startsWith('http') ? liveLoad('auto') : Promise.resolve();
addEventListener('online', () => { if (liveKo) liveLoad('zitto'); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && liveKo) liveLoad('zitto'); });
document.addEventListener('click', ev => { if (ev.target.closest?.('#liveKo, #liveKoB')) liveLoad('mano'); });
/* aperta da un link a una scheda: si va al suo giorno e la si apre. Se l'evento non è tra quelli di casa
   si aspetta il file del mattino prima di dire che non c'è più (al massimo 6 secondi). */
(() => { let id = ''; try { id = decodeURIComponent(location.hash.slice(1)); } catch (err) {}
  if (!id || /[=&]/.test(id)) return;   /* v40 · il ritorno dall'accesso con Google porta dati dopo il #: non è una scheda */
  try { history.replaceState(null, '', hBase()); } catch (err) {}
  const ready = new Promise(r => { if (map.loaded()) r(); else map.once('load', r); }), pin = UUID.test(id);
  const go = () => { const e = byId(id); if (!e) return false; showDay(e); $('intro').hidden = true; ready.then(() => { if (!selected && !$('sheetWrap').firstElementChild) open(id); }); return true; };
  /* v40 · un pin di persona sta sulla bacheca: prima di dire che si è staccato si aspetta la prima lettura (al massimo 8 secondi) */
  if (!go()) Promise.race([Promise.all([liveReady, pin && cloud ? boardReady : null]), new Promise(r => setTimeout(r, pin ? 8000 : 6000))])
    .then(() => { if (go()) return; if (!pin && (liveKo || liveBusy)) { linkAttesa = go; return; }   /* v44.1 · il file non è ancora arrivato: si aspetta lui */
      toast(pin ? 'Questo pin si è già staccato.' : 'Questo evento non c’è più: forse è già finito.'); }); })();
$('add').classList.add('is-hello'); setTimeout(() => $('add').classList.remove('is-hello'), 2600);
map.once('load', () => { casa(); drawPins(visible()); riordinaTutto(); if (!calm.matches) { $('map').classList.add('is-boot'); setTimeout(() => $('map').classList.remove('is-boot'), 1400); } });
setInterval(() => { const n = mine.length; mine = mine.filter(e => e.e > Date.now()); if (mine.length !== n) store.set('pins', mine);
  if (selected && !byId(selected)) close(); else if (!document.activeElement?.matches?.('input,textarea')) render(); }, 30e3);
if (DD && $('intro')) $('intro').querySelector('.intro-tag')?.insertAdjacentHTML('afterend', ill('linea', 'ill-linea'));
/* v41 · il soprannome si riscrive sul server solo se non si sta tornando da Google: entrando in un profilo che c'è già vale il suo */
if (cloud) { sync(); setInterval(sync, 20e3); addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  if (nick.trim()) Promise.resolve(cloud.landed).then(r => { if (!r || r.how === 'cancelled' || r.how === 'failed') cloud.nick(nick.trim()).catch(() => {}); }, () => {}); }
if (conGoogle()) {
  /* riapre il modulo Attacca con quello che c'era scritto prima di partire */
  const riapri = b => { try { const at = [+b.at[0], +b.at[1]]; if (!inTavola(at) || !CATS[b.cat] || b.cat === 'utenti') return;
      mode = 'pin'; draft = { ...draft, cat: b.cat, start: STARTS[b.start] ? +b.start : 0, dur: DURS.some(x => x[1] === +b.dur) ? +b.dur : 3 * H, at: { lng: at[0], lat: at[1] } };
      $('intro').hidden = true; if (view !== 'map' && !wide.matches) setView('map'); mossa = true; map.jumpTo({ center: at, zoom: Z_VIE }); pinForm(b); } catch (err) { console.warn(err); } };
  /* vivo = la pagina è tornata dalla memoria del browser (indietro da Google): è ancora tutto sullo schermo, basta dirlo */
  const atterra = (r, vivo) => { if (!r || r.how === 'wait') return;
    const k = r.keep && typeof r.keep === 'object' ? r.keep : {}, poi = () => { if (vivo) return; if (k.bozza) riapri(k.bozza); else if (k.vista === 'me') { $('intro').hidden = true; setView('me'); } else if (view === 'me') drawPanel(); };
    if (r.how === 'cancelled') { toast('Accesso con Google annullato.', 3500); return poi(); }
    if (r.how === 'failed') { console.warn('accesso con Google:', r.error); toast('Non sono riuscito a entrare con Google. Riprova tra poco.', 4500); return poi(); }
    if (r.how !== 'linked' && r.how !== 'entered') return;
    const dopo = (pf, letto) => { if (pf && pf.nick) { nick = String(pf.nick).slice(0, 24); store.set('nick', nick); }
      if (letto) { myFace = pf && pf.photo ? pf.photo : null; store.set('face', myFace); }
      if (letto && !pf && nick.trim()) cloud.nick(nick.trim()).catch(() => {});   /* profilo Google nuovo: prende il soprannome che la persona aveva già */
      toast((r.how === 'linked' ? 'Sei dentro con Google. Pin e soprannome sono rimasti i tuoi.' : pf && pf.nick ? 'Bentornato @' + nick + '!' : 'Sei dentro con Google.') + (r.other ? ' Quello che avevi attaccato da ospite resta sulla mappa, ma non è più tuo.' : ''), r.other ? 7000 : 4000);
      sync(); poi(); };
    cloud.profile().then(pf => dopo(pf, true), () => dopo(null, false)); };
  /* se landed è ancora in attesa è un ritorno da Google: niente apertura animata sopra */
  Promise.race([cloud.landed, Promise.resolve(0)]).then(v => { if (v === 0) $('intro').hidden = true; }, () => {});
  Promise.resolve(cloud.landed).then(r => atterra(r, false), err => console.warn(err));
  addEventListener('sf-landed', ev => atterra(ev.detail, true));
  /* la foto profilo di chi è già dentro: si rilegge all'avvio, vale quella del server */
  if (dentro()) cloud.profile().then(pf => { const p = pf && pf.photo ? pf.photo : null; if (p !== myFace) { myFace = p; store.set('face', p); if (view === 'me') drawPanel(); } }, () => {});
}
/* v44 · i due tasti accanto alla legenda: «Condividi» e «Scarica l'app». In v43 era un tondo solo con una freccia, e Roberto
   il 28/12: «sembra una freccia e non c'entra niente con lo scaricare… un'icona separata per lo scaricare… se io metto il mouse
   o tocco una roba dovrebbe farmi vedere delle cose intorno». Ora sono due, ognuno col suo disegno e, dove c'è posto, col suo
   nome scritto. Col mouse sopra, o toccandoli, si apre lì sotto un foglietto con le scelte vere. Resta l'idea sua del 27/12:
   ogni tanto uno dei due si allunga in un invito («ti piace? falla girare») e dirada da solo: 9 secondi, poi 45, poi un
   minuto e mezzo, poi ogni due minuti e mezzo. Non parla sopra una scheda, un modulo o l'apertura */
{
  const leg = $('leg'), duo = document.createElement('div'), menu = document.createElement('div'), app = $('app');
  duo.id = 'duo'; duo.className = 'duo';
  duo.innerHTML = '<button type="button" id="spinta" class="duo__b is-gira" data-k="gira" aria-haspopup="true" aria-expanded="false"><i class="ti ti-share" aria-hidden="true"></i><span class="duo__t"></span></button>'
    + '<button type="button" id="scarica" class="duo__b is-inst" data-k="inst" aria-haspopup="true" aria-expanded="false"><i class="ti ti-download" aria-hidden="true"></i><span class="duo__t"></span></button>';
  menu.id = 'spintaM'; menu.className = 'spinta-m'; menu.hidden = true; leg.after(duo, menu);
  const B = { gira: $('spinta'), inst: $('scarica') }, K = ['gira', 'inst'], topo = ev => ev.pointerType === 'mouse';   /* il foglietto al passaggio è solo per il mouse vero: un dito tocca e basta */
  const NOME = { gira: 'Condividi', inst: 'Scarica l’app' }, DICE = { gira: 'ti piace? falla girare', inst: 'mettila sul telefono' };
  const ARIA = { gira: 'Condividi sfuei: mandala a qualcuno', inst: 'Scarica sfuei: mettila tra le tue app' };
  let stato = '', aperto = '', fisso = false, giro = 0, t1 = 0, t2 = 0, th = 0;
  const puoInst = () => !!instStato();
  const scrivi = () => { for (const k of K) { const on = stato === k; B[k].classList.toggle('is-on', on); B[k].classList.toggle('is-zitto', !!stato && !on);
    B[k].querySelector('.duo__t').textContent = on ? (k === 'inst' && wide.matches ? 'installala, è un attimo' : DICE[k]) : NOME[k]; B[k].setAttribute('aria-label', ARIA[k]); } };
  /* quanto è largo ognuno dei due, a conti fatti (l'allungamento è animato: la misura a schermo arriverebbe tardi) */
  const larga = k => { const b = B[k], largo = duo.classList.contains('is-largo'); if (b.hidden || (stato && stato !== k && !largo)) return 0;
    return largo || stato === k ? Math.min(280, b.querySelector('i').offsetWidth + b.querySelector('.duo__t').offsetWidth + 4) : leg.offsetHeight; };
  const sinistra = () => { const a = larga('gira'), b = larga('inst'); return leg.getBoundingClientRect().left - 8 - a - b - (a && b ? 6 : 0); };
  const urta = () => { const cr = $('count').getBoundingClientRect(), lr = leg.getBoundingClientRect(); return cr.width > 0 && cr.bottom > lr.top && cr.top < lr.bottom && cr.right > sinistra() - 10; };
  /* dove stanno: a sinistra della legenda, alti come lei. I nomi scritti si vedono solo se non arrivano al conto degli eventi;
     se nemmeno i due tondi ci stanno, il conto lascia giù «la nostra mappa» e, sugli schermi più stretti, anche «· N live».
     Mentre uno parla, se ci arriva, il conto sfuma */
  const posa = () => { if (!leg.offsetParent) return; B.inst.hidden = !puoInst();
    duo.style.top = leg.offsetTop + 'px'; duo.style.right = (leg.offsetParent.clientWidth - leg.offsetLeft + 8) + 'px'; duo.style.setProperty('--h', leg.offsetHeight + 'px');
    if (stato) return void app.classList.toggle('spinta-on', urta());
    app.classList.remove('spinta-stretta', 'spinta-fitta', 'spinta-on'); duo.classList.toggle('is-largo', wide.matches);
    if (wide.matches && urta()) duo.classList.remove('is-largo');
    if (urta()) app.classList.add('spinta-stretta'); if (urta()) app.classList.add('spinta-fitta'); };
  const mostra = k => { stato = K.includes(k) && !B[k].hidden ? k : ''; scrivi(); posa(); };
  /* i foglietti. Condividi: le strade una per una. Scarica: il pulsante dove il browser lo permette, altrimenti come si fa */
  const giraPop = () => `<p class="spinta-m__h"><b>Manda sfuei a qualcuno</b><span>È la nostra mappa: più siamo, più si riempie.</span></p><div class="gira__o">${giraOpz()}</div>`;
  const instPop = () => { const pc = wide.matches, url = appUrl().replace(/^https?:\/\//, '').replace(/\/$/, '');
    return `<p class="spinta-m__h"><b>${pc ? 'Scarica sfuei' : 'Metti sfuei sul telefono'}</b><span>${pc ? 'Un’icona tra le tue app, e si apre in una finestra tutta sua. È gratis.' : 'Un’icona tra le tue app, e si apre a tutto schermo. È gratis.'}</span></p>${instCome(instStato(), 'instP')}${pc && url ? `<p class="spinta-m__n"><i class="ti ti-device-mobile" aria-hidden="true"></i><span>La vuoi sul telefono? Apri <b>${esc(url)}</b> dal telefono e tocca <b>Scarica</b>.</span></p>` : ''}`; };
  const chiudi = () => { clearTimeout(th); aperto = ''; fisso = false; menu.hidden = true; for (const x of K) B[x].setAttribute('aria-expanded', 'false'); };
  const apri = (k, pin) => { clearTimeout(th); if (B[k].hidden || !leg.offsetParent) return; if (stato) { clearTimeout(t2); mostra(''); prossimo(90000); }
    aperto = k; fisso = !!pin; menu.dataset.k = k; menu.innerHTML = k === 'inst' ? instPop() : giraPop(); menu.hidden = false;
    for (const x of K) B[x].setAttribute('aria-expanded', String(x === k));
    const p = leg.offsetParent.getBoundingClientRect(), b = B[k].getBoundingClientRect(), w = menu.offsetWidth, x = Math.max(8, Math.min(b.right - p.left - w + 10, p.width - w - 8));
    menu.style.top = (b.bottom - p.top + 11) + 'px'; menu.style.left = x + 'px'; menu.style.right = 'auto'; menu.style.setProperty('--px', (b.right - larga(k) / 2 - p.left - x) + 'px');
    if ($('instP')) $('instP').onclick = () => { chiudi(); instChiedi(); }; };
  for (const k of K) { const b = B[k];
    b.onclick = ev => { ev.stopPropagation();
      if (k === 'inst' && instStato() === 'ready') { chiudi(); if (stato) { clearTimeout(t2); mostra(''); prossimo(90000); } return instChiedi(); }   /* dove il browser lo permette, un tocco e si installa */
      if (aperto === k && fisso) return chiudi(); apri(k, true); };
    b.addEventListener('pointerenter', ev => { if (!topo(ev)) return; clearTimeout(th); if (aperto !== k) th = setTimeout(() => apri(k, false), 140); });
    b.addEventListener('pointerleave', ev => { if (!topo(ev)) return; clearTimeout(th); if (aperto && !fisso) th = setTimeout(chiudi, 340); }); }
  menu.addEventListener('pointerenter', ev => { if (topo(ev)) clearTimeout(th); });
  menu.addEventListener('pointerleave', ev => { if (topo(ev) && aperto && !fisso) { clearTimeout(th); th = setTimeout(chiudi, 340); } });
  menu.onclick = ev => { if (ev.target.closest('[data-gira]')) setTimeout(chiudi, 0); };
  document.addEventListener('click', ev => { if (aperto && !ev.target.closest('#spintaM')) chiudi(); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && aperto) chiudi(); });
  const libero = () => (wide.matches || view === 'map') && !selected && !sceglie() && !$('sheetWrap').firstElementChild && $('intro').hidden && $('addMenu').hidden && !aperto && !document.hidden;
  const serve = k => k === 'inst' ? puoInst() : Date.now() - store.get('giraFatto', 0) > 3 * 864e5;   /* chi l'ha appena fatta girare non viene richiamato per tre giorni */
  const prossimo = ms => { clearTimeout(t1); t1 = setTimeout(() => { if (!libero()) return prossimo(8000);
    const ord = giro % 2 ? ['inst', 'gira'] : ['gira', 'inst'], k = ord.find(serve); giro++; if (!k) return prossimo(150000);
    mostra(k); clearTimeout(t2); t2 = setTimeout(() => { mostra(''); prossimo(giro < 2 ? 45000 : giro < 4 ? 90000 : 150000); }, 7000); }, ms); };
  addEventListener('resize', () => { chiudi(); posa(); }); if (window.ResizeObserver) { const ro = new ResizeObserver(posa); ro.observe(leg); ro.observe($('count')); }
  scrivi(); posa(); prossimo(store.get('intro', false) ? 9000 : 40000);   /* a chi apre sfuei per la prima volta si lascia il tempo di guardarla */
  window.__spinta = { mostra, prossimo, apri, chiudi, posa, ferma: () => { clearTimeout(t1); clearTimeout(t2); } };   /* per le prove */
}
addEventListener('claude:export', e => e.detail.setRows('#panel', visible().map(x => ({ Evento: x.t, Categoria: CATS[x.c].n, Quando: span(x), Dove: x.p, Descrizione: x.d }))));
/* ---------- v34: la testata si ritira. Scorrendo l'elenco restano logo, ricerca e giorni; categorie e schede scorrono via
   insieme alla lista (un px per ogni px scorso) e tornano appena si risale. Su telefono si ritira anche la barra in basso.
   I numeri vanno in variabili CSS: --sc e --sp solo su testata e schede (cambiano a ogni fotogramma: niente ricalcolo di tutta la pagina),
   le misure su #app. Il resto lo fa il blocco «v34» di app.css. ---------- */
function hdS() { return hdS.v || (hdS.v = { sc: 0, last: 0, max: 0, raf: 0, hd: document.querySelector('#side > header'), tabs: document.querySelector('.tabs') }); }
function hdApply() { const HD = hdS(), sc = HD.sc.toFixed(1), sp = HD.max ? (HD.sc / HD.max).toFixed(3) : '0'; HD.raf = 0;
  [HD.hd, HD.tabs].forEach(e => { e.style.setProperty('--sc', sc); e.style.setProperty('--sp', sp); }); $('app').classList.toggle('is-scrolled', $('panel').scrollTop > 2); }
function hdMeasure() {
  const HD = hdS(), a = $('app'), side = $('side'), hd = HD.hd, cats = $('cats'), w = wide.matches;
  const fix = [$('days'), hd.querySelector('.top')].find(e => e.offsetHeight) || hd, cs = getComputedStyle(hd);
  const hh = hd.offsetHeight, line = fix === hd ? 0 : fix.offsetTop + fix.offsetHeight + (w ? 6 : 2), ct = cats.offsetHeight ? cats.offsetTop : line;
  const pad = w ? parseFloat(getComputedStyle(side).paddingTop) || 0 : 0, th = 0, gap = 0, top = hd.querySelector('.top');   /* v44 · su PC le sezioni stanno dentro la testata */
  const oh = pad + hh + (w ? gap + th : 0), max = Math.max(0, w ? hh + gap + th - line : hh - (parseFloat(cs.paddingBottom) || 0) - line);
  HD.max = max < 8 ? 0 : max; HD.sc = Math.min(HD.sc, HD.max, Math.max(0, $('panel').scrollTop));
  a.style.setProperty('--oh', oh); a.style.setProperty('--tt', w ? pad + top.offsetTop + top.offsetHeight - HD.tabs.offsetHeight - 10 : pad + hh + gap); a.style.setProperty('--tg', Math.max(0, hh + gap - line)); a.style.setProperty('--cg', Math.max(0, ct - line));
  hdApply();
}
/* cambia la pagina: testata intera e lista dall'inizio */
function hdReset() { const HD = hdS(), p = $('panel'); HD.sc = 0; HD.last = 0; if (p.scrollTop) p.scrollTop = 0; hdMeasure(); }
/* cambia il giorno, la categoria o la ricerca: la lista riparte dall'inizio ma la testata resta com'è (ritirata se lo era) */
function listTop() { const HD = hdS(), p = $('panel'), t = Math.min(p.scrollTop, HD.sc); HD.last = t; if (p.scrollTop !== t) p.scrollTop = t; }
{
  const HD = hdS(), p = $('panel'), hd = HD.hd, tabs = HD.tabs;
  p.addEventListener('scroll', () => {
    const s = p.scrollTop, top = p.scrollHeight - p.clientHeight;
    if (s > top + 1) return;                                  // rimbalzo in fondo (iPhone): non conta
    const d = s - HD.last; HD.last = Math.max(0, s);
    const lim = top > HD.max + 60 ? HD.max : 0;               // lista corta: la testata resta dov'è
    HD.sc = s <= 0 ? 0 : Math.min(lim, s, Math.max(0, HD.sc + d));      // mai più ritirata di quanto si è scorso: sotto la testata non resta un buco
    if (!HD.raf) HD.raf = requestAnimationFrame(hdApply);
  }, { passive: true });
  /* su PC la rotella o il trackpad sopra la testata fanno scorrere la lista */
  [hd, tabs].forEach(el => el.addEventListener('wheel', ev => { if (wide.matches && Math.abs(ev.deltaY) > Math.abs(ev.deltaX)) p.scrollTop += ev.deltaY * (ev.deltaMode === 1 ? 16 : 1); }, { passive: true }));
  /* chi arriva con la tastiera su un comando nascosto lo deve vedere: la testata torna intera */
  [hd, tabs].forEach(el => el.addEventListener('focusin', ev => { if (HD.sc > 0 && ev.target.matches(':focus-visible')) { HD.sc = 0; hdApply(); } }));
  addEventListener('resize', hdMeasure); wide.addEventListener('change', hdReset);
  if (window.ResizeObserver) new ResizeObserver(hdMeasure).observe(hd);
  document.fonts?.ready?.then(hdMeasure);
  hdMeasure();
}
/* ---------- fine v34 ---------- */
}
