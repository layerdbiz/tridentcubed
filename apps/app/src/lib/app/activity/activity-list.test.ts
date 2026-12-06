// The Activity Log's list builds only the rows on screen and one screen more above and below (#485), through the
// app's List, as every dashboard list does: of 500 lines, the ones that fit a scroll box of a known height, twice
// over, one by one or in groups. Its day headings still stick to the top of the box over the rows under them, an open
// group is still open after it scrolls away and back, and a tap on a line still opens what it is about. jsdom lays
// nothing out, so the box's height comes from a stand-in for the browser's ResizeObserver, and every row is taken to be
// as tall as the list is told.
import { fireEvent, render, screen } from '@testing-library/svelte';
import { tick } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { toState } from '../../../test-state.svelte';
import ActivityList from './activity-list.svelte';
import {
	withLook,
	withRows,
	type ActivityEventType,
	type LookState,
	type RowsState
} from '#lib/app';

/** The scroll box is 310 tall: five of the list's rows (62). */
const BOX = 310;
const ROW = 62;

/** Half past eleven at night, so a line every half hour fills Today with 48, Yesterday with 48, and more before. */
const NOW = new Date(2026, 10, 29, 23, 30).getTime();

// 500 sign-ins, newest first, half an hour apart, by Ann and Ben in turn: each one its own group when grouped.
const EVENTS: ActivityEventType[] = Array.from({ length: 500 }, (_, index) => ({
	id: `line-${index + 1}`,
	kind: 'signIn',
	at: new Date(NOW - index * 30 * 60_000).toISOString(),
	who: index % 2 ? 'Ben Ito' : 'Ann Lee',
	userId: index % 2 ? 'ben' : 'ann'
}));

// A browser's ResizeObserver as far as the list hears it: the scroll box is reported once, at its height; nothing
// else has a size until a browser lays it out.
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

let box: HTMLElement;

// What a tap on a line asks of the app: open a record.
const openRecord = vi.fn();

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(NOW);
	vi.stubGlobal('ResizeObserver', SizedObserver);
	// The Log is set inside the library's Scroller: the box it scrolls in.
	box = document.createElement('div');
	box.className = 'scroller';
	document.body.append(box);
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	box.remove();
});

// Let the list find its scroll box, the box report its height and the rows draw.
async function settle() {
	for (let turn = 0; turn < 5; turn++) {
		await tick();
		await new Promise((done) => setTimeout(done));
	}
}

// Scroll, then wait until the scroll has stopped: while it moves, the strip is built only on the side it moves to.
async function scrollTo(top: number) {
	box.scrollTop = top;
	await fireEvent.scroll(box);
	await new Promise((done) => setTimeout(done, 200));
	await settle();
}

// Where the User is, as far as the Log reads it: what a tap opens.
function createLook() {
	return toState({ open: vi.fn(), openRecord }) as unknown as LookState;
}

// The rows, as far as the Log reads them: who is signed in, the team and the projects.
function createRows() {
	return toState({
		me: { name: 'Ann Lee' },
		members: [],
		projects: [],
		has: () => true
	}) as unknown as RowsState;
}

async function draw(isGrouped: boolean) {
	render(withRows(withLook(ActivityList, createLook), createRows), {
		target: box,
		props: { events: EVENTS, isFull: true, isGrouped }
	});
	await settle();
}

/** The top rows built now: every line or group, headings left out. */
function built() {
	return screen
		.getAllByRole('listitem', { hidden: true })
		.filter((each) => each.parentElement?.parentElement?.classList.contains('list'))
		.filter((each) => !each.classList.contains('list-heading'));
}

function headings() {
	return screen
		.getAllByRole('listitem', { hidden: true })
		.filter((each) => each.classList.contains('list-heading'));
}

describe('the Activity Log', () => {
	it('builds only the lines on screen and one screen more, of 500, one by one', async () => {
		await draw(false);

		// Today's heading and four lines show, and five rows wait below: nine lines, or ten.
		const rows = built();
		expect(rows.length).toBeGreaterThanOrEqual(Math.floor((BOX * 2) / ROW) - 1);
		expect(rows.length).toBeLessThanOrEqual(Math.ceil((BOX * 2) / ROW) + 1);
		expect(headings().map((each) => each.textContent?.trim())).toEqual(['Today']);
	});

	it('builds only the groups on screen and one screen more, of 500, grouped', async () => {
		await draw(true);

		const rows = built();
		expect(rows.length).toBeGreaterThanOrEqual(Math.floor((BOX * 2) / ROW) - 1);
		expect(rows.length).toBeLessThanOrEqual(Math.ceil((BOX * 2) / ROW) + 1);
	});

	it("sticks the day's heading over its lines to the top while they scroll under it", async () => {
		await draw(false);

		// Row 61 of the list: Today's heading and 48 lines, Yesterday's heading at row 50, and its lines under it.
		await scrollTo(ROW * 60);
		const stuck = headings().filter((each) => each.style.position === 'sticky');
		expect(stuck.map((each) => each.textContent?.trim())).toEqual(['Yesterday']);
		expect(screen.queryByText('Today')).toBeNull();
	});

	it('opens what a line is about with a tap', async () => {
		await draw(false);

		// A row is hidden until a browser has measured it, which jsdom never does: it is found by its words.
		await fireEvent.click(screen.getAllByText('Ben Ito')[0].closest('button') as HTMLElement);
		expect(openRecord).toHaveBeenCalledWith('team', 'Ben Ito');
	});

	it('keeps an open group open after it scrolls away and back', async () => {
		await draw(true);

		const first = () => document.querySelector('.accordion-head') as HTMLElement;
		await fireEvent.click(first());
		await settle();
		expect(first().getAttribute('aria-expanded')).toBe('true');

		await scrollTo(ROW * 300);
		expect(document.querySelectorAll('.accordion-head[aria-expanded="true"]')).toHaveLength(0);
		await scrollTo(0);
		expect(first().getAttribute('aria-expanded')).toBe('true');
	});

	it('shuts the open group when Group is turned off and on, as before', async () => {
		await draw(true);

		const first = () => document.querySelector('.accordion-head') as HTMLElement;
		await fireEvent.click(first());
		await settle();
		expect(first().getAttribute('aria-expanded')).toBe('true');

		const group = screen.getByRole('button', { name: 'Group', hidden: true });
		await fireEvent.click(group);
		await settle();
		await fireEvent.click(group);
		await settle();
		expect(document.querySelectorAll('.accordion-head[aria-expanded="true"]')).toHaveLength(0);
	});
});
