// Prova dal vero della bacheca condivisa: due persone (due browser) sul sito pubblicato.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
const U = 'https://brobossssssssss.github.io/sfuei/';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: proxy, bypass: 'localhost,127.0.0.1' } });
  const open = async () => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome' }); const p = await ctx.newPage();
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(3000); if (await p.isVisible('#introGo')) await p.click('#introGo'); return p; };
  const A = await open(), B = await open();
  const run = (p, fn, arg) => p.evaluate(fn, arg).then(v => ({ v }), e => ({ err: String(e).slice(0, 200) }));
  const T = 'prova-' + Date.now();
  let r = await run(A, () => SFCloud.nick('prova_uno')); ok(!r.err, 'A entra (accesso anonimo) e sceglie il soprannome ' + (r.err || ''));
  r = await run(B, () => SFCloud.nick('prova_due')); ok(!r.err, 'B entra e sceglie il soprannome ' + (r.err || ''));
  const uidA = await A.evaluate(() => SFCloud.uid()), uidB = await B.evaluate(() => SFCloud.uid()); ok(uidA && uidB && uidA !== uidB, 'due identità diverse');
  r = await run(A, t => SFCloud.go(t, true), T); ok(!r.err, 'A: ci vado ' + (r.err || ''));
  r = await run(A, t => SFCloud.go(t, true), T); ok(!r.err, 'A: ci vado due volte non dà errore ' + (r.err || ''));
  r = await run(A, t => SFCloud.say(t, 'messaggio di prova'), T); ok(!r.err, 'A: messaggio in bacheca ' + (r.err || ''));
  const now = Date.now();
  r = await run(A, a => SFCloud.addPin({ kind: 'musica', title: 'PROVA TECNICA, ignorare', descr: 'si cancella subito', place: 'Udine', tag: '#prova', lat: 46.0631, lon: 13.235, starts_at: new Date(a).toISOString(), ends_at: new Date(a + 3600e3).toISOString() }), now);
  ok(!r.err && r.v?.id, 'A: attacca un pin ' + (r.err || '')); const pin = r.v?.id;
  r = await run(A, () => SFCloud.addMark({ body: 'nota di prova, ignorare', lat: 46.07, lon: 13.24 })); ok(!r.err && r.v?.id, 'A: lascia una nota ' + (r.err || '')); const mark = r.v?.id;
  r = await run(B, id => SFCloud.still(id, true), pin); ok(!r.err, 'B: conferma "c\'è ancora" ' + (r.err || ''));
  r = await run(B, id => SFCloud.voteMark(id, 1), mark); ok(!r.err, 'B: vota utile la nota ' + (r.err || ''));
  r = await run(B, id => SFCloud.voteMark(id, -1), mark); ok(!r.err, 'B: cambia voto ' + (r.err || ''));
  r = await run(B, () => SFCloud.votePlace('prova-posto', 1)); ok(!r.err, 'B: vota un posto ' + (r.err || ''));
  r = await run(B, t => SFCloud.report(t, 'segnalazione di prova'), T); ok(!r.err, 'B: manda una segnalazione ' + (r.err || ''));
  r = await run(B, () => SFCloud.pull()); const d = r.v || {};
  ok(!r.err, 'B: legge tutto ' + (r.err || ''));
  ok(d.pins?.some(x => x.id === pin && x.profiles?.nick === 'prova_uno'), 'B vede il pin di A col soprannome');
  ok(d.goings?.some(x => x.target === T && x.who === uidA), 'B vede il "ci vado" di A');
  ok(d.notes?.some(x => x.target === T && x.body === 'messaggio di prova' && x.profiles?.nick === 'prova_uno'), 'B vede il messaggio di A');
  ok(d.marks?.some(x => x.id === mark), 'B vede la nota di A');
  ok(d.mark_votes?.some(x => x.mark === mark && x.who === uidB && x.v === -1), 'il voto di B è uno solo ed è quello cambiato');
  ok(d.stills?.some(x => x.pin === pin && x.who === uidB && x.yes), 'la conferma di B c\'è');
  // B non può toccare le cose di A
  await run(B, id => SFCloud.delPin(id), pin); await run(B, id => SFCloud.delMark(id), mark);
  r = await run(B, () => SFCloud.pull()); ok(r.v?.pins?.some(x => x.id === pin) && r.v?.marks?.some(x => x.id === mark), 'B non riesce a staccare pin e nota di A');
  // l'app di B mostra il pin di A dopo la sincronizzazione
  await B.reload(); await B.waitForTimeout(6000); await B.fill('#q', 'PROVA TECNICA'); await B.waitForTimeout(1500);
  const txt = await B.locator('body').innerText(); ok(/PROVA TECNICA/i.test(txt.replace(/^.*?Cerca/s, '')), 'nell\'app di B il pin di A si trova con la ricerca'); await B.screenshot({ path: '/tmp/t/e2e-B.png' });
  // pulizia
  r = await run(B, async a => { await SFCloud.voteMark(a.mark, 0); await SFCloud.votePlace('prova-posto', 0); }, { mark }); ok(!r.err, 'B: toglie i suoi voti ' + (r.err || ''));
  r = await run(A, async a => { await SFCloud.go(a.T, false); await SFCloud.delPin(a.pin); await SFCloud.delMark(a.mark); }, { T, pin, mark }); ok(!r.err, 'A: toglie ci vado, pin e nota ' + (r.err || ''));
  // toglie anche il messaggio di prova di A (l'app non ha ancora un comando per farlo)
  r = await run(A, async t => { const s = JSON.parse(localStorage.getItem('sfuei.session')); const x = await fetch(SF_CFG.url + '/rest/v1/notes?target=eq.' + t, { method: 'DELETE', headers: { apikey: SF_CFG.key, Authorization: 'Bearer ' + s.access_token } }); return x.status; }, T); ok(r.v === 204, 'A: toglie il suo messaggio (' + (r.v || r.err) + ')');
  r = await run(A, () => SFCloud.pull()); ok(!r.v?.notes?.some(x => x.target === T) && !r.v?.pins?.some(x => x.id === pin) && !r.v?.marks?.some(x => x.id === mark) && !r.v?.goings?.some(x => x.target === T), 'pulizia riuscita (resta solo la segnalazione di prova)');
  console.log('uid A', uidA, 'uid B', uidB, 'target', T);
  await b.close();
})();
