// Prova dell'app vera da utente: soprannome, "ci vado" e messaggio dalla scheda di un evento; un secondo telefono li vede.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
const U = 'https://brobossssssssss.github.io/sfuei/', EV = 'e3';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: proxy, bypass: 'localhost,127.0.0.1' } });
  const open = async () => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome' }); const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(String(e).slice(0, 160))); p.on('console', m => { if (m.type() === 'warning' && !/GL Driver/.test(m.text())) p.errs.push(m.text().slice(0, 160)); });
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    await p.goto(U + '#' + EV, { waitUntil: 'load' }); await p.waitForTimeout(5000); if (await p.isVisible('#introGo')) { await p.click('#introGo'); await p.waitForTimeout(1500); } return p; };
  const toast = async p => (await p.locator('#toast').innerText()).trim();
  const A = await open();
  ok(await A.isVisible('#go'), 'A: la scheda dell\'evento si apre col link');
  await A.click('#go'); await A.waitForTimeout(800);
  ok(await A.isVisible('#nick'), 'A: senza soprannome "Ci vado" porta al profilo (' + await toast(A) + ')');
  await A.fill('#nick', 'prova_ui'); await A.press('#nick', 'Enter'); await A.waitForTimeout(2500);
  await A.goto(U + '#' + EV); await A.reload(); await A.waitForTimeout(5000);
  const before = (await A.locator('#sheetWrap').innerText());
  await A.click('#go'); await A.waitForTimeout(3000);
  const uid = await A.evaluate(() => SFCloud.uid());
  let d = await A.evaluate(() => SFCloud.pull());
  ok(d.goings.some(g => g.target === 'e3' && g.who === uid), 'A: "Ci vado" è arrivato su Supabase');
  await A.fill('#sayT', 'prova tecnica, ignorare'); await A.press('#sayT', 'Enter'); await A.waitForTimeout(3000);
  d = await A.evaluate(() => SFCloud.pull());
  ok(d.notes.some(n => n.target === 'e3' && n.body === 'prova tecnica, ignorare' && n.profiles?.nick === 'prova_ui'), 'A: il messaggio è arrivato su Supabase');
  await A.screenshot({ path: '/tmp/t/ui-A.png' });
  const B = await open(); const tb = await B.locator('#sheetWrap').innerText();
  ok(/prova tecnica, ignorare/.test(tb) && /prova_ui/.test(tb), 'B: apre lo stesso evento e legge il messaggio di A col soprannome');
  ok(/\b1\b/.test(tb), 'B: vede che una persona ci va'); await B.screenshot({ path: '/tmp/t/ui-B.png', fullPage: false });
  // pulizia
  await A.click('#go'); await A.waitForTimeout(2500);
  const st = await A.evaluate(async () => { const s = JSON.parse(localStorage.getItem('sfuei.session')); return (await fetch(SF_CFG.url + '/rest/v1/notes?target=eq.e3&author=eq.' + s.uid, { method: 'DELETE', headers: { apikey: SF_CFG.key, Authorization: 'Bearer ' + s.access_token } })).status; });
  d = await A.evaluate(() => SFCloud.pull());
  ok(st === 204 && !d.goings.some(g => g.target === 'e3') && !d.notes.some(n => n.target === 'e3'), 'pulizia: tolti "ci vado" e messaggio di prova');
  console.log('avvisi A:', A.errs.join(' ; ') || 'nessuno', '| avvisi B:', B.errs.join(' ; ') || 'nessuno');
  await b.close();
})();
