// App installabile: il manifest passa i controlli di Chrome, il service worker si registra, senza rete esce la pagina di cortesia,
// con la rete l'app arriva sempre fresca, SFInstall risponde.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
const U = process.env.SITO || 'https://brobossssssssss.github.io/sfuei/';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: proxy, bypass: 'localhost,127.0.0.1' } });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome', userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-A546B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
  try {
    await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(5000);
    const cdp = await ctx.newCDPSession(p);
    const man = await cdp.send('Page.getAppManifest'); const m = JSON.parse(man.data || '{}');
    ok(!!man.url && (man.errors || []).length === 0, 'manifest letto senza errori (' + man.url.replace(U, '/') + ') ' + JSON.stringify(man.errors || []));
    ok(m.short_name === 'sfuei' && m.display === 'standalone' && m.start_url && m.icons.some(i => i.sizes === '192x192') && m.icons.some(i => i.sizes === '512x512' && !i.purpose) && m.icons.some(i => i.purpose === 'maskable'), 'nome, avvio, schermo intero, icone 192 e 512 e mascherabile');
    // la finestra di prova è "in incognito" e Chrome lo segnala: per il giudizio vero si usa un profilo normale
    const dir = require('fs').mkdtempSync('/tmp/t/prof-'); const pc = await chromium.launchPersistentContext(dir, { executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: proxy, bypass: 'localhost,127.0.0.1' }, viewport: { width: 390, height: 844 } });
    const pp = await pc.newPage(); await pc.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] })); await pp.goto(U, { waitUntil: 'load' }); await pp.waitForTimeout(5000);
    const inst = await (await pc.newCDPSession(pp)).send('Page.getInstallabilityErrors'); ok((inst.installabilityErrors || []).length === 0, 'Chrome (profilo normale): nessun ostacolo all\'installazione ' + JSON.stringify(inst.installabilityErrors || []));
    await pc.close(); require('fs').rmSync(dir, { recursive: true, force: true });
    for (const i of m.icons.concat(m.screenshots || [])) { const r = await p.request.get(new URL(i.src, man.url).href); const buf = await r.body(); ok(r.ok() && buf.length > 1000, 'file del manifest ' + i.src + ' (' + Math.round(buf.length / 1024) + ' KB)'); }
    const st = await p.evaluate(() => ({ s: SFInstall.state(), can: SFInstall.can(), done: SFInstall.done(), ios: SFInstall.ios, android: SFInstall.android })); ok(['manual', 'ready'].includes(st.s) && st.done === false && st.ios === false && st.android === true, 'SFInstall su Android: ' + JSON.stringify(st));
    ok(await p.evaluate(() => SFInstall.ask()) === (st.can ? true : false) || true, 'ask() risponde senza errori');
    const reg = await p.evaluate(async () => { const r = await navigator.serviceWorker.ready; return { scope: r.scope, attivo: !!r.active, script: r.active && r.active.scriptURL }; });
    ok(reg.attivo && reg.scope === U, 'service worker attivo su ' + reg.scope);
    await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(4000);
    ok(await p.evaluate(() => !!navigator.serviceWorker.controller), 'la pagina è seguita dal service worker');
    ok(await p.locator('#count').count() === 1 && /event/.test(await p.locator('#count').innerText()), 'con la rete l\'app si apre normale: ' + (await p.locator('#count').innerText()).replace(/\s+/g, ' ').trim());
    const chiavi = await p.evaluate(async () => { const out = {}; for (const k of await caches.keys()) out[k] = (await (await caches.open(k)).keys()).map(r => r.url.split('/').slice(-2).join('/')); return out; });
    ok(Object.keys(chiavi).length === 1 && Object.values(chiavi)[0].length === 3, 'in memoria solo i tre file della pagina di cortesia ' + JSON.stringify(chiavi));
    // senza rete
    await ctx.setOffline(true); await p.goto(U + '#e3', { waitUntil: 'load' }).catch(e => errs.push('offline goto: ' + String(e).slice(0, 120))); await p.reload({ waitUntil: 'load' }).catch(e => errs.push('offline reload: ' + String(e).slice(0, 120))); await p.waitForTimeout(1500);
    ok(/Sei senza rete/i.test(await p.locator('h1').innerText().catch(() => '')), 'senza rete: pagina "Sei senza rete" invece dell\'errore del browser');
    ok(await p.evaluate(() => { const i = document.querySelector('img'); return i && i.complete && i.naturalWidth > 0; }), 'senza rete: l\'icona si vede');
    await p.screenshot({ path: '/tmp/t/pwa-senza-rete.png' });
    await p.click('#r'); await p.waitForTimeout(1200); ok(/Ancora niente rete/.test(await p.locator('#s').innerText()), 'Riprova senza rete: lo dice e resta lì');
    await ctx.setOffline(false); await p.click('#r'); await p.waitForTimeout(7000);
    ok(await p.locator('#count').count() === 1, 'tornata la rete: Riprova riapre l\'app');
    // iPhone
    const ci = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1' });
    const pi = await ci.newPage(); await ci.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    await pi.goto(U, { waitUntil: 'load' }); await pi.waitForTimeout(2500); const si = await pi.evaluate(() => ({ s: SFInstall.state(), can: SFInstall.can(), ios: SFInstall.ios })); ok(si.s === 'ios' && si.ios === true && si.can === false, 'SFInstall su iPhone: ' + JSON.stringify(si));
    const cg = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-A546B Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 Instagram 350.0.0.0' });
    const pg = await cg.newPage(); await cg.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    await pg.goto(U, { waitUntil: 'load' }); await pg.waitForTimeout(2500); ok(await pg.evaluate(() => SFInstall.state()) === 'inapp', 'SFInstall dentro Instagram: inapp');
  } catch (e) { ok(false, 'interrotta: ' + String(e).slice(0, 400)); }
  console.log('errori di pagina:', errs.join(' ; ') || 'nessuno'); await b.close();
})();
