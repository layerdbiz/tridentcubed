// Every list has its own address (#498), and every project tab (#499), checked in a real browser on a built app, on a
// desktop and on a phone: each list opens at its address and stays on a reload, `/` is the Dashboard on Projects, and
// another list from the menu or a swipe changes the address in place of the history entry, so Back goes to the screen
// before. A project opens at `/projects/<id>`, its Edit and Preview at their own addresses, a reload stays on the tab,
// Back returns to the list where it was, and a report link opens the right page of the Preview. The menu and the
// Dashboard are drawn once: changing lists, or opening a project and going back, asks the server for no page and draws
// no new app.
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

// A project's addresses (#499). The test database starts with no projects, so the sample projects are added once,
// from the Add sheet, which offers them only while they are missing.
const SAMPLE = 'Sample: Wind blade stowage check';
const NO_PROJECT = '00000000-0000-4000-8000-000000000000';

async function withSamples(page: Page) {
	await page.goto('/projects');
	await expectList(page, 'Projects');
	await page
		.getByTitle('Add a Project, Customer, Team, Transport Mode or Facility')
		.locator('visible=true')
		.first()
		.click();
	const samples = page.getByText('Sample projects', { exact: true });
	await expect(
		page.getByText('Transport Mode', { exact: true }).locator('visible=true').last()
	).toBeVisible();
	await page.waitForTimeout(300);
	if (await samples.isVisible()) {
		await samples.click();
		await expect(page.getByText(/sample projects added|have their statuses/)).toBeVisible({
			timeout: 60_000
		});
		return;
	}
	// Shut again: a desktop's menu by its backdrop, tapped in its corner clear of the menu; a phone's sheet by Escape.
	const backdrop = page.locator('button.fixed[aria-label="Close"]');
	if (await backdrop.count()) await backdrop.click({ position: { x: 4, y: 4 } });
	else await page.keyboard.press('Escape');
	await expect(backdrop).toHaveCount(0);
}

/** The sample's row in the list, a table row on a desktop and a list item's button on a phone, scrolled to: the
 * list draws only the rows near the screen (#484). */
async function sampleRow(page: Page, isMobile: boolean) {
	const row = isMobile
		? page.getByRole('listitem').filter({ hasText: SAMPLE }).getByRole('button').first()
		: page.getByRole('row').filter({ hasText: SAMPLE });
	for (let step = 0; step < 20 && !(await row.count()); step += 1) {
		await page.evaluate(scrollList);
		await page.waitForTimeout(150);
	}
	await row.scrollIntoViewIfNeeded();
	return row;
}

/** Scrolls the projects' list a little further: the nearest box round its last row drawn that scrolls. */
function scrollList() {
	const rows = [...document.querySelectorAll('li, tr')].filter((each) =>
		each.textContent?.includes('Sample:')
	);
	let box = rows.at(-1)?.parentElement;
	while (box && box.scrollHeight <= box.clientHeight + 1) box = box.parentElement;
	(box ?? document.scrollingElement)?.scrollBy(0, 300);
}

/** Opens the sample from the list, and gives its id, read from the address it opened at. */
async function openSample(page: Page, isMobile: boolean) {
	await (await sampleRow(page, isMobile)).click();
	await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}\/edit$/);
	await expect(page).toHaveTitle(/Wind blade stowage check/);
	return new URL(page.url()).pathname.split('/')[2];
}

/** The project tab picked from the bar: Page, Edit or Preview. */
async function pickTab(page: Page, tab: 'page' | 'edit' | 'preview') {
	await page.locator(`[data-tab="${tab}"]`).locator('visible=true').first().click();
}

test('a project opens at its own address, each tab has its own, and a reload stays on the tab', async ({
	page,
	isMobile
}) => {
	await withSamples(page);
	const entries = await page.evaluate(() => history.length);
	const id = await openSample(page, isMobile);
	expect(await page.evaluate(() => history.length)).toBe(entries + 1);

	// Another tab replaces the step: Back still leads to the list.
	await pickTab(page, 'preview');
	await expect(page).toHaveURL(`/projects/${id}/preview`);
	await pickTab(page, 'page');
	await expect(page).toHaveURL(`/projects/${id}`);
	expect(await page.evaluate(() => history.length)).toBe(entries + 1);

	for (const path of [`/projects/${id}`, `/projects/${id}/edit`, `/projects/${id}/preview`]) {
		await page.goto(path);
		await expect(page).toHaveTitle(/Wind blade stowage check|Preview/);
		await expect(page.getByRole('status', { name: 'Loading' })).toHaveCount(0);
		await page.reload();
		await expect(page.getByRole('status', { name: 'Loading' })).toHaveCount(0);
		await expect(page).toHaveURL(path);
	}
});

// The list under a project is the same list, never drawn again. Where it is scrolled to is not checked: next already
// moves it a moment after a project opens, by the browser and not by a route (found on #499, before its change too).
test('Back from a project returns to the list it was opened from, the same list', async ({
	page,
	isMobile
}) => {
	await withSamples(page);
	await markApp(page);
	const asked = watchPageLoads(page);

	await openSample(page, isMobile);
	await pickTab(page, 'preview');
	await page.goBack();
	await expect(page).toHaveURL('/projects');
	await expectList(page, 'Projects');
	expect(await isSameApp(page)).toBe(true);
	expect(asked).toEqual([]);
});

test('an unknown project’s address opens Projects, and Back does not return to it', async ({
	page
}) => {
	await page.goto('/team');
	await expectList(page, 'Team');
	await page.goto(`/projects/${NO_PROJECT}/edit`);
	await expect(page).toHaveURL('/projects');
	await expectList(page, 'Projects');
	await page.goBack();
	await expect(page).toHaveURL('/team');
	await expectList(page, 'Team');
});

test('a report link opens the Preview at its page', async ({ page, isMobile }) => {
	await withSamples(page);
	const id = await openSample(page, isMobile);
	await page.goto(`/report/${id}/3`);
	await expect(page).toHaveURL(`/projects/${id}/preview?page=3`);
	await expect(page.getByRole('status', { name: 'Loading' })).toHaveCount(0);
	// The third page is the one in the middle of the view, laid out in a column on a phone or in rows on a desktop.
	const pages = page.locator('article[data-page]').locator('visible=true');
	const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
	function isInMiddle(box: { x: number; y: number; width: number; height: number } | null) {
		if (!box) return false;
		const [x, y] = [width / 2, height / 2];
		return box.x <= x && x <= box.x + box.width && box.y <= y && y <= box.y + box.height;
	}
	await expect
		.poll(async () => [
			isInMiddle(await pages.nth(1).boundingBox()),
			isInMiddle(await pages.nth(2).boundingBox())
		])
		.toEqual([false, true]);
});
