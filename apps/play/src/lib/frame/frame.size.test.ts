// @vitest-environment jsdom
import { describe, expect, test } from 'vite-plus/test';
import { fixWindowHeight, toFixedHeight, toFoundKind } from './frame.size';

describe('toFoundKind', () => {
	test('a thing whose right edge follows the frame is a page', () => {
		expect(
			toFoundKind(
				{ left: 0, right: 393, bottom: 900 },
				{ left: 0, right: 633, bottom: 700 },
				[393, 633]
			)
		).toBe('page');
	});

	test('a page centred in its frame moves half the way, and is still a page', () => {
		expect(
			toFoundKind(
				{ left: 235, right: 1235, bottom: 900 },
				{ left: 355, right: 1355, bottom: 900 },
				[1470, 1710]
			)
		).toBe('page');
	});

	test('a thing that keeps its own width is a component', () => {
		expect(
			toFoundKind(
				{ left: 0, right: 120, bottom: 40 },
				{ left: 0, right: 120, bottom: 40 },
				[393, 633]
			)
		).toBe('component');
	});

	test('a page with something wider than its screen in it is still a page', () => {
		expect(
			toFoundKind(
				{ left: 0, right: 1200, bottom: 900 },
				{ left: 0, right: 1200, bottom: 800 },
				[393, 633]
			)
		).toBe('page');
	});

	test('nothing drawn is neither', () => {
		expect(toFoundKind(null, { left: 0, right: 120, bottom: 40 }, [393, 633])).toBe(null);
	});
});

describe('toFixedHeight', () => {
	test('screen heights become the device height in pixels', () => {
		expect(toFixedHeight('100vh', 800)).toBe('800px');
		expect(toFixedHeight('50dvh', 800)).toBe('400px');
		expect(toFixedHeight('calc(100svh - 4rem)', 800)).toBe('calc(800px - 4rem)');
		expect(toFixedHeight('max(.5lvh, 10px)', 800)).toBe('max(4px, 10px)');
	});

	test('anything else is left as it is', () => {
		expect(toFixedHeight('100vw', 800)).toBe('100vw');
		expect(toFixedHeight('12px', 800)).toBe('12px');
	});
});

describe('fixWindowHeight', () => {
	test("tells the page's script its window is the device's height, and puts it back", () => {
		const own = window.innerHeight;
		let resized = 0;
		const onResize = () => (resized += 1);
		window.addEventListener('resize', onResize);
		fixWindowHeight(window, 852);
		expect(window.innerHeight).toBe(852);
		fixWindowHeight(window, 852);
		expect(resized).toBe(1);
		fixWindowHeight(window, null);
		expect(window.innerHeight).toBe(own);
		expect(resized).toBe(2);
		window.removeEventListener('resize', onResize);
	});
});
