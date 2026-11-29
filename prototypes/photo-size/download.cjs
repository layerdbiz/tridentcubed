// Downloads the project's PDF through the app's own Download button. Env: BASE, STATE, PROJECT, OUT.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, storageState: process.env.STATE, acceptDownloads: true });
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 300)); });
  await p.goto(process.env.BASE + '/?screen=workspace&tab=preview&view=table&project=' + process.env.PROJECT + '&set=projects&range=7d&chart=map&panel=');
  await p.waitForTimeout(5000);
  for (let i = 0; i < 30; i++) {
    const s = await p.evaluate(() => { const imgs = [...document.querySelectorAll('article[data-page] img')]; return { n: imgs.length, done: imgs.filter((i) => i.complete && i.naturalWidth).length }; });
    if (s.n && s.done === s.n) { console.log('pictures', JSON.stringify(s)); break; }
    await p.waitForTimeout(1000);
  }
  const t0 = Date.now();
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 300000 }),
    p.locator('button[aria-label="Download PDF"]:visible').first().click()
  ]);
  await download.saveAs(process.env.OUT);
  console.log('saved', process.env.OUT, 'in', Math.round((Date.now() - t0) / 1000), 's', download.suggestedFilename());
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
