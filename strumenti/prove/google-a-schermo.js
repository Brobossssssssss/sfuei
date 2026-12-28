// v41-v43 a schermo con il cloud.js vero: pulsanti "Entra con Google", ritorno, riquadro del Profilo, foto, uscita, installazione, spinta.
// Google non si attraversa: il ritorno si simula con gettoni veri di un ospite anonimo; "dentro" = la risposta di /auth/v1/user
// viene ritoccata (is_anonymous false, nome ed email finti). Il server resta quello vero: a un finto "dentro" rifiuta le foto,
// e così si prova anche cosa fa l'app quando una foto non passa. Pulisce i pin che attacca. PC=1 per lo schermo grande.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
const U = process.env.SITO || 'https://brobossssssssss.github.io/sfuei/';
const PC = !!process.env.PC, OUT = process.env.OUT || '/tmp/t/v41-';
const VP = PC ? { viewport: { width: 1440, height: 900 } } : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const T = 'PROVA TECNICA v41', FOTO = process.env.FOTO || __dirname + '/prova.jpg';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: proxy, bypass: 'localhost,127.0.0.1' } });
  const errs = [], net = []; let finto = false;
  const ctx = await b.newContext({ ...VP, locale: 'it-IT', timezoneId: 'Europe/Rome' }); const p = await ctx.newPage();
  p.on('pageerror', e => errs.push('ERR ' + String(e).slice(0, 200)));
  p.on('response', async r => { if (/supabase/.test(r.url()) && r.status() >= 400) net.push(r.request().method() + ' ' + r.url().replace(/^https:\/\/[^/]+/, '').slice(0, 60) + ' -> ' + r.status() + ' ' + (await r.text().catch(() => '')).slice(0, 120)); });
  await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
  const visti = []; p.on('request', q => { if (q.isNavigationRequest() && /^https:\/\/accounts\.google\.com\//.test(q.url())) visti.push(q.url()); });
  await p.route('https://accounts.google.com/**', r => r.fulfill({ contentType: 'text/html', body: '<title>google finto</title>qui ci sarebbe Google' }));
  await p.route('**/auth/v1/user', async r => { if (!finto || r.request().method() !== 'GET') return r.continue();
    const a = await r.fetch(), j = await a.json(); j.is_anonymous = false; j.email = 'prova@example.com'; j.user_metadata = { ...(j.user_metadata || {}), full_name: 'Prova Finta' }; r.fulfill({ response: a, json: j }); });
  const apri = async (coda = '', aspetta = 4500) => { await p.goto(U + coda, { waitUntil: 'load' }); await p.waitForTimeout(aspetta); };
  const intro = async () => { if (await p.isVisible('#introGo').catch(() => false)) { await p.click('#introGo'); await p.waitForTimeout(1200); } };
  const toast = async () => (await p.locator('#toast').innerText().catch(() => '')).trim();
  const profilo = async () => { await p.click('[data-v="me"]'); await p.waitForTimeout(700); };
  const qui = async campo => { for (let i = 0; i < 4; i++) { await p.waitForTimeout(2300); if (await p.isVisible(campo)) return i; await p.click('#placeOk').catch(() => {}); await p.waitForTimeout(700); if (await p.isVisible(campo)) return i + 1; } return -1; };
  const ospite = () => p.evaluate(async () => { const c = window.SF_CFG; const r = await fetch(c.url + '/auth/v1/signup', { method: 'POST', headers: { apikey: c.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ data: {} }) }); return r.json(); });
  const coda = s => '#access_token=' + s.access_token + '&expires_at=' + s.expires_at + '&expires_in=' + s.expires_in + '&refresh_token=' + s.refresh_token + '&token_type=bearer';
  let s = null;   // i gettoni dell'ospite usato per il ritorno: servono alla pulizia anche dopo «Esci»
  const pulisci = () => p.evaluate(async ([t, tok]) => { const c = window.SF_CFG; if (!tok) return 'nessun gettone';
    const r = await fetch(c.url + '/rest/v1/pins?title=eq.' + encodeURIComponent(t), { method: 'DELETE', headers: { apikey: c.key, Authorization: 'Bearer ' + tok, Prefer: 'return=representation' } }); return r.status + ' ' + (await r.text()).length; }, [T, s && s.access_token]);
  try {
    // 1 · ospite: Profilo
    await apri(); await intro(); await profilo();
    ok(await p.isVisible('#acc') && await p.isVisible('#accIn') && await p.isVisible('#accFace') && !(await p.isVisible('#avIn')) && !(await p.isVisible('#accOut')), 'ospite, Profilo: riquadro con «Entra con Google», niente foto profilo né «Esci»');
    const st0 = await p.evaluate(() => SFInstall.state()); ok(st0 === 'manual' ? await p.isVisible('#inst') : true, 'Profilo: riquadro «Metti sfuei sul telefono» (stato del browser: ' + st0 + ')');
    await p.screenshot({ path: OUT + '1-profilo-ospite.png' });
    // con l'invito del browser pronto compare il pulsante, e toccarlo chiama l'invito
    await p.evaluate(() => { const e = new Event('beforeinstallprompt'); e.prompt = () => { window.__chiesto = 1; return Promise.resolve(); }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); dispatchEvent(e); }); await p.waitForTimeout(500);
    ok(await p.isVisible('#instB'), 'browser pronto a installare: compare il pulsante «Mettila sul telefono»');
    await p.locator('#instB').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '2-installa.png' });
    await p.click('#instB'); await p.waitForTimeout(700); ok(await p.evaluate(() => window.__chiesto === 1), 'il pulsante apre la finestra di installazione del browser (avviso: «' + await toast() + '»)');
    // 2 · «Entra con Google» dal Profilo, poi si torna senza finire
    await profilo().catch(() => {}); await p.click('#accIn'); await p.waitForTimeout(5000);
    ok(visti.length >= 1 && /client_id=/.test(visti[0]), 'Profilo, «Entra con Google»: si parte per Google (' + visti.length + ' ' + (visti[0] || '').slice(0, 60) + ', avviso «' + (await toast().catch(() => '')) + '»)');
    await apri('?x=1', 3500); const t1 = await toast();
    ok(/annullato/i.test(t1), 'tornato senza finire: avviso «' + t1 + '»'); ok(await p.isVisible('#acc') && !(await p.isVisible('#introGo')), 'e si è di nuovo nel Profilo, senza apertura animata sopra');
    // 3 · modulo Attacca da ospite: riquadro al posto della foto, si parte con la bozza
    if (!PC) { await p.click('[data-v="map"]'); await p.waitForTimeout(600); }
    await p.click('#add'); await p.waitForTimeout(300); await p.click('#addMenu [data-m="pin"]'); ok(await qui('#nt') > 0, 'modulo Attacca aperto');
    if (!(await p.isVisible('#phEntra'))) { await p.click('#nmore summary'); await p.waitForTimeout(300); }   // fino alla v43 la foto stava dentro «Altro, se vuoi»
    ok(await p.isVisible('#phEntra') && !(await p.isVisible('#phBox')), 'ospite, modulo: al posto della foto c\'è «Entra con Google»');
    await p.fill('#nt', T); await p.locator('#phEntra').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '3-modulo-ospite.png' });
    await p.evaluate(() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (this === localStorage && k === 'sfuei.oauth') sessionStorage.__pend = v; return o.apply(this, arguments); }; });   // copia di ciò che resta in sospeso: da Google non si legge
    visti.length = 0; await p.click('#phEntra'); await p.waitForTimeout(5000); ok(visti.length >= 1, 'modulo, «Entra con Google»: si parte per Google (' + visti.length + ')');
    // 4 · ritorno riuscito (gettoni di un ospite, fatto passare per entrato): il modulo si riapre con quello che c'era
    await p.goto(U + '?x=2', { waitUntil: 'commit' }); await p.waitForTimeout(400); s = await ospite();
    const pend = await p.evaluate(() => { try { return JSON.parse(sessionStorage.__pend); } catch (e) { return null; } });
    await p.evaluate(o => localStorage.setItem('sfuei.oauth', JSON.stringify(o)), { ...(pend || { phase: 'sign', hash: '', other: false, keep: null }), at: Date.now() });
    ok(!!(pend && pend.keep && pend.keep.bozza && pend.keep.bozza.t === T), 'in sospeso c\'è la bozza del modulo col titolo');
    finto = true; await apri(coda(s), 6500); const t2 = await toast();
    ok(!/access_token/.test(p.url()), 'ritorno: indirizzo ripulito'); ok(/Sei dentro con Google|Bentornato/.test(t2), 'avviso al ritorno: «' + t2 + '»');
    ok(!(await p.isVisible('#introGo')), 'niente apertura animata sopra al ritorno');
    ok(await p.isVisible('#nt') && (await p.inputValue('#nt')) === T, 'il modulo è di nuovo aperto, col titolo di prima');
    ok(await p.isVisible('#phBox') && !(await p.isVisible('#phEntra')), 'ora c\'è il campo della foto');
    await p.locator('#phBox').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '4-modulo-dentro.png' });
    // 5 · foto che il server rifiuta (qui è normale: l'utente è finto): il pin deve attaccarsi lo stesso, senza foto, e dirlo
    await p.locator('#phBox input[data-ph]').last().setInputFiles(FOTO); await p.waitForTimeout(1500); ok(await p.isVisible('#phX'), 'foto scelta e mostrata nel modulo');
    await p.click('#f button[type=submit]'); await p.waitForTimeout(900);
    if (await p.isVisible('#nickQ')) { await p.fill('#nickQ', 'prova_v41'); await p.press('#nickQ', 'Enter'); }
    await p.waitForTimeout(6000); const t3 = await toast(); console.log('     avviso dopo «Attacca»: «' + t3 + '»');
    const d = await p.evaluate(() => SFCloud.pull()), mio = d.pins.find(x => x.title === T);
    ok(!!mio, 'foto rifiutata dal server: il pin è attaccato lo stesso'); ok(!mio || !mio.photo, 'ed è senza foto'); ok(/senza foto|foto/i.test(t3), 'l\'app lo dice');
    if (await p.isVisible('#x')) { await p.click('#x'); await p.waitForTimeout(600); }
    // 6 · Profilo da dentro
    await profilo(); const acc = (await p.locator('#acc').innerText().catch(() => '')).replace(/\s+/g, ' ');
    ok(/Sei dentro con Google/i.test(acc) && /Prova Finta/.test(acc) && /prova@example\.com/.test(acc), 'Profilo da dentro: nome ed email (' + acc.slice(0, 90) + ')');
    ok(await p.locator('#avIn').count() === 1 && await p.isVisible('#accOut') && !(await p.isVisible('#accIn')), 'ci sono foto profilo ed «Esci», non più «Entra con Google»');
    await p.locator('#acc').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '5-profilo-dentro.png' });
    await p.locator('#avIn').setInputFiles(FOTO); await p.waitForTimeout(5000); const t4 = await toast();
    ok(/Non sono riuscito a salvare la foto/.test(t4) && !(await p.locator('#acc.is-busy').count()), 'foto profilo rifiutata dal server: avviso chiaro e riquadro di nuovo libero («' + t4 + '»)');
    // 7 · Esci in due tocchi
    await p.click('#accOut'); await p.waitForTimeout(300); ok(/Sicuro/i.test(await p.locator('#accOut').innerText()), '«Esci»: primo tocco chiede conferma');
    await p.click('#accOut'); await p.waitForTimeout(2500); const t5 = await toast();
    ok(/Sei uscito/.test(t5) && await p.evaluate(() => SFCloud.who()) === null, 'secondo tocco: uscito («' + t5.slice(0, 40) + '…»)'); ok(await p.isVisible('#accIn'), 'e torna «Entra con Google»');
    finto = false;
    // 8 · Condividi e Scarica accanto alla legenda (v44; in v43 era un tondo solo, in v41 l'invito piccolo .inst-hint)
    await p.addInitScript(() => { addEventListener('load', () => setTimeout(() => { const e = new Event('beforeinstallprompt'); e.prompt = () => { window.__chiesto = (window.__chiesto || 0) + 1; return Promise.resolve(); }; e.userChoice = Promise.resolve({ outcome: 'dismissed' }); dispatchEvent(e); }, 1500)); });
    await apri('?x=3', 5000); await intro(); await p.waitForTimeout(800);
    const box = sel => p.evaluate(q => { const r = document.querySelector(q)?.getBoundingClientRect(); return r && r.width ? [r.left, r.top, r.right, r.bottom] : null; }, sel);
    const tocca2 = (a, b) => !!a && !!b && a[0] < b[2] - 1 && b[0] < a[2] - 1 && a[1] < b[3] - 1 && b[1] < a[3] - 1;
    ok(await p.isVisible('#spinta') && await p.isVisible('#scarica'), 'accanto alla legenda ci sono i due tasti: Condividi e Scarica');
    for (const q of ['#spinta', '#scarica']) ok(!tocca2(await box(q), await box('#leg')) && !tocca2(await box(q), await box('#add')) && !tocca2(await box(q), await box('#count')), q + ' non copre legenda, Attacca né il conto degli eventi');
    await p.evaluate(() => window.__spinta.ferma()); await p.click('#spinta'); await p.waitForTimeout(500);
    const scelte = await p.$$eval('#spintaM [data-gira]', a => a.map(x => x.dataset.gira + (x.href ? ' ' + x.href : '')));
    ok(['wa', 'tg', 'copia', 'altro'].every(k => scelte.some(x => x.startsWith(k))) || ['wa', 'tg', 'copia'].every(k => scelte.some(x => x.startsWith(k))), 'Condividi apre il foglietto con le strade: ' + scelte.map(x => x.split(' ')[0]).join(', '));
    const wa = scelte.find(x => x.startsWith('wa ')) || ''; ok(/wa\.me/.test(wa) && wa.includes(encodeURIComponent(new URL(U).origin)), 'il link di WhatsApp porta l\'indirizzo di questo sito (' + wa.slice(3, 90) + ')');
    await p.screenshot({ path: OUT + '6-condividi.png' });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {}); await p.click('#spintaM [data-gira="copia"]'); await p.waitForTimeout(800); const t6 = await toast();
    ok(t6.length > 3, '«copia» lo dice (avviso: «' + t6 + '»)'); const copiato = await p.evaluate(() => navigator.clipboard.readText()).catch(() => '');
    ok(!copiato || copiato.includes(new URL(U).origin), 'e negli appunti c\'è l\'indirizzo del sito' + (copiato ? ' (' + copiato.slice(0, 70) + ')' : ' (appunti non leggibili qui)'));
    await p.click('#scarica'); await p.waitForTimeout(700); ok(await p.evaluate(() => window.__chiesto === 1), 'Scarica, col browser pronto: un tocco apre la finestra di installazione');
    // il puntatore finto di Playwright resta sopra i tasti e riapre il foglietto: via di lì
    await p.mouse.move(195, 520); await p.waitForTimeout(500); await p.evaluate(() => { window.__spinta.chiudi(); window.__spinta.mostra('gira'); }); await p.waitForTimeout(900); const parla = (await p.locator('#spinta').innerText()).trim();
    ok(/falla girare/i.test(parla), 'ogni tanto Condividi si allunga con l\'invito («' + parla + '»)'); await p.screenshot({ path: OUT + '7-spinta-parla.png' });
    const sp = await box('#spinta'), ct = await box('#count'), sfuma = await p.evaluate(() => document.getElementById('app').classList.contains('spinta-on'));
    ok(!tocca2(sp, await box('#leg')) && !tocca2(sp, await box('#add')) && sp[0] >= 0 && (!tocca2(sp, ct) || sfuma), 'allungato non copre legenda né Attacca, e il conto degli eventi gli lascia il posto se serve ' + JSON.stringify({ spinta: sp && sp.map(Math.round), conto: ct && ct.map(Math.round), sfuma }));
  } catch (e) { ok(false, 'interrotta: ' + String(e).slice(0, 600)); await p.screenshot({ path: OUT + 'errore.png' }).catch(() => {}); }
  finally { finto = false;
    // pulizia: il pin di prova lo toglie chi l'ha attaccato; se la sessione non c'è più si rientra con i gettoni tenuti da parte
    let n = await pulisci().catch(e => String(e)); console.log('     pulizia, pin tolti:', n);
    const resto = await p.evaluate(async t => (await SFCloud.pull()).pins.filter(x => x.title === t).length, T).catch(() => -1); ok(resto === 0, 'nessun pin di prova rimasto (' + resto + ')'); }
  console.log(errs.length ? 'ERRORI DI PAGINA:\n' + errs.join('\n') : 'nessun errore di pagina'); if (errs.length) process.exitCode = 1;
  console.log(net.length ? 'RISPOSTE 4xx DI SUPABASE (attese solo quelle delle foto rifiutate):\n' + net.join('\n') : 'nessuna risposta 4xx');
  await b.close();
})();
