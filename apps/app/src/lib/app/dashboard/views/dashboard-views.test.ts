// Each dashboard list builds one layout, for the screen in use (#479): the phone's rows on a phone, the desktop's
// table on a desktop, picked with the library's MQ. Before, both were built and CSS hid one, so 126 customers made
// 252 rows on every screen. What is counted is what a person reads: each customer's name, drawn once.
//
// The Customers list also builds only the rows on screen and one screen more above and below (#484), through the
// library's List: of 500 customers, the ones that fit a scroll box of a known height, twice over. Projects, Team,
// Transport and Facilities do the same (#485). jsdom lays nothing out, so the box's height comes from a stand-in for
// the browser's ResizeObserver.
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { tick } from 'svelte';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { toState } from '../../../../test-state.svelte';
import DashboardList from './dashboard-views.svelte';
import {
	withLook,
	withRows,
	type RowsState,
	type DatasetType,
	type FacilityType,
	type LookState,
	type ProjectType,
	type TeamMemberType,
	type TransportType
} from '#lib/app';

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

// What a tap on a row asks of the app: open a project, or a record.
const open = vi.fn();
const openRecord = vi.fn();

beforeEach(() => {
	vi.stubGlobal('ResizeObserver', SizedObserver);
	open.mockClear();
	openRecord.mockClear();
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

// The app's two states as far as a list reads them, as one stand-in for both: where the User is (the look state) and
// the lists (the rows state), in the list view, Customers unless told.
type StandInType = LookState & RowsState;

function createLook(customers = CUSTOMERS, more: Partial<StandInType> = {}) {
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
		open,
		openRecord,
		progressOf: () => 0,
		...more
	}) as unknown as StandInType;
}

const DAY = '2026-11-29T09:00:00.000Z';

function toProject(title: string, index: number): ProjectType {
	return {
		id: `p${index}`,
		title,
		subtitle: '',
		type: '',
		client: '',
		stops: [],
		location: '',
		created: DAY,
		updated: DAY,
		status: 'Draft',
		team: [],
		progress: 0
	};
}

function toMember(name: string): TeamMemberType {
	return {
		rank: 0,
		name,
		title: '',
		label: '',
		role: 'team',
		phone: '',
		email: '',
		location: '',
		href: ''
	};
}

function toTransport(name: string): TransportType {
	return { name, type: 'Sea', mode: 'Vessel', source: 'manual' };
}

function toFacility(name: string): FacilityType {
	return { name, kind: 'Port', city: '' };
}

// The other lists (#485), each as its own 500 rows named like the customers, in the look as that list holds them.
const LISTS = {
	projects: { projects: MANY.map(toProject) },
	team: { members: MANY.map(toMember) },
	transport: { transports: MANY.map(toTransport) },
	facilities: { facilities: MANY.map(toFacility) }
} satisfies Partial<Record<DatasetType, Partial<RowsState>>>;

// Each list's row height with its line, on a phone and in the desktop's table, as the app gives them.
const ROW_HEIGHTS: Record<keyof typeof LISTS, { phone: number; desktop: number }> = {
	projects: { phone: 113, desktop: 68 },
	team: { phone: 101, desktop: 68 },
	transport: { phone: 101, desktop: 63 },
	facilities: { phone: 101, desktop: 63 }
};

// Resize the window as a person does, wait the one frame MQ waits before it reads the new width, then let the list
// draw again. The test setup's stand-in for matchMedia matches nothing, so MQ reads the window's width itself.
async function resizeTo(width: number) {
	Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
	window.dispatchEvent(new Event('resize'));
	await new Promise((done) => requestAnimationFrame(done));
	await settle();
}

async function draw(customers = CUSTOMERS, more: Partial<StandInType> = {}) {
	const standIn = createLook(customers, more);
	render(
		withRows(
			withLook(DashboardList, () => standIn),
			() => standIn
		)
	);
	await settle();
}

// One of the other lists, its 500 rows.
async function drawList(dataset: keyof typeof LISTS) {
	return draw([], { dataset, ...LISTS[dataset] });
}

/** The rows built now, by the number in each name: every list's rows are named like the customers. */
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

	// Two screens' worth: the rows the box shows and as many below, give or take the one each edge touches.
	function expectTwoScreens(rows: number[], height: number) {
		expect(rows[0]).toBe(1);
		expect(rows.length).toBeGreaterThanOrEqual(Math.floor((BOX * 2) / height));
		expect(rows.length).toBeLessThanOrEqual(Math.ceil((BOX * 2) / height) + 1);
		expect(rows).not.toContain(100);
	}

	for (const dataset of Object.keys(LISTS) as (keyof typeof LISTS)[]) {
		it(`builds only the ${dataset} on screen and one screen more on a phone, of 500`, async () => {
			await resizeTo(390);
			await drawList(dataset);

			expect(screen.queryByRole('table')).toBeNull();
			expectTwoScreens(built(), ROW_HEIGHTS[dataset].phone);
		});

		it(`builds only the ${dataset} on screen and one screen more on a desktop, of 500`, async () => {
			await resizeTo(1440);
			await drawList(dataset);

			const table = screen.getByRole('table');
			const names = within(table).getAllByText(/^Customer \d+$/);
			expectTwoScreens(
				names.map((each) => Number(each.textContent?.slice(9))),
				ROW_HEIGHTS[dataset].desktop
			);
		});
	}

	// What a tap on the third row opens, in each list.
	const OPENS: Record<keyof typeof LISTS, () => void> = {
		projects: () => expect(open).toHaveBeenCalledWith('p2'),
		team: () => expect(openRecord).toHaveBeenCalledWith('team', 'Customer 3'),
		transport: () => expect(openRecord).toHaveBeenCalledWith('transport', 'Customer 3'),
		facilities: () => expect(openRecord).toHaveBeenCalledWith('facilities', 'Customer 3')
	};

	for (const dataset of Object.keys(LISTS) as (keyof typeof LISTS)[]) {
		for (const [screenName, width] of [
			['phone', 390],
			['desktop table', 1440]
		] as const) {
			it(`opens what a row is with a tap on it, in the ${dataset} on a ${screenName}`, async () => {
				await resizeTo(width);
				await drawList(dataset);
				await fireEvent.click(screen.getByText('Customer 3'));
				OPENS[dataset]();
			});
		}
	}

	it("opens a row's menu with a tap on its ⋮, not the row", async () => {
		await resizeTo(1440);
		await drawList('projects');
		// A row is hidden until a browser has measured it, which jsdom never does: its ⋮ is found by its label.
		const more = screen.getByLabelText('More for Customer 3');
		await fireEvent.click(more);
		expect(more.getAttribute('aria-expanded')).toBe('true');
		expect(open).not.toHaveBeenCalled();
	});
});
