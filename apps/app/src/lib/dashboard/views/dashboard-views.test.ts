// Each dashboard list builds one layout, for the screen in use (#479): the phone's rows on a phone, the desktop's
// table on a desktop, picked with the library's MQ. Before, both were built and CSS hid one, so 126 customers made
// 252 rows on every screen. What is counted is what a person reads: each customer's name, drawn once.
//
// The Customers list also builds only the rows on screen and one screen more above and below (#484), through the
// library's List: of 500 customers, the ones that fit a scroll box of a known height, twice over. jsdom lays nothing
// out, so the box's height comes from a stand-in for the browser's ResizeObserver.
import { render, screen, within } from '@testing-library/svelte';
import { tick } from 'svelte';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { toState } from '../../../test-state.svelte';
import DashboardList from './dashboard-views.svelte';
import { withLook, type LookState } from '#lib';

const CUSTOMERS = ['Gulf Freight', 'Harbor Lines', 'Port Star'];

const MANY = Array.from({ length: 500 }, (_, index) => `Customer ${index + 1}`);

const WIDTH = window.innerWidth;

/** The list's scroll box is this tall: four of the phone's rows (101), or six of the desktop table's (68). */
const BOX = 404;

// A browser's ResizeObserver as far as the list hears it: the scroll box the list is in is reported once, at its
// height; nothing else has a size until a browser lays it out.
class SizedObserver {
	#report: ResizeObserverCallback;
	constructor(report: ResizeObserverCallback) {
		this.#report = report;
	}
	observe(target: Element) {
		const height = target.classList.contains('scroller') ? BOX : 0;
		queueMicrotask(() =>
			this.#report(
				[{ target, contentRect: { width: 390, height } } as unknown as ResizeObserverEntry],
				this as unknown as ResizeObserver
			)
		);
	}
	unobserve() {}
	disconnect() {}
}

beforeEach(() => {
	vi.stubGlobal('ResizeObserver', SizedObserver);
});

afterEach(() => {
	vi.unstubAllGlobals();
});

// Let the list find its scroll box, the box report its height and the rows draw.
async function settle() {
	for (let turn = 0; turn < 5; turn++) {
		await tick();
		await new Promise((done) => setTimeout(done));
	}
}

// The app's state as far as the Customers list reads it, in its list view.
function createLook(customers = CUSTOMERS) {
	return toState({
		dataset: 'customers',
		filter: 'All',
		view: 'table',
		projects: [],
		customers,
		added: [],
		members: [],
		transports: [],
		facilities: [],
		workspaces: {},
		pins: [],
		open: vi.fn(),
		openRecord: vi.fn()
	}) as unknown as LookState;
}

// Resize the window as a person does, wait the one frame MQ waits before it reads the new width, then let the list
// draw again. The test setup's stand-in for matchMedia matches nothing, so MQ reads the window's width itself.
async function resizeTo(width: number) {
	Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
	window.dispatchEvent(new Event('resize'));
	await new Promise((done) => requestAnimationFrame(done));
	await settle();
}

async function draw(customers = CUSTOMERS) {
	render(withLook(DashboardList, () => createLook(customers)));
	await settle();
}

/** The customers built now, by the number in each name. */
function built() {
	return screen.getAllByText(/^Customer \d+$/).map((each) => Number(each.textContent?.slice(9)));
}

afterAll(() => {
	Object.defineProperty(window, 'innerWidth', { configurable: true, value: WIDTH });
});

function expectEachNameOnce() {
	for (const name of CUSTOMERS) expect(screen.getAllByText(name)).toHaveLength(1);
}

function expectPhoneList() {
	expect(screen.queryByRole('table')).toBeNull();
	expectEachNameOnce();
}

function expectDesktopTable() {
	const table = screen.getByRole('table');
	for (const name of CUSTOMERS) expect(within(table).getAllByText(name)).toHaveLength(1);
	expectEachNameOnce();
}

describe('the dashboard list', () => {
	it('builds only the phone rows on a phone', async () => {
		await resizeTo(390);
		await draw();

		expectPhoneList();
	});

	it('builds only the table rows on a desktop', async () => {
		await resizeTo(1440);
		await draw();

		expectDesktopTable();
	});

	it('switches layout when a desktop window turns narrow and back, with no reload', async () => {
		await resizeTo(1440);
		await draw();
		expectDesktopTable();

		await resizeTo(767);
		expectPhoneList();

		await resizeTo(768);
		expectDesktopTable();
	});

	it('builds only the customers on screen and one screen more on a phone, of 500', async () => {
		await resizeTo(390);
		await draw(MANY);

		// Four rows of 101 show in the box and four wait below: eight, or nine with the one the strip's edge touches.
		const rows = built();
		expect(rows[0]).toBe(1);
		expect(rows.length).toBeGreaterThanOrEqual(8);
		expect(rows.length).toBeLessThanOrEqual(9);
	});

	it('builds only the customers on screen and one screen more on a desktop, of 500', async () => {
		await resizeTo(1440);
		await draw(MANY);

		// Six rows of 68 show in the box and six wait below: twelve, or thirteen.
		const rows = within(screen.getByRole('table')).getAllByText(/^Customer \d+$/);
		expect(rows[0].textContent).toBe('Customer 1');
		expect(rows.length).toBeGreaterThanOrEqual(12);
		expect(rows.length).toBeLessThanOrEqual(13);
	});
});
