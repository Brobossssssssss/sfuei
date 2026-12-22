// Prova da utente della v29: voto a un posto, Segnala, foto sul pin. Pulisce sempre.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
const U = 'https://brobossssssssss.github.io/sfuei/', PLACE = 'ud-castello';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: proxy, bypass: 'localhost,127.0.0.1' } });
  const open = async (nick, hash = '') => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome' }); const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(String(e).slice(0, 160))); p.on('console', m => { if (m.type() === 'warning' && !/GL Driver/.test(m.text())) p.errs.push(m.text().slice(0, 200)); });
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    if (nick) await p.addInitScript(n => { try { localStorage.setItem('sfuei.nick', JSON.stringify(n)); } catch {} }, nick);
    await p.goto(U + hash, { waitUntil: 'load' }); await p.waitForTimeout(6000); if (await p.isVisible('#introGo')) { await p.click('#introGo'); await p.waitForTimeout(1500); } return p; };
  const toast = async p => (await p.locator('#toast').innerText()).trim();
  const A = await open('prova_ui', '#' + PLACE); let uid, photoOn = false;
  try {
    ok(await A.isVisible('#pv'), 'A: la scheda del posto si apre col link e ha il voto');
    await A.click('#pv [data-v="1"]'); await A.waitForTimeout(3000); uid = await A.evaluate(() => SFCloud.uid());
    let v = await A.evaluate(() => SFCloud.placeVotes());
    ok(v.some(x => x.place === PLACE && x.who === uid && x.v === 1), 'A: "Vale la visita" è arrivato su Supabase');
    const B = await open(null, '#' + PLACE); const tb = await B.locator('#pv').innerText(); console.log('     B legge:', JSON.stringify(tb.split('\n').pop()));
    ok(/1/.test(tb.split('\n').pop()), 'B: vede il voto di A nel conto'); await B.context().close();
    await A.click('#pv [data-v="-1"]'); await A.waitForTimeout(2500); v = await A.evaluate(() => SFCloud.placeVotes());
    ok(v.filter(x => x.place === PLACE && x.who === uid).length === 1 && v.find(x => x.who === uid).v === -1, 'A: cambia idea, resta un voto solo');
    await A.click('#pv [data-v="-1"]'); await A.waitForTimeout(2500); v = await A.evaluate(() => SFCloud.placeVotes());
    ok(!v.some(x => x.who === uid), 'A: ritocca lo stesso voto e il voto si toglie');
    await A.click('#rep'); await A.waitForTimeout(500); await A.click('#rf button[type=submit]'); ok(await A.isVisible('#rErr'), 'Segnala: senza motivo non parte');
    await A.click('#rw [data-i="1"]'); await A.fill('#rb', 'prova tecnica, ignorare'); await A.click('#rf button[type=submit]'); await A.waitForTimeout(2500);
    ok(/inviata/i.test(await toast(A)), 'Segnala: inviata (' + await toast(A) + ')');
    if (await A.isVisible('#x')) { await A.click('#x'); await A.waitForTimeout(500); } if (await A.isVisible('#x')) { await A.click('#x'); await A.waitForTimeout(500); }
    await A.click('#add'); await A.click('#addMenu [data-m="pin"]'); await A.waitForTimeout(600); await A.click('#placeOk'); await A.waitForTimeout(700);
    await A.fill('#nt', 'PROVA TECNICA foto'); await A.click('#nmore summary'); await A.waitForTimeout(400);
    await A.locator('#phBox input[type=file]').last().setInputFiles(__dirname + '/prova.jpg'); await A.waitForTimeout(2500);
    ok(await A.isVisible('#phX'), 'foto scelta e ridotta nel modulo'); await A.click('#f button[type=submit]'); await A.waitForTimeout(6000);
    console.log('     avviso:', await toast(A));
    const d = await A.evaluate(() => SFCloud.pull()); const pin = d.pins.find(x => x.author === uid && x.title === 'PROVA TECNICA foto');
    ok(!!pin, 'pin arrivato su Supabase' + (pin?.photo ? ' con foto ' + pin.photo : ' SENZA foto (schema non ancora rieseguito)'));
    if (pin?.photo) { photoOn = true; const r = await A.request.get(await A.evaluate(p => SFCloud.photoUrl(p), pin.photo)); ok(r.status() === 200 && /jpeg/.test(r.headers()['content-type']), 'la foto si scarica dall\'indirizzo pubblico (' + r.status() + ', ' + (await r.body()).length + ' byte)');
      const C = await open(null, ''); await C.fill('#q', 'PROVA TECNICA foto'); await C.waitForTimeout(2000); ok(await C.locator('img[src*="pin-foto"]').count() > 0, 'un altro telefono vede la foto del pin'); await C.screenshot({ path: '/tmp/t/ui4-foto.png' }); await C.context().close(); }
  } catch (e) { ok(false, 'interrotta: ' + String(e).slice(0, 300)); }
  uid ||= await A.evaluate(() => SFCloud.uid());
  const d = await A.evaluate(() => SFCloud.pull()); for (const x of d.pins.filter(x => x.author === uid)) await A.evaluate(x => SFCloud.delPin(x.id, x.photo), x);
  await A.evaluate(p => SFCloud.votePlace(p, 0), PLACE); await A.waitForTimeout(1500);
  const d2 = await A.evaluate(() => SFCloud.pull()), v2 = await A.evaluate(() => SFCloud.placeVotes()); ok(!d2.pins.some(x => x.author === uid) && !v2.some(x => x.who === uid), 'pulizia: pin e voto di prova tolti');
  console.log('foto attive:', photoOn, '| avvisi A:', A.errs.join(' ; ') || 'nessuno');
  await b.close();
})();
