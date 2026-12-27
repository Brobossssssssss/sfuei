// Giro completo da utente nuovo (nessun soprannome), telefono A e telefono B. Pulisce sempre.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
const U = process.env.SITO || 'https://brobossssssssss.github.io/sfuei/';
const VP = process.env.PC ? { viewport: { width: 1440, height: 900 } } : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const T = 'PROVA TECNICA giro', OUT = process.env.OUT || '/tmp/t/g';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: proxy, bypass: 'localhost,127.0.0.1' } });
  const errs = [], net = [];
  const nuovo = async nome => { const ctx = await b.newContext({ ...VP, locale: 'it-IT', timezoneId: 'Europe/Rome' }); const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(nome + ' ERR ' + String(e).slice(0, 200))); p.on('console', m => { if (m.type() !== 'log' && !/GL Driver/.test(m.text())) errs.push(nome + ' ' + m.type() + ' ' + m.text().slice(0, 200)); });
    p.on('response', async r => { if (/supabase/.test(r.url()) && r.status() >= 400) net.push(nome + ' ' + r.request().method() + ' ' + r.url().replace(/^https:\/\/[^/]+/, '').slice(0, 70) + ' -> ' + r.status() + ' ' + (await r.text().catch(() => '')).slice(0, 160)); });
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(5000); if (await p.isVisible('#introGo')) { await p.click('#introGo'); await p.waitForTimeout(1500); } return p; };
  const toast = async p => (await p.locator('#toast').innerText().catch(() => '')).trim();
  const miei = p => p.locator('.mk .sf-pin.is-user').count();
  const qui = async (p, campo) => { for (let i = 0; i < 4; i++) { await p.waitForTimeout(2300); if (await p.isVisible(campo)) return i; await p.click('#placeOk').catch(() => {}); await p.waitForTimeout(700); if (await p.isVisible(campo)) return i + 1; } return -1; };
  const A = await nuovo('A'); let B = null;
  try {
    // 1 · attacca un pin senza avere un soprannome
    await A.click('#add'); await A.waitForTimeout(300); await A.click('#addMenu [data-m="pin"]'); const nq = await qui(A, '#nt'); ok(nq > 0, 'scelta del posto: modulo aperto dopo ' + nq + ' «Qui»');
    await A.waitForTimeout(5500); const via = (await A.locator('#doveT').innerText().catch(() => '')).trim(); ok(via.length > 3, 'indirizzo scritto da solo nel modulo: «' + via + '»'); console.log('     via trovata da Nominatim:', /,/.test(via) && !/^vicino a/i.test(via));
    await A.fill('#nt', T); await A.click('#f button[type=submit]'); await A.waitForTimeout(900);
    ok(await A.isVisible('#nickQ'), 'senza soprannome: compare la domanda "Come ti chiami?"'); ok(await A.isVisible('#nt') && (await A.inputValue('#nt')) === T, 'il modulo scritto resta lì sotto, col titolo');
    await A.screenshot({ path: OUT + '1-domanda.png' });
    await A.click('.nick-ask button[type=submit]'); await A.waitForTimeout(300);
    if (await A.isVisible('#nickQ')) { ok(await A.isVisible('#nickQErr'), 'soprannome vuoto: avviso, la domanda resta'); await A.fill('#nickQ', 'prova_giro'); await A.press('#nickQ', 'Enter'); }
    await A.waitForTimeout(3500); ok(!(await A.isVisible('#nickQ')), 'domanda chiusa dopo il salvataggio'); console.log('     avviso:', JSON.stringify(await toast(A)));
    ok(/Attaccato/.test(await toast(A)), 'il pin si attacca da solo dopo il soprannome');
    await A.screenshot({ path: OUT + '2-attaccato.png' });
    ok(await A.locator('.sf-pin__title', { hasText: T }).count() === 1, 'scheda aperta e pin con il suo titolo sulla mappa');
    await A.click('#x'); await A.waitForTimeout(900); await A.screenshot({ path: OUT + '3-chiusa.png' });
    ok(await miei(A) === 1, 'scheda chiusa: il pin resta da solo sulla mappa (' + await miei(A) + ')');
    await A.waitForTimeout(23000); ok(await miei(A) === 1, 'dopo 23 secondi (aggiornamento dal server): ancora lì');
    await A.reload({ waitUntil: 'load' }); await A.waitForTimeout(8000); if (await A.isVisible('#introGo')) await A.click('#introGo').catch(() => {}); await A.waitForTimeout(3500);
    await A.screenshot({ path: OUT + '4-ricaricata.png' }); ok(await miei(A) === 1, 'pagina ricaricata: ancora lì');
    { const d0 = await A.evaluate(() => SFCloud.pull()), mio = d0.pins.find(x => x.title === 'PROVA TECNICA giro'); ok(!!mio && !!(mio.address || mio.place), 'sul server il pin ha posto e via: ' + JSON.stringify(mio && { place: mio.place, address: mio.address })); }
    // 2 · un secondo telefono lo vede
    B = await nuovo('B'); await B.waitForTimeout(2000);
    const dB = await B.evaluate(() => SFCloud.pull()); ok(dB.pins.some(x => x.title === 'PROVA TECNICA giro'), 'il secondo telefono riceve il pin dal server');
    await B.screenshot({ path: OUT + '5-secondo.png' });
    if (!process.env.PC) { await B.click('[data-v="list"]').catch(() => {}); await B.waitForTimeout(800); }
    ok(await B.getByText(T).count() > 0, 'il secondo telefono lo trova in elenco');
    // 3 · il secondo telefono (senza soprannome) apre il pin e dice "Ci vado"
    await B.getByText(T).first().click(); await B.waitForTimeout(1500); await B.screenshot({ path: OUT + '6-scheda-B.png' });
    if (await B.isVisible('#go')) { await B.click('#go'); await B.waitForTimeout(700); ok(await B.isVisible('#nickQ'), 'Ci vado senza soprannome: compare la domanda, la scheda resta');
      await B.fill('#nickQ', 'prova_due'); await B.click('.nick-ask button[type=submit]'); await B.waitForTimeout(2500);
      let d2, uB; for (let i = 0; i < 6; i++) { d2 = await B.evaluate(() => SFCloud.pull()); uB = await B.evaluate(() => SFCloud.uid()); if (d2.goings.some(g => g.who === uB)) break; await B.waitForTimeout(1500); }
      ok(d2.goings.some(g => g.who === uB), '"Ci vado" arrivato sul server dopo il soprannome, senza toccare di nuovo'); await B.screenshot({ path: OUT + '7-civado-B.png' });
      await B.fill('#sayT', 'giro di prova, ignorare'); await B.press('#sayT', 'Enter'); await B.waitForTimeout(2500);
      const d3 = await B.evaluate(() => SFCloud.pull()); ok(d3.notes.some(n => n.body === 'giro di prova, ignorare'), 'messaggio in bacheca arrivato');
    } else ok(false, 'nella scheda del pin non trovo "Ci vado"');
    // 4 · una nota da utente nuovo? A ha già il soprannome: la lascia e resta
    if (await A.isVisible('#x')) await A.click('#x');
    await A.click('#add'); await A.waitForTimeout(300); await A.click('#addMenu [data-m="note"]'); await qui(A, '#mt');
    await A.fill('#mt', 'giro di prova nota'); await A.click('#mf button[type=submit]'); await A.waitForTimeout(3000);
    const d4 = await A.evaluate(() => SFCloud.pull()), uA = await A.evaluate(() => SFCloud.uid()); ok(d4.marks.some(m => m.author === uA), 'nota arrivata sul server'); await A.screenshot({ path: OUT + '8-nota.png' });
  } catch (e) { ok(false, 'interrotta: ' + String(e).slice(0, 400)); await A.screenshot({ path: OUT + '-err.png' }).catch(() => {}); if (B) await B.screenshot({ path: OUT + '-errB.png' }).catch(() => {}); }
  // pulizia
  for (const p of [B, A]) { if (!p) continue; try { const r = await p.evaluate(async () => { const uid = SFCloud.uid(); if (!uid) return 'nessuna sessione'; const c = window.SF_CFG, s = JSON.parse(localStorage.getItem('sfuei.session'));
      const del = q => fetch(c.url + '/rest/v1/' + q, { method: 'DELETE', headers: { apikey: c.key, Authorization: 'Bearer ' + s.access_token } }).then(r => r.status);
      return [await del('goings?who=eq.' + uid), await del('notes?author=eq.' + uid), await del('marks?author=eq.' + uid), await del('pins?author=eq.' + uid)].join(','); }); console.log('     pulizia:', r); } catch (e) { ok(false, 'pulizia: ' + String(e).slice(0, 200)); } }
  const fin = await A.evaluate(() => SFCloud.pull()); ok(!fin.pins.some(x => /PROVA TECNICA giro/.test(x.title)) && !fin.notes.some(n => /giro di prova/.test(n.body)) && !fin.marks.some(m => /giro di prova/.test(m.body)), 'pulizia: niente di prova rimasto');
  console.log('rete:', net.join('\n      ') || 'nessun errore'); console.log('avvisi:', errs.join(' ; ') || 'nessuno');
  await b.close();
})();
