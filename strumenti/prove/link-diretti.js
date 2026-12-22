const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
const U = 'https://brobossssssssss.github.io/sfuei/';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: proxy, bypass: 'localhost,127.0.0.1' } });
  const ids = JSON.parse(await (await (await b.newContext()).request.get(U + 'eventi.json')).text()).map(e => e.id);
  console.log('in eventi.json:', ids.length, ids.includes('a-pasolini-7310'), ids[0]);
  for (const [label, id, fresh] of [['automatico, prima visita', ids[0], true], ['a mano, prima visita', 'e3', true], ['automatico, visita successiva', ids[0], false]]) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome' });
    const p = await ctx.newPage(); const toasts = [];
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    if (!fresh) { await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(3000); if (await p.isVisible('#introGo')) await p.click('#introGo'); await p.waitForTimeout(800); }
    await p.goto(U + '#' + id, { waitUntil: 'load' }); if (!fresh) await p.reload();
    for (let i = 0; i < 12; i++) { await p.waitForTimeout(500); const t = (await p.locator('#toast').innerText()).trim(); if (t && !toasts.includes(t)) toasts.push(t); }
    const intro = await p.isVisible('#introGo'); if (intro) { await p.click('#introGo'); await p.waitForTimeout(2000); }
    console.log(label, '| intro:', intro, '| url:', p.url().replace(U, '/'), '| scheda:', JSON.stringify((await p.locator('#sheetWrap').innerText()).slice(0, 50)), '| avvisi:', toasts.join(' / '));
    await ctx.close();
  }
  await b.close();
})();
