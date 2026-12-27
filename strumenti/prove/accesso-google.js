// Prove di cloud.js per l'accesso con Google, senza passare da Google: il ritorno si simula con gettoni veri di ospiti anonimi.
// Controlla: indirizzo ripulito prima che parta app.js, esiti di landed, secondo giro, annullato, partenza di login(), logout, profile.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
const U = process.env.SITO || 'https://brobossssssssss.github.io/sfuei/';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: proxy, bypass: 'localhost,127.0.0.1' } });
  const errs = [];
  const nuovo = async () => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome' }); const p = await ctx.newPage();
    p.on('pageerror', e => errs.push('ERR ' + String(e).slice(0, 200)));
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    p.visti = []; p.on('request', q => { if (q.isNavigationRequest() && /^https:\/\/accounts\.google\.com\//.test(q.url())) p.visti.push(q.url()); }); await p.route('https://accounts.google.com/**', r => r.fulfill({ contentType: 'text/html', body: '<title>google finto</title>' }));
    return p; };
  const apri = async (p, coda = '') => { await p.goto(U + coda, { waitUntil: 'load' }); await p.waitForTimeout(3500); if (await p.isVisible('#introGo').catch(() => false)) { await p.click('#introGo'); await p.waitForTimeout(800); } };
  const ospite = p => p.evaluate(async () => { const c = window.SF_CFG; const r = await fetch(c.url + '/auth/v1/signup', { method: 'POST', headers: { apikey: c.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ data: {} }) }); return r.json(); });
  const coda = s => '#access_token=' + s.access_token + '&expires_at=' + s.expires_at + '&expires_in=' + s.expires_in + '&refresh_token=' + s.refresh_token + '&token_type=bearer';
  const pend = (p, o) => p.evaluate(o => localStorage.setItem('sfuei.oauth', JSON.stringify({ at: Date.now(), hash: '', keep: null, other: false, ...o })), o);
  const toast = async p => (await p.locator('#toast').innerText().catch(() => '')).trim();
  try {
    const p = await nuovo(); await apri(p);
    ok(await p.evaluate(() => SFCloud.who()) === null, 'telefono nuovo: who() è null');
    ok(await p.evaluate(() => SFCloud.landed) === null, 'apertura normale: landed è null');
    ok((await p.evaluate(() => SFCloud.pull())).pins !== undefined, 'pull() funziona (con o senza la colonna della foto profilo)');
    // un ospite con soprannome
    await p.evaluate(() => SFCloud.nick('prova_google')); const w0 = await p.evaluate(() => SFCloud.who()), uidA = await p.evaluate(() => SFCloud.uid());
    ok(w0 && w0.anon === true && w0.name === null && w0.email === null, 'ospite: who() dà anon true, senza nome né email ' + JSON.stringify(w0));
    const pr = await p.evaluate(() => SFCloud.profile()); ok(pr && pr.nick === 'prova_google' && pr.photo === null, 'profile() dà soprannome e foto ' + JSON.stringify(pr));
    ok(await p.evaluate(() => SFCloud.logout()) === false && await p.evaluate(() => SFCloud.uid()) === uidA, 'logout() su un ospite non fa niente');
    const e1 = await p.evaluate(() => SFCloud.addPhoto('data:image/jpeg;base64,/9j/4AAQ').then(() => 'caricata', e => e.code)); ok(e1 === 'anon', 'addPhoto da ospite rifiuta con code anon, senza rete (' + e1 + ')');
    const e2 = await p.evaluate(() => SFCloud.setAvatar(null).then(() => 'fatto', e => e.code)); ok(e2 === 'anon', 'setAvatar da ospite rifiuta con code anon (' + e2 + ')');
    // login() da ospite: chiede a Supabase l'indirizzo per collegare Google e ci va
    p.evaluate(() => { SFCloud.login({ modulo: 'calcetto' }).catch(e => { window.__loginErr = e.message + ' ' + e.code; }); }).catch(() => {});
    await p.waitForTimeout(5000); const g1 = p.visti[0] || '', le = await p.evaluate(() => window.__loginErr || '').catch(() => '');
    ok(/accounts\.google\.com/.test(g1) && /client_id=/.test(g1) && /redirect_uri=https%3A%2F%2Fbdrkjcvsnpuaexvmzulf\.supabase\.co%2Fauth%2Fv1%2Fcallback/.test(g1), 'login() da ospite parte per Google con la callback di Supabase ' + (le ? '(errore: ' + le + ')' : '(' + g1.slice(0, 60) + '…)'));
    await apri(p, '?x=1'); // torna sul sito senza finire: come il tasto indietro con ricarica
    const l1 = await p.evaluate(() => SFCloud.landed); ok(l1 && l1.how === 'cancelled' && l1.keep && l1.keep.modulo === 'calcetto', 'tornato senza finire: landed cancelled e keep restituito ' + JSON.stringify(l1));
    ok(await p.evaluate(() => localStorage.getItem('sfuei.oauth')) === null, 'niente resta in sospeso');
    // ritorno riuscito sullo stesso profilo (linked): il gettone è quello dello stesso ospite
    const sA = await p.evaluate(() => JSON.parse(localStorage.getItem('sfuei.session')));
    await pend(p, { phase: 'link', keep: { modulo: 'x' } }); await apri(p, coda({ ...sA, expires_in: 3600 }));
    const href = p.url(), l2 = await p.evaluate(() => SFCloud.landed), t2 = await toast(p);
    ok(!/access_token|refresh_token/.test(href), 'ritorno: i gettoni non restano nell\'indirizzo (' + href.replace(U, '/') + ')');
    ok(l2 && l2.how === 'linked' && l2.other === false && l2.keep.modulo === 'x', 'landed linked ' + JSON.stringify(l2));
    ok(!/non c.è più/.test(t2), 'app.js non prende il ritorno per un evento (avviso: "' + t2 + '")');
    ok(await p.evaluate(() => SFCloud.uid()) === uidA, 'stesso profilo di prima');
    // ritorno con errore identity_already_exists: riparte per entrare in quel profilo
    await pend(p, { phase: 'link', keep: { modulo: 'y' } }); p.visti.length = 0;
    await p.goto(U + '?error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user#error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user', { waitUntil: 'commit' }).catch(() => {});
    await p.waitForTimeout(5000);
    ok(p.visti.length >= 1 && /accounts\.google\.com/.test(p.visti[0]), 'account Google già di un altro profilo: secondo giro verso Google, da solo');
    // il secondo giro torna con i gettoni di un ALTRO utente: entered, other true
    await p.goto(U + '?x=2', { waitUntil: 'commit' }); await p.waitForTimeout(300);
    const po = await p.evaluate(() => JSON.parse(localStorage.getItem('sfuei.oauth'))); 
    const sB = await ospite(p);
    if (!po) await pend(p, { phase: 'sign', other: true, keep: { modulo: 'y' } });   // la pagina ?x=2 l'ha già consumato come annullato: lo rimetto
    else ok(po.phase === 'sign' && po.other === true, 'in sospeso: fase sign, other true');
    await apri(p, coda(sB)); const l3 = await p.evaluate(() => SFCloud.landed);
    ok(l3 && l3.how === 'entered' && l3.other === true && l3.keep.modulo === 'y', 'landed entered con other true ' + JSON.stringify(l3));
    ok(await p.evaluate(() => SFCloud.uid()) === sB.user.id, 'ora la sessione è quella del profilo Google');
    // rinuncia su Google
    await pend(p, { phase: 'link' }); await apri(p, '?error=access_denied&error_code=access_denied&error_description=User+denied#error=access_denied&error_description=User+denied');
    const l4 = await p.evaluate(() => SFCloud.landed); ok(l4 && l4.how === 'cancelled', 'rinuncia su Google: cancelled ' + JSON.stringify(l4)); ok(!/error/.test(p.url()), 'indirizzo ripulito anche dopo un errore (' + p.url().replace(U, '/') + ')');
    await pend(p, { phase: 'sign' }); await apri(p, '?error=server_error&error_code=unexpected_failure&error_description=Qualcosa#error=server_error&error_code=unexpected_failure&error_description=Qualcosa');
    const l5 = await p.evaluate(() => SFCloud.landed); ok(l5 && l5.how === 'failed' && l5.error === 'Qualcosa', 'altro errore: failed con il motivo ' + JSON.stringify(l5));
    // chi è entrato (finto: segno la sessione come non anonima): who, logout
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('sfuei.session')); localStorage.setItem('sfuei.session', JSON.stringify({ ...s, anon: false, name: 'Prova Finta', email: 'prova@example.com' })); });
    await apri(p); const w1 = await p.evaluate(() => SFCloud.who()); ok(w1 && w1.anon === false && w1.name === 'Prova Finta' && w1.email === 'prova@example.com', 'entrato: who() dà nome ed email ' + JSON.stringify(w1));
    ok(await p.evaluate(() => SFCloud.logout()) === true && await p.evaluate(() => SFCloud.who()) === null && await p.evaluate(() => localStorage.getItem('sfuei.session')) === null, 'logout(): who() torna null, sessione tolta');
    // login() da telefono senza identità: va diretto all'accesso
    p.visti.length = 0; p.evaluate(() => { SFCloud.login().catch(() => {}); }).catch(() => {}); await p.waitForTimeout(5000);
    ok(p.visti.length >= 1 && /accounts\.google\.com/.test(p.visti[0]), 'login() senza identità parte per Google');
    await p.goto(U + '?x=3', { waitUntil: 'commit' }); await p.waitForTimeout(300); ok((await p.evaluate(() => SFCloud.landed))?.how === 'cancelled', 'e se si torna senza finire: cancelled');
    // pulizia: tolgo l'unica cosa visibile, niente (i profili di prova non si possono cancellare dall'app)
  } catch (e) { ok(false, 'interrotta: ' + String(e).slice(0, 500)); }
  console.log('errori di pagina:', errs.join(' ; ') || 'nessuno'); await b.close();
})();
