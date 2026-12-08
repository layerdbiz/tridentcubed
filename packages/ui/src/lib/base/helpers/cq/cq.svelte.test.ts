// CQ is MQ for one box instead of the window (#711): a `Cq` follows the width of the element it is attached to, and
// its Bucket draws the line where Tailwind's container classes do (`@md:` at 28rem), so a piece that branches on
// `cq.md` and one styled with `@md:` change at the same width. What is checked is what a `Cq` reports.
import { afterAll, afterEach, describe, expect, it } from 'vite-plus/test';
import { Cq, toCqBucket } from './cq.svelte.ts';

// jsdom has no ResizeObserver: this one lets a test say how wide the watched box now is.
const watching = new Set<FakeResizeObserver>();

class FakeResizeObserver {
	targets = new Set<Element>();
	constructor(private callback: ResizeObserverCallback) {
		watching.add(this);
	}
	observe(target: Element) {
		this.targets.add(target);
	}
	unobserve(target: Element) {
		this.targets.delete(target);
	}
	disconnect() {
		this.targets.clear();
		watching.delete(this);
	}
}

function resizeTo(target: Element, width: number) {
	for (const observer of watching) {
		if (!observer.targets.has(target)) continue;
		const entry = { target, contentRect: { width } } as unknown as ResizeObserverEntry;
		observer['callback']([entry], observer as unknown as ResizeObserver);
	}
}

const original = { ResizeObserver: globalThis.ResizeObserver };
globalThis.ResizeObserver = FakeResizeObserver as unknown as typeof ResizeObserver;

afterEach(() => {
	document.documentElement.style.fontSize = '';
	globalThis.ResizeObserver = FakeResizeObserver as unknown as typeof ResizeObserver;
});

afterAll(() => {
	globalThis.ResizeObserver = original.ResizeObserver;
});

describe('toCqBucket', () => {
	it('draws the lines where Tailwind container classes do, at a 16 px root', () => {
		expect(toCqBucket(100)).toBe('sm');
		expect(toCqBucket(447)).toBe('sm');
		expect(toCqBucket(448)).toBe('md');
		expect(toCqBucket(511)).toBe('md');
		expect(toCqBucket(512)).toBe('lg');
		expect(toCqBucket(576)).toBe('xl');
		expect(toCqBucket(671)).toBe('xl');
		expect(toCqBucket(672)).toBe('xxl');
		expect(toCqBucket(2000)).toBe('xxl');
	});

	it('reads the sizes in rem, as the classes do, so a bigger root font moves the lines', () => {
		expect(toCqBucket(448, 20)).toBe('sm');
		expect(toCqBucket(560, 20)).toBe('md');
	});
});

describe('Cq', () => {
	it('starts in the smallest Bucket and not ready, before it has measured a box', () => {
		const cq = new Cq();
		expect(cq.width).toBe(0);
		expect(cq.bucket).toBe('sm');
		expect(cq.sm).toBe(true);
		expect(cq.ready).toBe(false);
	});

	it('follows the width of the box it is attached to', () => {
		const cq = new Cq();
		const box = document.createElement('div');
		cq.container(box);

		resizeTo(box, 500);
		expect(cq.width).toBe(500);
		expect(cq.bucket).toBe('md');
		expect([cq.sm, cq.md, cq.lg, cq.xl, cq.xxl]).toEqual([false, true, false, false, false]);
		expect(cq.ready).toBe(true);

		resizeTo(box, 700);
		expect(cq.bucket).toBe('xxl');
		expect(cq.xxl).toBe(true);
	});

	it('reads the root font size when it measures', () => {
		const cq = new Cq();
		const box = document.createElement('div');
		cq.container(box);
		document.documentElement.style.fontSize = '20px';

		resizeTo(box, 500);
		expect(cq.bucket).toBe('sm');
	});

	it('stops watching when the box goes', () => {
		const cq = new Cq();
		const box = document.createElement('div');
		const stop = cq.container(box);

		resizeTo(box, 500);
		stop?.();
		resizeTo(box, 700);
		expect(cq.bucket).toBe('md');
	});
});
