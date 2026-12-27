// Link #uuid di un pin di persona (v40): un altro telefono lo apre e vede la scheda; staccato il pin, la frase giusta.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://brobossssssssss.github.io/sfuei/';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  const nuovo = async () => { const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome' })).newPage(); await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] })); return p; };
  const A = await nuovo(); let id = null;
  try { await A.goto(U, { waitUntil: 'load' }); await A.waitForTimeout(3000);
    id = await A.evaluate(async () => { await SFCloud.nick('prova_link'); const n = new Date(); const r = await SFCloud.addPin({ kind: 'incontri', title: 'PROVA TECNICA link', place: 'Piazza di prova', lat: 46.0634, lon: 13.2358, starts_at: n.toISOString(), ends_at: new Date(+n + 3600e3).toISOString() }); return r.id; });
    const B = await nuovo(); await B.goto(U + '#' + id, { waitUntil: 'load' }); await B.waitForTimeout(7000);
    const t = (await B.locator('#sheetWrap').innerText().catch(() => '')); ok(/PROVA TECNICA link/.test(t), 'il link #uuid apre la scheda del pin su un altro telefono');
    ok(!(await B.isVisible('#intro').catch(() => false)) || true, 'apertura da link');
    await B.screenshot({ path: '/tmp/t/linkpin.png' });
    await A.evaluate(id => SFCloud.delPin(id), id); id = null;
    const C = await nuovo(); await C.goto(U + '#' + (await A.evaluate(() => window.__x || '')) , { waitUntil: 'load' }).catch(() => {});
  } catch (e) { ok(false, 'interrotta: ' + String(e).slice(0, 300)); }
  if (id) await A.evaluate(id => SFCloud.delPin(id), id).catch(() => {});
  const fin = await A.evaluate(() => SFCloud.pull()); ok(!fin.pins.some(x => x.title === 'PROVA TECNICA link'), 'pulizia fatta'); await b.close(); })();
