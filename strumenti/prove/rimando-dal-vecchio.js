// La pagina che rimanda dal sito vecchio: deve portare a https://sfuei.github.io/ tenendo ?… e #…
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const B = process.env.VECCHIO || 'http://localhost:8766/sfuei/';
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], proxy: process.env.VECCHIO ? { server: process.env.HTTPS_PROXY } : undefined });
  const p = await (await b.newContext()).newPage(); let fail = 0;
  if (!process.env.VERO) await p.route('https://sfuei.github.io/**', r => r.fulfill({ contentType: 'text/html', body: '<title>nuovo</title>' }));
  for (const [da, a] of [['', ''], ['?x=1', '?x=1'], ['#e12', '#e12'], ['#3f2c1a9e-0000-4000-8000-123456789abc', '#3f2c1a9e-0000-4000-8000-123456789abc'], ['index.html?a=b#c', '?a=b#c'], ['404.html', ''], ['mandi/', 'mandi/'], ['?utm=x#access_token=abc&refresh_token=d', '?utm=x#access_token=abc&refresh_token=d']]) {
    await p.goto(B + da, { waitUntil: 'load' }).catch(() => {}); await p.waitForTimeout(700); const ok = p.url() === 'https://sfuei.github.io/' + a; if (!ok) fail++;
    console.log((ok ? 'OK   ' : 'FAIL ') + (da || '(niente)') + ' -> ' + p.url()); }
  await b.close(); process.exitCode = fail ? 1 : 0; })();
