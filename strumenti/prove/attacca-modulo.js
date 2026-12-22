// Prova da utente del modulo "Attacca un pin" (v27): senza e con "Altro, se vuoi". Pulisce sempre.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
const U = 'https://brobossssssssss.github.io/sfuei/';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: proxy, bypass: 'localhost,127.0.0.1' } });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome' }); const A = await ctx.newPage(); const errs = [];
  A.on('pageerror', e => errs.push(String(e).slice(0, 160))); A.on('console', m => { if (m.type() === 'warning' && !/GL Driver/.test(m.text())) errs.push(m.text().slice(0, 160)); });
  await A.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
  await A.addInitScript(() => { try { localStorage.setItem('sfuei.nick', JSON.stringify('prova_ui')); } catch {} });
  await A.goto(U, { waitUntil: 'load' }); await A.waitForTimeout(5000); if (await A.isVisible('#introGo')) { await A.click('#introGo'); await A.waitForTimeout(1500); }
  console.log('     versione online con "Altro, se vuoi":', (await (await A.request.get(U + 'app.js')).text()).includes('Altro, se vuoi'));
  const toast = async () => (await A.locator('#toast').innerText()).trim();
  const form = async () => { if (await A.isVisible('#x')) { await A.click('#x'); await A.waitForTimeout(600); } await A.click('#add'); await A.click('#addMenu [data-m="pin"]'); await A.waitForTimeout(600); await A.click('#placeOk'); await A.waitForTimeout(700); };
  try {
    await form(); await A.fill('#nt', 'PROVA TECNICA uno'); await A.screenshot({ path: '/tmp/t/ui3-form.png' }); await A.click('#f button[type=submit]'); await A.waitForTimeout(3500);
    console.log('     avviso:', await toast());
    await form(); await A.fill('#nt', 'PROVA TECNICA due'); await A.click('#nmore summary'); await A.waitForTimeout(400);
    await A.fill('#np', 'Piazza di prova, via Finta 1'); await A.fill('#nh', 'Prova Due'); await A.fill('#nx', 'dettagli di prova'); await A.click('#nd button:last-child'); await A.click('#nc [data-c="musica"]');
    await A.screenshot({ path: '/tmp/t/ui3-altro.png', fullPage: false }); await A.click('#f button[type=submit]'); await A.waitForTimeout(3500);
    console.log('     avviso:', await toast());
  } catch (e) { ok(false, 'interrotta: ' + String(e).slice(0, 300)); }
  const uid = await A.evaluate(() => SFCloud.uid()); let d = await A.evaluate(() => SFCloud.pull()); const mine = d.pins.filter(x => x.author === uid);
  const p1 = mine.find(x => x.title === 'PROVA TECNICA uno'), p2 = mine.find(x => x.title === 'PROVA TECNICA due');
  ok(!!p1, 'pin senza "Altro" arrivato su Supabase ' + (p1 ? JSON.stringify({ kind: p1.kind, place: p1.place, tag: p1.tag, descr: p1.descr, ore: (new Date(p1.ends_at) - new Date(p1.starts_at)) / 3600e3 }) : ''));
  ok(!!p2, 'pin con "Altro" arrivato su Supabase ' + (p2 ? JSON.stringify({ kind: p2.kind, place: p2.place, tag: p2.tag, descr: p2.descr, ore: (new Date(p2.ends_at) - new Date(p2.starts_at)) / 3600e3 }) : ''));
  for (const x of mine) await A.evaluate(id => SFCloud.delPin(id), x.id);
  d = await A.evaluate(() => SFCloud.pull()); ok(!d.pins.some(x => x.author === uid), 'pulizia: pin di prova staccati');
  console.log('avvisi:', errs.join(' ; ') || 'nessuno');
  await b.close();
})();
