// v39 sul sito vero: mappa da telefono a zoom iniziale, quanti mucchi, e se toccandoli si arriva alla scheda "N eventi qui".
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome' })).newPage(); const errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
  await p.goto(process.env.SITO || 'https://brobossssssssss.github.io/sfuei/', { waitUntil: 'load' }); await p.waitForTimeout(6000); if (await p.isVisible('#introGo')) { await p.click('#introGo'); await p.waitForTimeout(1500); }
  console.log('conto:', (await p.locator('#count').innerText()).replace(/\s+/g, ' ').trim(), '· mucchi sulla mappa:', await p.locator('.mk .sf-cluster').count());
  await p.screenshot({ path: '/tmp/t/m39-mappa.png' });
  let trovato = false;
  for (let giro = 0; giro < 12 && !trovato; giro++) { const cl = p.locator('.mk .sf-cluster'); const n = await cl.count(); if (!n) break;
    // tocca il mucchio più grande rimasto in vista
    const nums = await cl.evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); let pt = null;
      // un punto del mucchio davvero scoperto (non sotto il pulsante Attacca, la striscia o un avviso): si tocca lì, come farebbe un dito
      for (const fy of [0.5, 0.3, 0.7]) for (const fx of [0.5, 0.3, 0.7]) { const x = r.left + r.width * fx, y = r.top + r.height * fy; if (!pt && x > 4 && x < 386 && y > 190 && y < 700 && e.contains(document.elementFromPoint(x, y))) pt = [x, y]; }
      return { k: +(e.querySelector('b')?.textContent || 0), pt }; }));
    let i = -1, best = 0; nums.forEach((x, j) => { if (x.pt && x.k > best) { best = x.k; i = j; } }); if (i < 0) break;
    await p.touchscreen.tap(nums[i].pt[0], nums[i].pt[1]); await p.waitForTimeout(2400); console.log("  toccato mucchio da", best, "· mucchi ora:", await p.locator(".mk .sf-cluster").count());
    if (await p.locator('.mucchio').count()) { trovato = true; console.log('scheda:', (await p.locator('.mucchio .sf-title').innerText()).trim(), '·', (await p.locator('.mucchio .lead').innerText()).trim().slice(0, 90), '· righe:', await p.locator('.mucchio > *').count() - 2);
      await p.screenshot({ path: '/tmp/t/m39-qui.png' });
      const riga = p.locator('.mucchio .row, .mucchio button, .mucchio [data-id]').first(); if (await riga.count()) { await riga.click(); await p.waitForTimeout(1200); console.log('toccata una riga, scheda evento aperta:', await p.isVisible('#share')); await p.screenshot({ path: '/tmp/t/m39-evento.png' }); } } }
  await p.screenshot({ path: "/tmp/t/m39-fermo.png" }); console.log(await p.locator(".mk .sf-cluster").evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return e.querySelector("b").textContent + "@" + Math.round(r.x) + "," + Math.round(r.y); }).join(" "))); console.log(trovato ? 'OK   un mucchio nello stesso punto apre "N eventi qui"' : 'FAIL nessuna scheda "N eventi qui" trovata toccando i mucchi'); console.log('errori:', errs.join(' ; ') || 'nessuno');
  await b.close(); })();
