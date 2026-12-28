// La rete inciampa mentre si apre il sito: l'elenco delle tessere fallisce due volte, le tessere una volta su tre, eventi.json non arriva.
// La cartina deve comparire lo stesso (live.js insiste); per gli eventi si guarda cosa mostra l'app.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://sfuei.github.io/';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  const giro = async (nome, rompi) => { const p = await (await b.newContext({ viewport: { width: 1280, height: 800 }, locale: 'it-IT', timezoneId: 'Europe/Rome' })).newPage(); const n = { idx: 0, tile: 0, buone: 0, ev: 0 }, errs = [];
    p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    await p.route('**/map/index.json', r => { n.idx++; return rompi && n.idx <= 4 ? r.abort('connectionreset') : r.continue(); });   // anche app.js chiede questo file (gli serve solo nel prototipo): quattro cadute bastano a farne prendere almeno due a live.js
    await p.route('**/map/t/**', r => { n.tile++; return rompi && n.tile % 3 === 1 ? (n.tile % 2 ? r.abort('connectionreset') : r.fulfill({ status: 503, body: 'no' })) : r.continue(); });
    await p.route('**/eventi.json', r => { n.ev++; return rompi ? r.abort('connectionreset') : r.continue(); });
    p.on('response', r => { if (/\/map\/t\//.test(r.url()) && r.status() === 200) n.buone++; });
    await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(rompi ? 14000 : 7000); if (await p.isVisible('#introGo').catch(() => false)) { await p.click('#introGo'); await p.waitForTimeout(1200); }
    const conto = (await p.locator('#count').innerText().catch(() => '')).replace(/\s+/g, ' ').trim(); await p.screenshot({ path: '/tmp/t/rete-' + nome + '.png' });
    console.log('     ' + nome + ': elenco chiesto ' + n.idx + ' volte, tessere chieste ' + n.tile + ', arrivate ' + n.buone + ', eventi.json chiesto ' + n.ev + ' volte · conto: «' + conto + '»' + (errs.length ? ' · errori: ' + errs.join(' | ') : ''));
    await p.close(); return { ...n, conto, errs }; };
  const a = await giro('normale', false), z = await giro('inciampo', true);
  ok(a.buone > 0 && a.idx <= 2, 'rete buona: l\'elenco chiesto una volta sola da live.js (più quella di app.js), tessere arrivate');
  ok(z.idx >= 5 && z.buone >= a.buone, 'rete che inciampa: l\'elenco viene richiesto finché arriva e le tessere arrivano tutte (' + z.buone + ' contro ' + a.buone + ')');
  ok(z.errs.every(e => /Failed to fetch/.test(e)) && z.errs.length <= 1, 'nessun errore di pagina, a parte la richiesta dell\'elenco che app.js fa per conto suo e non usa');
  console.log('     senza eventi.json l\'app mostra: «' + z.conto + '» (con: «' + a.conto + '»)');
  await b.close(); })();
