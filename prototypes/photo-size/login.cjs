// Signs in to a local preview (email box, then the 6-digit code from the server log) and saves the session.
const { chromium, devices } = require('playwright');
const fs = require('node:fs');
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ ...devices['iPhone 13'] }); const p = await c.newPage();
  await p.goto(`${process.env.BASE}/login`);
  await p.locator('input[type=email]').fill('dev@example.com');
  await p.locator('input[type=email]').press('Enter');
  await p.waitForTimeout(2500);
  const codes = [...fs.readFileSync(process.env.LOG, 'utf8').matchAll(/sign-in code is (\d{6})/g)];
  if (!codes.length) { console.log((await p.locator('body').innerText()).slice(0, 400)); throw new Error('no code in log'); }
  const code = codes.at(-1)[1];
  const box = p.locator('input:visible').first();
  console.log('code inputs:', await p.evaluate(() => [...document.querySelectorAll('input')].map((i) => `${i.type}|${i.placeholder}|${i.name}|${i.autocomplete}`).join(' ; ')));
  await box.fill(code); await box.press('Enter');
  await p.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 20000 });
  await p.waitForTimeout(3000);
  await c.storageState({ path: process.env.STATE });
  console.log('signed in at', p.url()); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
