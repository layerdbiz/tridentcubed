// The list (#484): it builds only the rows on screen, plus a strip above and below, however many it is given. These
// tests count the rows built in a scroll box of a known height, as it stands and as it scrolls. jsdom lays nothing
// out, so the box's height is handed in through a stand-in for the browser's ResizeObserver, and each row is taken
// to be as tall as the list is told.
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { createRawSnippet, tick, type ComponentProps } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import List from './list.svelte';

/** The scroll box is 300 tall and every row 50, so six rows fill one screen. */
const SCREEN = 300;
const ROW = 50;

const CUSTOMERS = Array.from({ length: 1000 }, (_, index) => `Customer ${index + 1}`);

/** The same thousand rows, every 25th a heading over the 24 after it: Heading 1 at row 1, Heading 2 at row 26. */
const HEADED = CUSTOMERS.map((name, index) => (index % 25 ? name : `Heading ${index / 25 + 1}`));

const row = createRawSnippet<[string, number]>((item) => ({
	render: () => `<span>${item()}</span>`
}));

// A browser's ResizeObserver as far as the list hears it: each thing observed is reported once. The scroll box is
// one screen tall; nothing else has a size until a browser lays it out.
class SizedObserver {
	#report: ResizeObserverCallback;
	constructor(report: ResizeObserverCallback) {
		this.#report = report;
	}
	observe(target: Element) {
		const height = target.classList.contains('scroller') ? SCREEN : 0;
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

beforeEach(() => {
	vi.stubGlobal('ResizeObserver', SizedObserver);
	// The list is set inside the library's Scroller: the box it scrolls in.
	box = document.createElement('div');
	box.className = 'scroller';
	document.body.append(box);
});

afterEach(() => {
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

async function draw(props: Partial<ComponentProps<typeof List<string>>> = {}) {
	const view = render(List<string>, {
		target: box,
		props: { items: CUSTOMERS, rowHeight: ROW, children: row, ...props }
	});
	await settle();
	return view;
}

// Scroll, then wait until the scroll has stopped: while it moves, the strip is built only on the side it moves to.
async function scrollTo(top: number) {
	box.scrollTop = top;
	await fireEvent.scroll(box);
	await new Promise((done) => setTimeout(done, 200));
	await settle();
}

/** The customers built now, by the number in each name. */
function built() {
	return screen.getAllByText(/^Customer \d+$/).map((each) => Number(each.textContent?.slice(9)));
}

describe('List', () => {
	it('builds the rows on screen and one screen more, of a thousand', async () => {
		await draw();

		// Six rows show and six wait below: twelve, or thirteen with the one the strip's edge touches.
		const rows = built();
		expect(rows[0]).toBe(1);
		expect(rows.length).toBeGreaterThanOrEqual(12);
		expect(rows.length).toBeLessThanOrEqual(13);
	});

	it('scrolled to the middle, builds one screen above and below what shows and drops the rest', async () => {
		await draw();

		// 5,000 down, rows 101 to 106 show; a screen each way is 95 to 112, give or take the rows the edges touch.
		await scrollTo(5000);
		const rows = built();
		expect(rows).toContain(101);
		expect(rows).toContain(106);
		expect(rows[0]).toBeGreaterThanOrEqual(94);
		expect(rows[0]).toBeLessThanOrEqual(95);
		expect(rows.at(-1)).toBeGreaterThanOrEqual(112);
		expect(rows.at(-1)).toBeLessThanOrEqual(113);
		expect(screen.queryByText('Customer 1')).toBeNull();
	});

	it('keeps the rows under the padding of the scroll box built while it scrolls back up', async () => {
		// The box shows 400, of which 100 is its own padding: room a bar floats over, where rows still show.
		Object.defineProperty(box, 'clientHeight', { configurable: true, value: SCREEN + 100 });
		await draw();
		await scrollTo(5000);

		// Scrolling up, the strip is built above only; rows 101 to 106 show, and 107 and 108 under the padding.
		box.scrollTop = 4990;
		await fireEvent.scroll(box);
		await settle();
		expect(built().at(-1)).toBeGreaterThanOrEqual(108);
	});

	it('jumped to the end, builds the last rows', async () => {
		await draw();

		await scrollTo(1000 * ROW - SCREEN);
		const rows = built();
		expect(rows.at(-1)).toBe(1000);
		expect(rows[0]).toBeGreaterThanOrEqual(988);
	});

	it('builds as many screens more as it is told', async () => {
		await draw({ buffer: 3 });

		// Six rows show and three screens wait below: twenty-four, or twenty-five.
		const rows = built();
		expect(rows.length).toBeGreaterThanOrEqual(24);
		expect(rows.length).toBeLessThanOrEqual(25);
	});

	it('builds every row of a list shorter than the screen', async () => {
		await draw({ items: CUSTOMERS.slice(0, 3) });

		expect(built()).toEqual([1, 2, 3]);
	});

	it('is a list of rows, each with the attributes its place gives it', async () => {
		const open = vi.fn();
		await draw({
			rowProps: (item) => ({ class: 'place-row', onclick: () => open(item) })
		});

		// A row is hidden until a browser has measured it, which jsdom never does.
		const rows = within(screen.getByRole('list')).getAllByRole('listitem', { hidden: true });
		expect(rows[0].className).toContain('place-row');
		await fireEvent.click(rows[1]);
		expect(open).toHaveBeenCalledWith('Customer 2');
	});

	it('as a table, draws the heading row and only the rows on screen and one screen more', async () => {
		const head = createRawSnippet(() => ({ render: () => '<th>Customer</th>' }));
		const cells = createRawSnippet<[string, number]>((item) => ({
			render: () => `<td>${item()}</td>`
		}));
		await draw({ variant: 'table', head, children: cells });

		const table = screen.getByRole('table');
		expect(within(table).getByRole('columnheader', { name: 'Customer' })).toBeTruthy();
		// The heading row and the twelve or thirteen built.
		const rows = within(table).getAllByRole('row', { hidden: true });
		expect(rows.length).toBeGreaterThanOrEqual(13);
		expect(rows.length).toBeLessThanOrEqual(14);
		expect(within(rows[1]).getByText('Customer 1').tagName).toBe('TD');
	});

	it('as a table told its columns, hands the same widths to the heading row and every row', async () => {
		const cells = createRawSnippet<[string, number]>((item) => ({
			render: () => `<td>${item()}</td>`
		}));
		await draw({ variant: 'table', children: cells, columns: '4rem 2fr 5rem' });

		const table = screen.getByRole('table');
		expect(table.className).toContain('list-columns');
		expect(table.style.getPropertyValue('--list-columns')).toBe('4rem 2fr 5rem');
	});

	it('leaves a fixed box inside a row placed against the screen, not the row', async () => {
		await draw({ items: CUSTOMERS.slice(0, 3) });

		// A row walled off from the page's layout would hold a fixed box, such as an open menu, inside itself.
		const row = screen.getAllByRole('listitem', { hidden: true })[0];
		expect(row.style.contain).toBe('style');
	});

	it('takes its look from outside, on its box', async () => {
		await draw({ class: 'place-list', primary: true, sm: true });

		const list = box.querySelector('.list') as HTMLElement;
		expect(list.className).toContain('place-list');
		expect(list.className).toContain('primary');
		expect(list.className).toContain('sm');
	});

	it('draws a line behind every row unless told not to', async () => {
		const view = await draw();
		const list = box.querySelector('.list') as HTMLElement;
		expect(list.className).toContain('list-lines');
		expect(list.style.getPropertyValue('--list-row')).toBe('50px');

		await view.rerender({ hasLines: false });
		expect(list.className).not.toContain('list-lines');
	});

	it('draws no line under its last row', async () => {
		await draw({ items: CUSTOMERS.slice(0, 3) });

		const rows = screen.getAllByRole('listitem', { hidden: true });
		expect(rows.map((each) => each.className.includes('list-last'))).toEqual([false, false, true]);
	});

	it('with no items shows its name, or the words it is given', async () => {
		const view = await draw({ items: [] });
		expect(screen.getByText('list')).toBeTruthy();

		await view.rerender({ label: 'Calm waters.' });
		expect(screen.getByText('Calm waters.')).toBeTruthy();
	});

	it('keeps the heading over the rows at the top built and stuck there, under what sticks above', async () => {
		// A heading every 25 rows: Heading 1 at row 1, Heading 5 at row 101. 5,600 down, rows 113 to 118 show, under
		// Heading 5, which stands at 5,000, above the strip built over them.
		await draw({ isHeading: (item) => item.startsWith('Heading'), items: HEADED, headingTop: 40 });
		await scrollTo(5600);

		const rows = screen.getAllByRole('listitem', { hidden: true });
		const stuck = rows.filter((each) => each.style.position === 'sticky');
		expect(stuck.map((each) => each.textContent)).toEqual(['Heading 5']);
		expect(stuck[0].style.top).toBe('40px');
		expect(screen.queryByText('Heading 4')).toBeNull();
		expect(built()).not.toContain(101);
	});

	it('marks every heading built, and sticks the first while the list stands at its top', async () => {
		await draw({ isHeading: (item) => item.startsWith('Heading'), items: HEADED });

		const rows = screen.getAllByRole('listitem', { hidden: true });
		expect(rows[0].textContent).toBe('Heading 1');
		expect(rows[0].className).toContain('list-heading');
		expect(rows[0].style.position).toBe('sticky');
		expect(rows[0].style.top).toBe('0px');
		expect(rows[1].className).not.toContain('list-heading');
		expect(rows[1].style.position).not.toBe('sticky');
	});

	it('sticks the right heading when headings come in after a scroll without them', async () => {
		// A list with no headings (a Log's Projects tab) scrolled 5,600 down, then given headings (its All tab).
		const view = await draw();
		await scrollTo(5600);
		await view.rerender({ isHeading: (item: string) => item.startsWith('Heading'), items: HEADED });
		await settle();

		const rows = screen.getAllByRole('listitem', { hidden: true });
		const stuck = rows.filter((each) => each.style.position === 'sticky');
		expect(stuck.map((each) => each.textContent)).toEqual(['Heading 5']);
	});

	it('sticks nothing without headings', async () => {
		await draw();
		await scrollTo(5600);

		const rows = screen.getAllByRole('listitem', { hidden: true });
		expect(rows.some((each) => each.style.position === 'sticky')).toBe(false);
	});

	it('builds the new rows when its items change, each named by its key', async () => {
		const view = await draw({ items: CUSTOMERS.slice(0, 3), key: (item) => item });

		await view.rerender({ items: ['Customer 7', 'Customer 8'] });
		await settle();
		expect(built()).toEqual([7, 8]);
	});
});
