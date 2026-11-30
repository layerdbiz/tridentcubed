// Every list has its own address (#498), checked in a real browser on a built app, on a desktop and on a phone: each
// list opens at its address and stays on a reload, `/` is the Dashboard on Projects, and another list from the menu
// or a swipe changes the address in place of the history entry, so Back goes to the screen before. The menu and the
// Dashboard are drawn once: changing lists asks the server for nothing and draws no new app.
import { expect, test, type Page } from '@playwright/test';

const LISTS = [
	{ path: '/projects', label: 'Projects' },
	{ path: '/customers', label: 'Customers' },
	{ path: '/team', label: 'Team' },
	{ path: '/transport', label: 'Transport Mode' },
	{ path: '/facilities', label: 'Facilities' }
];

/** The list on screen, the Loading screen gone from over it: its heading, and every menu marking it, the sidebar
 * and the phone's bar. The heading comes first, since the Loading screen is not there yet while the app's code
 * loads. */
async function expectList(page: Page, label: string) {
	await expect(page.getByRole('heading', { level: 2, name: label, exact: true })).toBeVisible();
	await expect(page.getByRole('status', { name: 'Loading' })).toHaveCount(0);
	// The menus' buttons carry a title, which a menu not shown still has while its name cannot be read; a screen
	// closing over the list (Settings' own parts) marks rows of its own, with none.
	const marks = page.locator('[aria-current="page"][title]');
	await expect(marks.first()).toBeAttached();
	for (const mark of await marks.all()) await expect(mark).toHaveAttribute('title', label);
}

/** Picks a list from the menu: the sidebar on a desktop, the bar on a phone, whose buttons are named by a label. */
async function pick(page: Page, label: string, isMobile: boolean) {
	const button = isMobile
		? page.locator(`button[aria-label="${label}"]`)
		: page.getByRole('complementary').getByRole('button', { name: label, exact: true });
	await button.click();
}

/** Marks the app on screen, so a later check can tell whether it was drawn again. */
async function markApp(page: Page) {
	await page.evaluate(() => {
		Object.assign(window, { drawnApp: document.querySelector('.look') });
	});
}

async function isSameApp(page: Page) {
	return page.evaluate(() => {
		const drawn = (window as { drawnApp?: Element }).drawnApp;
		return Boolean(drawn?.isConnected) && drawn === document.querySelector('.look');
	});
}

/** The page loads asked of the server from now on: a list's route asks none, since the app is already drawn. */
function watchPageLoads(page: Page) {
	const asked: string[] = [];
	page.on('request', (request) => {
		const url = new URL(request.url());
		if (url.pathname.endsWith('__data.json') || request.resourceType() === 'document')
			asked.push(url.pathname);
	});
	return asked;
}

for (const { path, label } of LISTS) {
	test(`${label} opens at ${path}, and again on a reload`, async ({ page }) => {
		await page.goto(path);
		await expectList(page, label);
		await page.reload();
		await expectList(page, label);
		await expect(page).toHaveURL(path);
	});
}

test('the Dashboard at / shows Projects and keeps its address', async ({ page }) => {
	await page.goto('/');
	await expectList(page, 'Projects');
	await expect(page).toHaveURL('/');
});

test('another list from the menu changes the address in place, and Back goes to the screen before', async ({
	page,
	isMobile
}) => {
	await page.goto('/');
	await expectList(page, 'Projects');
	await page.goto('/team');
	await expectList(page, 'Team');
	const entries = await page.evaluate(() => history.length);
	await markApp(page);
	const asked = watchPageLoads(page);

	await pick(page, 'Customers', isMobile);
	await expect(page).toHaveURL('/customers');
	await expectList(page, 'Customers');
	await pick(page, 'Facilities', isMobile);
	await expect(page).toHaveURL('/facilities');
	await expectList(page, 'Facilities');
	expect(await page.evaluate(() => history.length)).toBe(entries);

	// Settings is a new screen, a step of its own, over the list. The account menu shown is the last: on a phone the
	// sidebar's is off screen, before the Dashboard's own.
	await page
		.getByRole('button', { name: 'Account', exact: true })
		.locator('visible=true')
		.last()
		.click();
	await page.getByRole('option', { name: 'Settings', exact: true }).locator('visible=true').click();
	await expect(page).toHaveURL(/^[^?]*\/facilities\?screen=account/);
	expect(await page.evaluate(() => history.length)).toBe(entries + 1);

	await page.goBack();
	await expect(page).toHaveURL('/facilities');
	await expectList(page, 'Facilities');
	expect(await isSameApp(page)).toBe(true);
	expect(asked).toEqual([]);

	await page.goBack();
	await expect(page).toHaveURL('/');
	await expectList(page, 'Projects');
});

test('a swipe on a phone changes the list and its address in place', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'a swipe is a phone’s');
	await page.goto('/projects');
	await expectList(page, 'Projects');
	const entries = await page.evaluate(() => history.length);
	await markApp(page);

	// A finger across the list, right to left, as the speed check swipes: under the heading, which drags the sheet.
	const heading = await page
		.getByRole('heading', { level: 2, name: 'Projects', exact: true })
		.boundingBox();
	const y = (heading?.y ?? 0) + (heading?.height ?? 0) + 60;
	const [from, to] = [330, 40];
	const touch = await page.context().newCDPSession(page);
	await touch.send('Input.dispatchTouchEvent', {
		type: 'touchStart',
		touchPoints: [{ x: from, y, id: 1 }]
	});
	for (let step = 1; step <= 12; step += 1) {
		await page.waitForTimeout(16);
		const x = from + ((to - from) * step) / 12;
		await touch.send('Input.dispatchTouchEvent', {
			type: 'touchMove',
			touchPoints: [{ x, y, id: 1 }]
		});
	}
	await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });

	await expect(page).toHaveURL('/customers');
	await expectList(page, 'Customers');
	expect(await page.evaluate(() => history.length)).toBe(entries);
	expect(await isSameApp(page)).toBe(true);
});
