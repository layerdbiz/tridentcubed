// The sheet the dashboard and every Page view share (#554, Justin, 2026-11-30). Its lowest rest on a phone stands as
// far over the bar as the bar stands over the bottom of the screen, and from its middle rest down to its lowest what
// it holds fades out from the bottom up behind a soft edge, with the handle left, so the map or picture over it
// shows whole; faded out, the whole strip drags.
import { createRawSnippet, tick } from 'svelte';
import { fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import PageSplit from './page-split.svelte';

const HEAD = createRawSnippet(() => ({ render: () => '<p>Over the sheet</p>' }));
const BODY = createRawSnippet(() => ({ render: () => '<p>What it holds</p>' }));
// A phone 844 px tall; its bar is 56 px tall and 14 px over the bottom (lib/app/shell/shell-bar.svelte).
const SCREEN = 844;
const LOWEST = SCREEN - 14 - 56 - 14;
// Its middle rest: halfway between the first, a little over a third of the way down, and the lowest.
const MIDDLE = (SCREEN * 0.35 + LOWEST) / 2;
// A short sheet's handle, over what it holds, and how soft the fade's edge is.
const HANDLE = 16;
const EDGE = 48;

beforeEach(() => {
	vi.stubGlobal('innerHeight', SCREEN);
	// jsdom has no pointer capture.
	if (!('setPointerCapture' in Element.prototype)) {
		Object.defineProperty(Element.prototype, 'setPointerCapture', { value: () => {} });
	}
});

afterEach(() => vi.unstubAllGlobals());

function show(rest: number) {
	const { container } = render(PageSplit, {
		props: { head: HEAD, children: BODY, isWide: false, isTight: true, rest }
	});
	const [top, sheet] = container.querySelectorAll('section');
	const content = container.querySelector<HTMLElement>('[data-sheet-content]')!;
	return {
		top,
		sheet,
		content,
		handle: container.querySelector<HTMLElement>('[data-sheet-handle]')!,
		// Where the fade's edge is, down from the top of what the sheet holds: over it shows, under it is clear.
		edge: () => parseFloat(content.style.getPropertyValue('--sheet-edge')),
		// How tall what it holds is, from its top to the bottom of the screen.
		tall: () => SCREEN - parseFloat(top.style.height) - HANDLE
	};
}

describe('the sheet at the bottom', () => {
	it('rests as far over the bar as the bar is over the bottom of the screen', () => {
		const { top } = show(2);
		expect(top.style.height).toBe(`${LOWEST}px`);
	});

	it('shows all it holds at its middle rest and over it', () => {
		for (const rest of [0, 1]) {
			const { content, edge, tall } = show(rest);
			expect(content.style.maskImage).toMatch(/^linear-gradient\(to bottom, black/);
			// The soft edge starts under the bottom of what it holds.
			expect(edge() - EDGE).toBeGreaterThanOrEqual(tall() - 0.01);
			expect(content.inert).toBe(false);
			document.body.innerHTML = '';
		}
	});

	it('fades all it holds out at its lowest, and takes no taps there', () => {
		const { content, edge } = show(2);
		expect(edge()).toBe(0);
		expect(content.inert).toBe(true);
	});

	it('starts fading from the bottom up with the first drag down from its middle rest', async () => {
		const { top, handle, edge, tall } = show(1);
		expect(parseFloat(top.style.height)).toBeCloseTo(MIDDLE);
		await fireEvent.pointerDown(handle, { clientY: MIDDLE + 4, pointerId: 1 });
		const edges: number[] = [];
		for (const down of [20, 60, 120, 200]) {
			await fireEvent.pointerMove(handle, { clientY: MIDDLE + 4 + down, pointerId: 1 });
			await tick();
			edges.push(edge());
			// The bottom of what it holds is clear, and its top still shows.
			expect(edge()).toBeLessThan(tall());
			expect(edge()).toBeGreaterThan(0);
		}
		// The edge rises through what it holds, and goes back down the same way as it is dragged back up.
		expect(edges).toEqual([...edges].sort((a, b) => b - a));
		await fireEvent.pointerMove(handle, { clientY: MIDDLE + 4 + 60, pointerId: 1 });
		await tick();
		expect(edge()).toBe(edges[1]);
	});

	it('drags from anywhere on the strip once it has faded out', async () => {
		const { top, sheet } = show(2);
		await fireEvent.pointerDown(sheet, { clientY: LOWEST + 40, pointerId: 1 });
		await fireEvent.pointerMove(sheet, { clientY: LOWEST - 160, pointerId: 1 });
		await tick();
		expect(top.style.height).toBe(`${LOWEST - 200}px`);
	});

	it('drags only by its handle while what it holds shows', async () => {
		const { top, content } = show(0);
		const before = top.style.height;
		await fireEvent.pointerDown(screen.getByText('What it holds'), { clientY: 400, pointerId: 1 });
		await fireEvent.pointerMove(content, { clientY: 600, pointerId: 1 });
		expect(top.style.height).toBe(before);
	});
});
