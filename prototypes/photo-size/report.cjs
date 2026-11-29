// Makes the sample report in one running app (#482): a new project named for its photo size, four photo stages
// (1 per page whole photo, 2 per page, 4 per page, 1 per page filled), the same made-up photos uploaded through
// the app's own Upload, then waits for every upload to finish. Env: BASE, STATE, PHOTOS, LABEL ("2K" or "1K").
const { chromium } = require('playwright');
const path = require('node:path');
const PH = process.env.PHOTOS;
const P = (n) => path.join(PH, n);
const SET1 = ['test-nameplate.jpg', 'test-container.jpg', 'test-chart.jpg', 'earth-blue-marble.jpg'].map(P);
const SET3 = [...SET1, ...['draft-surveys.webp', 'vessel-condition-surveys.webp', 'cargo-surveys.webp', 'terminal-surveys.webp'].map(P)];
const LABEL = process.env.LABEL;
const SIDE = LABEL === '1K' ? '1024' : '2048';
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, storageState: process.env.STATE });
  const p = await c.newPage();
  p.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200)));
  p.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 200)); });
  await p.goto(process.env.BASE + '/');
  await p.waitForTimeout(3000);
  await p.getByRole('button', { name: 'Add', exact: true }).first().click();
  await p.waitForTimeout(600);
  await p.locator('[role=menuitem]', { hasText: /^\s*Project\s*$/ }).first().click();
  await p.waitForTimeout(3000);
  const project = new URL(p.url()).searchParams.get('project');
  const home = process.env.BASE + '/?screen=workspace&tab=edit&view=table&project=' + project + '&set=projects&range=7d&chart=map&panel=';
  console.log('project', project);
  // Name it for its photo size, so the two PDFs are told apart on paper.
  await p.locator('button:visible', { hasText: /^\s*Project\s+\d+ of \d+ complete/ }).first().click();
  await p.waitForTimeout(1500);
  const texts = p.locator('input[type=text]:visible');
  await texts.nth(0).fill(`Photo Test ${LABEL}`);
  await texts.nth(1).fill(`Photos kept at ${SIDE} px on the long side`);
  await p.keyboard.press('Tab');
  await p.waitForTimeout(2500);
  await p.goto(home);
  await p.waitForTimeout(3500);
  await p.locator('button:visible', { hasText: /^\s*Operations\s+\d+ of \d+ complete/ }).first().click();
  await p.waitForTimeout(1500);
  async function stage(name, perPage, files, fit) {
    const head = p.locator('[role=button]:visible', { hasText: name }).first();
    const box = head.locator('xpath=ancestor::*[@role="group"][1]');
    if (!(await box.locator('button', { hasText: 'Add sample photos' }).count())) {
      await head.click();
      await p.waitForTimeout(1200);
    }
    await box.locator('button', { hasText: new RegExp('^\\s*' + perPage + '\\s*$') }).first().click();
    await p.waitForTimeout(500);
    if (fit) { await box.locator('button', { hasText: /^\s*Fit\s*$/ }).first().click(); await p.waitForTimeout(400); }
    const [chooser] = await Promise.all([
      p.waitForEvent('filechooser'),
      box.locator('*', { hasText: /^\s*Upload\s*$/ }).last().click()
    ]);
    await chooser.setFiles(files);
    await p.waitForTimeout(2500);
    await p.screenshot({ path: `b${LABEL}-${name.replace(/\s/g, '')}.png` });
  }
  await stage('Preloading', 1, SET1, true);
  await stage('Loading Operations', 2, SET1, false);
  await stage('Securing', 4, SET3, false);
  await stage('Lifting Gear', 1, SET1.slice(0, 2), false);
  for (let i = 0; i < 120; i++) {
    const s = await p.evaluate(() => {
      const imgs = [...document.querySelectorAll('article[data-page] img')].filter((i) => i.getAttribute('src')?.includes('/files/'));
      return { n: imgs.length, done: imgs.filter((i) => i.complete && i.naturalWidth).length, blobs: [...document.querySelectorAll('article[data-page] img')].filter((i) => i.src.startsWith('blob:')).length };
    });
    if (i % 5 === 0) console.log(JSON.stringify(s));
    if (s.n >= 18 && s.done === s.n && s.blobs === 0) break;
    await p.waitForTimeout(2000);
  }
  await p.waitForTimeout(5000);
  await p.goto(home);
  await p.waitForTimeout(4000);
  await p.screenshot({ path: `b${LABEL}-done.png` });
  console.log('PROJECT=' + project);
  await c.storageState({ path: process.env.STATE });
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
