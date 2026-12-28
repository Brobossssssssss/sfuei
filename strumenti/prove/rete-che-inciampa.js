// La rete inciampa mentre si apre il sito: l'elenco delle tessere fallisce due volte, le tessere una volta su tre, eventi.json non arriva.
// La cartina deve comparire lo stesso (live.js insiste) e gli eventi pure (dalla v44.1 app.js riprova e, se proprio non arrivano, lo dice con «riprova»).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://brobossssssssss.github.io/sfuei/';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  const giro = async (nome, rompi) => { const p = await (await b.newContext({ viewport: { width: 1280, height: 800 }, locale: 'it-IT', timezoneId: 'Europe/Rome' })).newPage(); const n = { idx: 0, tile: 0, buone: 0, ev: 0 }, errs = [];
    p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    await p.route('**/map/index.json', r => { n.idx++; return rompi && n.idx <= 2 ? r.abort('connectionreset') : r.continue(); });
    await p.route('**/map/t/**', r => { n.tile++; return rompi && n.tile % 3 === 1 ? (n.tile % 2 ? r.abort('connectionreset') : r.fulfill({ status: 503, body: 'no' })) : r.continue(); });
    await p.route('**/eventi.json', r => { n.ev++; return rompi === 'fermi' || (rompi && n.ev <= 2) ? r.abort('connectionreset') : r.continue(); });
    p.on('response', r => { if (/\/map\/t\//.test(r.url()) && r.status() === 200) n.buone++; });
    await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(rompi ? 14000 : 7000); if (await p.isVisible('#introGo').catch(() => false)) { await p.click('#introGo'); await p.waitForTimeout(1200); }
    const conto = (await p.locator('#count').innerText().catch(() => '')).replace(/\s+/g, ' ').trim(); await p.screenshot({ path: '/tmp/t/rete-' + nome + '.png' });
    console.log('     ' + nome + ': elenco chiesto ' + n.idx + ' volte, tessere chieste ' + n.tile + ', arrivate ' + n.buone + ', eventi.json chiesto ' + n.ev + ' volte · conto: «' + conto + '»' + (errs.length ? ' · errori: ' + errs.join(' | ') : ''));
    let ko = null;
    if (rompi === 'fermi') { ko = { chip: await p.isVisible('#liveKo'), box: await p.isVisible('#liveKoBox') || await p.locator('#liveKoBox').count() > 0 }; rompi = false;   // la rete torna: si tocca «riprova»
      await p.click('#liveKo').catch(() => p.click('#liveKoB')); await p.waitForTimeout(5000); ko.dopo = (await p.locator('#count').innerText().catch(() => '')).replace(/\s+/g, ' ').trim(); ko.via = !(await p.isVisible('#liveKo')); }
    await p.close(); return { ...n, conto, errs, ko }; };
  const a = await giro('normale', false), z = await giro('inciampo', true), f = await giro('eventi-fermi', 'fermi');
  ok(a.buone > 0 && a.idx === 1, 'rete buona: l\'elenco delle tessere chiesto una volta sola, tessere arrivate');
  ok(z.idx >= 3 && z.buone >= a.buone, 'rete che inciampa: l\'elenco viene richiesto finché arriva e le tessere arrivano tutte (' + z.buone + ' contro ' + a.buone + ')');
  ok(z.errs.length === 0 && f.errs.length === 0, 'nessun errore di pagina ' + z.errs.concat(f.errs).join(' | '));
  const num = t => +(t.match(/(\d+)\s*eventi/) || [0, 0])[1];
  ok(num(z.conto) === num(a.conto) && z.ev >= 3, 'eventi.json caduto due volte: l\'app riprova da sola e gli eventi arrivano tutti («' + z.conto + '», chiesto ' + z.ev + ' volte)');
  ok(f.ko && f.ko.chip && f.ko.box && num(f.conto) < num(a.conto), 'eventi.json che non arriva mai: l\'app lo dice, con «riprova» accanto al conto e il riquadro in elenco («' + f.conto + '»)');
  ok(f.ko && num(f.ko.dopo) === num(a.conto) && f.ko.via, 'tornata la rete, «riprova» carica gli eventi e l\'avviso sparisce («' + (f.ko && f.ko.dopo) + '»)');
  await b.close(); })();
