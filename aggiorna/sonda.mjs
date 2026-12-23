#!/usr/bin/env node
/* Prova se un sito si lascia leggere dai server di GitHub, prima di aggiungerlo a fonti.json.
   Legge gli indirizzi da sonda.txt (uno per riga, # = commento) e stampa per ognuno risposta, tipo e un riassunto.
   Non scrive niente nel sito. Uso: node aggiorna/sonda.mjs   (oppure dal workflow, avvio a mano con "sonda" acceso) */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const QUI = path.dirname(fileURLToPath(import.meta.url));
const righe = (await readFile(path.join(QUI, 'sonda.txt'), 'utf8')).split('\n').map(r => r.trim()).filter(r => r && !r.startsWith('#'));
const corto = (s, n = 260) => String(s).replace(/\s+/g, ' ').slice(0, n);
/* Una riga può chiedere dei pezzi di pagina: indirizzo | segno:quanti | segno:quanti  => parte-di-un-link | segno:quanti
   Stampa "quanti" caratteri da ogni segno; con => segue il primo link che contiene quella parte e stampa i suoi pezzi. */
const pezzi = (html, segni) => segni.map(x => { const [segno, n = 800] = x.split(':'), i = html.indexOf(segno); return `\n    [${segno}] ` + (i < 0 ? 'non trovato' : corto(html.slice(i, i + +n), +n)); }).join('');
for (const riga of righe) {
  const [prima, dopo] = riga.split('=>').map(x => x.trim()), [url, ...segni] = prima.split(' | ').map(x => x.trim());
  let esito;
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'aggiorna-eventi/1.0', Accept: 'application/json, text/html;q=0.8' }, redirect: 'follow', signal: AbortSignal.timeout(25000) });
    const tipo = r.headers.get('content-type') || '', testo = await r.text();
    esito = `${r.status} · ${tipo.split(';')[0]} · ${testo.length} caratteri${r.url !== url ? ' · finisce su ' + r.url : ''}\n    `;
    if (/json/.test(tipo)) {
      try {
        const j = JSON.parse(testo);
        if (j.namespaces) esito += 'WordPress, spazi: ' + j.namespaces.join(', ') + ' · tipi di contenuto con eventi: ' + Object.keys(j.routes || {}).filter(k => /event|spettacol|calend|program|appuntament|stagion/i.test(k) && !/\(\?P/.test(k)).slice(0, 12).join(' ');
        else if (Array.isArray(j.events)) { const e = j.events[0] || {}; esito += `calendario tribe: total ${j.total}, pagine ${j.total_pages}; primo: ${corto(e.start_date + ' → ' + e.end_date + ' | ' + e.title + ' | sala ' + JSON.stringify(e.venue) + ' | costo ' + JSON.stringify(e.cost), 1400)}`; }
        else if (Array.isArray(j)) esito += `elenco di ${j.length}; chiavi del primo: ${Object.keys(j[0] || {}).join(', ')}\n    primo: ${corto(JSON.stringify(j[0]), 700)}`;
        else esito += 'oggetto con chiavi: ' + Object.keys(j).join(', ') + '\n    ' + corto(JSON.stringify(j), 700);
      } catch { esito += 'JSON non leggibile: ' + corto(testo); }
    } else {
      const titolo = /<title[^>]*>([^<]*)/i.exec(testo)?.[1] || '';
      const ld = [...testo.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
      const tipi = ld.flatMap(x => [...x.matchAll(/"@type"\s*:\s*"([^"]+)"/g)].map(m => m[1]));
      esito += `pagina "${corto(titolo, 80)}" · dati strutturati: ${tipi.length ? [...new Set(tipi)].join(', ') : 'nessuno'} · wp-json: ${/wp-json/.test(testo) ? 'sì' : 'no'} · tribe: ${/tribe-events|tribe_events/.test(testo) ? 'sì' : 'no'} · feed: ${[...testo.matchAll(/<link[^>]+type="application\/(?:rss\+xml|atom\+xml|json)"[^>]*href="([^"]+)"/gi)].map(m => m[1]).slice(0, 3).join(' ') || 'nessuno'} · ics: ${/\.ics|ical/i.test(testo) ? 'sì' : 'no'}`;
      const api = [...new Set([...testo.matchAll(/["'](\/?(?:api|rest|graphql|_next\/data)[^"' ]{0,80})["']/gi)].map(m => m[1]))].slice(0, 6);
      if (api.length) esito += '\n    indirizzi tipo api nella pagina: ' + api.join(' ');
      if (segni.length) esito += pezzi(testo, segni);
      if (dopo) { const [parte, ...altri] = dopo.split(' | ').map(x => x.trim()), m = new RegExp('href="([^"]*' + parte + '[^"]*)"').exec(testo);
        if (!m) esito += '\n    nessun link con ' + parte;
        else { const u = new URL(m[1].replace(/&amp;/g, '&'), r.url).href, r2 = await fetch(u, { headers: { 'User-Agent': 'aggiorna-eventi/1.0', Accept: 'text/html' }, signal: AbortSignal.timeout(25000) }); esito += `\n    segue ${u} · ${r2.status}` + pezzi(await r2.text(), altri); } }
    }
  } catch (err) { esito = 'NON RISPONDE: ' + (err.cause?.code || err.name || '') + ' ' + corto(err.message, 120); }
  console.log(`\n== ${url}\n    ${esito}`);
  await new Promise(r => setTimeout(r, 800));
}
