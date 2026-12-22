// Prova da utente di "Attacca": un pin e una nota creati dalle schermate dell'app, visti da un secondo telefono, poi staccati.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
const U = 'https://brobossssssssss.github.io/sfuei/';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: proxy, bypass: 'localhost,127.0.0.1' } });
  const open = async nick => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome' }); const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(String(e).slice(0, 160))); p.on('console', m => { if (m.type() === 'warning' && !/GL Driver/.test(m.text())) p.errs.push(m.text().slice(0, 160)); });
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    if (nick) await p.addInitScript(n => { try { localStorage.setItem('sfuei.nick', JSON.stringify(n)); } catch {} }, nick);
    await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(5000); if (await p.isVisible('#introGo')) { await p.click('#introGo'); await p.waitForTimeout(1500); } return p; };
  const toast = async p => (await p.locator('#toast').innerText()).trim();
  const A = await open('prova_ui');
  try {
  await A.click('#add'); await A.click('#addMenu [data-m="pin"]'); await A.waitForTimeout(600); await A.click('#placeOk'); await A.waitForTimeout(600);
  ok(await A.isVisible('#nt'), 'A: il modulo "Attacca un pin" si apre');
  await A.fill('#nt', 'PROVA TECNICA ignorare'); await A.fill('#np', 'Piazza di prova'); await A.fill('#nh', 'prova'); await A.click('#f button[type=submit]'); await A.waitForTimeout(3500);
  console.log('     avviso:', await toast(A));
  let d = await A.evaluate(() => SFCloud.pull()); const uid = await A.evaluate(() => SFCloud.uid());
  let pin = d.pins.find(x => x.title === 'PROVA TECNICA ignorare' && x.author === uid);
  ok(!!pin, 'A: il pin è arrivato su Supabase ' + (pin ? `(${pin.kind}, ${pin.place}, ${pin.tag}, fino a ${pin.ends_at})` : ''));
  if (await A.isVisible('#x')) await A.click('#x'); else await A.keyboard.press('Escape'); await A.waitForTimeout(800);
  await A.click('#add'); await A.click('#addMenu [data-m="note"]'); await A.waitForTimeout(600); await A.click('#placeOk'); await A.waitForTimeout(600);
  ok(await A.isVisible('#mt'), 'A: il modulo della nota si apre');
  await A.fill('#mt', 'nota di prova tecnica, ignorare'); await A.click('#mf button[type=submit]'); await A.waitForTimeout(3500);
  console.log('     avviso:', await toast(A));
  d = await A.evaluate(() => SFCloud.pull()); let mark = d.marks.find(x => x.body === 'nota di prova tecnica, ignorare' && x.author === uid);
  ok(!!mark, 'A: la nota è arrivata su Supabase');
  } catch (e) { ok(false, 'interrotta: ' + String(e).slice(0, 200)); }
  let d = await A.evaluate(() => SFCloud.pull()); const uid = await A.evaluate(() => SFCloud.uid()); const pin = d.pins.find(x => x.author === uid), mark = d.marks.find(x => x.author === uid);
  const B = await open(); await B.fill('#q', 'PROVA TECNICA'); await B.waitForTimeout(1500);
  const tb = await B.locator('#side, #panel').first().innerText(); ok(/PROVA TECNICA ignorare/.test(tb), 'B: trova il pin di A nell\'app');
  await B.screenshot({ path: '/tmp/t/ui2-B.png' });
  // pulizia dalle schermate non serve: basta il collegamento
  if (pin) await A.evaluate(id => SFCloud.delPin(id), pin.id); if (mark) await A.evaluate(id => SFCloud.delMark(id), mark.id);
  d = await A.evaluate(() => SFCloud.pull()); ok(!d.pins.some(x => x.author === uid) && !d.marks.some(x => x.author === uid), 'pulizia: pin e nota di prova staccati');
  console.log('avvisi A:', A.errs.join(' ; ') || 'nessuno', '| avvisi B:', B.errs.join(' ; ') || 'nessuno');
  await b.close();
})();
