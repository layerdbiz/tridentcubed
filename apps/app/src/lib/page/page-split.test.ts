// The sheet the dashboard and every Page view share (#554, Justin, 2026-11-30). Its lowest rest on a phone stands as
// far over the bar as the bar stands over the bottom of the screen, and over its last 120 px down what it holds
// fades out, with the handle left, so the map or picture over it shows whole; faded out, the whole strip drags.
import { createRawSnippet, tick } from 'svelte';
import { fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { pickTryChoice } from '#lib/try/try.state.svelte.js';
import PageSplit from './page-split.svelte';

const HEAD = createRawSnippet(() => ({ render: () => '<p>Over the sheet</p>' }));
const BODY = createRawSnippet(() => ({ render: () => '<p>What it holds</p>' }));
// A phone 844 px tall; its bar is 56 px tall and 14 px over the bottom (lib/shell/shell-bar.svelte).
const SCREEN = 844;
const LOWEST = SCREEN - 14 - 56 - 14;

beforeEach(() => {
	vi.stubGlobal('innerHeight', SCREEN);
	pickTryChoice('fade', 'plain');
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
	return {
		top,
		sheet,
		content: container.querySelector<HTMLElement>('[data-sheet-content]')!
	};
}

describe('the sheet at the bottom', () => {
	it('rests as far over the bar as the bar is over the bottom of the screen', () => {
		const { top } = show(2);
		expect(top.style.height).toBe(`${LOWEST}px`);
	});

	it('fades what it holds out at its lowest, and keeps it at its other rests', () => {
		const lowest = show(2).content;
		expect(lowest.style.opacity).toBe('0');
		expect(lowest.inert).toBe(true);
		document.body.innerHTML = '';
		const highest = show(0).content;
		expect(highest.style.opacity).toBe('1');
		expect(highest.inert).toBe(false);
	});

	it('sweeps a soft edge down through what it holds, in the gradient mask version', () => {
		pickTryChoice('fade', 'mask');
		const { content } = show(2);
		expect(content.style.maskImage).toContain('linear-gradient');
		// Faded out, the edge has reached the bottom of the screen: the 84 px of sheet that show are all clear.
		expect(content.style.getPropertyValue('--sheet-sweep')).toBe(`${SCREEN - LOWEST}px`);
		expect(content.style.opacity).toBe('');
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
