// Phone pictures for #482: the project page's cover photo, a stage's photo grid, and one photo opened. Env: BASE,
// STATE, PROJECT, TAG.
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ ...devices['iPhone 13'], storageState: process.env.STATE });
  const p = await c.newPage();
  const T = process.env.TAG;
  const url = (tab) => process.env.BASE + '/?screen=workspace&tab=' + tab + '&view=table&project=' + process.env.PROJECT + '&set=projects&range=7d&chart=map&panel=';
  await p.goto(url('page'));
  await p.waitForTimeout(4500);
  await p.screenshot({ path: `shot-${T}-cover.png` });
  await p.goto(url('edit'));
  await p.waitForTimeout(4000);
  await p.locator('button:visible', { hasText: /^\s*Operations\s+\d+ of \d+ complete/ }).first().click();
  await p.waitForTimeout(2000);
  await p.keyboard.press('Escape');
  await p.mouse.click(195, 300);
  await p.waitForTimeout(500);
  // The Securing stage holds 8 photos: open it and bring its grid to the middle.
  const head = p.locator('[role=button]:visible', { hasText: 'Securing' }).first();
  await head.scrollIntoViewIfNeeded();
  await head.click();
  await p.waitForTimeout(1500);
  const box = head.locator('xpath=ancestor::*[@role="group"][1]');
  const first = box.locator('img').first();
  await first.evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await p.waitForTimeout(400);
  await p.evaluate(() => { const e = document.querySelector('[role=group] img'); });
  // Nudge so the grid sits under the top bar.
  const r = await first.boundingBox();
  await p.mouse.move(195, 400);
  await p.mouse.wheel(0, r.y - 150);
  await p.waitForTimeout(1200);
  await p.screenshot({ path: `shot-${T}-grid.png` });
  const r2 = await first.boundingBox();
  await p.mouse.click(r2.x + r2.width * 0.4, r2.y + r2.height * 0.6);
  await p.waitForTimeout(3000);
  await p.screenshot({ path: `shot-${T}-open.png` });
  console.log(T, 'done', JSON.stringify(r2));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
