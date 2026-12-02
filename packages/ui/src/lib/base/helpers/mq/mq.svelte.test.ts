// MQ as the app reads it in place of its own window width (#431). The app called a window 768 px wide or more a
// desktop (`innerWidth >= 768`), so MQ must draw the line in the same place: 767 px is still the sm bucket, 768 px is
// md, and the bucket follows the window as it is resized. What is checked is what `mq` reports after a resize.
import { afterAll, describe, expect, it } from 'vite-plus/test';
import { mq } from './mq.svelte.ts';

const original = { matchMedia: window.matchMedia, innerWidth: window.innerWidth };

// The browser's answer to MQ's queries (min-width and max-width in px) for a window this wide.
function matchMediaAt(width: number) {
	return (query: string) => {
		const min = /min-width:\s*([\d.]+)px/.exec(query);
		const max = /max-width:\s*([\d.]+)px/.exec(query);
		const matches = (!min || width >= Number(min[1])) && (!max || width <= Number(max[1]));
		return {
			matches,
			media: query,
			onchange: null,
			addEventListener() {},
			removeEventListener() {},
			addListener() {},
			removeListener() {},
			dispatchEvent: () => false
		} as MediaQueryList;
	};
}

// Resize the window and wait the one frame MQ waits before it reads the new width.
async function resizeTo(width: number) {
	Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
	window.matchMedia = matchMediaAt(width);
	window.dispatchEvent(new Event('resize'));
	await new Promise((done) => requestAnimationFrame(done));
}

afterAll(() => {
	Object.defineProperty(window, 'innerWidth', { configurable: true, value: original.innerWidth });
	window.matchMedia = original.matchMedia;
});

describe('mq', () => {
	it.each([
		{ width: 390, bucket: 'sm', isSm: true },
		{ width: 767, bucket: 'sm', isSm: true },
		{ width: 768, bucket: 'md', isSm: false },
		{ width: 1440, bucket: 'xl', isSm: false }
	])('puts a $width px window in the $bucket bucket', async ({ width, bucket, isSm }) => {
		await resizeTo(width);

		expect(mq.bucket).toBe(bucket);
		expect(mq.sm).toBe(isSm);
	});

	it('follows the window back and forth across 768 px', async () => {
		await resizeTo(1440);
		expect(mq.sm).toBe(false);

		await resizeTo(767);
		expect(mq.sm).toBe(true);

		await resizeTo(768);
		expect(mq.sm).toBe(false);
	});
});
