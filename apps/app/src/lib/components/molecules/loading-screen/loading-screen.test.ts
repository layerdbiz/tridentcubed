// The Loading screen (glossary, #486): the cover over the app while it starts. It stays while anything on the first
// screen holds it, then waits for the photos in view to decode, fades out once and never comes back. It lifts at its
// time limit whatever is still on its way.
import { render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import LoadingScreen from './loading-screen.svelte';
import { getLoadingScreen, LoadingScreenState, setLoadingScreen } from './loading-screen.svelte.ts';

// A frame and the moment after it: what `afterPaint` waits for.
async function nextFrame() {
	await vi.advanceTimersByTimeAsync(20);
}

function cover() {
	return screen.queryByRole('status', { name: 'Loading' });
}

describe('LoadingScreen', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
		document.body.innerHTML = '';
	});

	it('covers the page while something holds it', async () => {
		const loading = new LoadingScreenState();
		loading.hold();
		render(LoadingScreen, { props: { loading } });

		await nextFrame();
		await nextFrame();

		expect(cover()).not.toBeNull();
		expect(loading.isLifted).toBe(false);
		// The one spinner picture every place shares, the same the page shows before the app starts.
		expect(cover()?.querySelector('img')?.getAttribute('src')).toMatch(/spinner\.gif$/);
	});

	it('lifts a frame after the last hold is let go, and never comes back', async () => {
		const loading = new LoadingScreenState();
		const list = loading.hold();
		const map = loading.hold();
		render(LoadingScreen, { props: { loading } });

		list();
		await nextFrame();
		expect(cover()).not.toBeNull();

		map();
		await nextFrame();
		await nextFrame();
		expect(loading.isLifted).toBe(true);
		expect(cover()).toBeNull();

		// A piece drawn after it lifted holds nothing: the screen does not come back.
		loading.hold();
		await nextFrame();
		expect(cover()).toBeNull();
	});

	it('keeps up for a piece that the last one let go brings on screen', async () => {
		const loading = new LoadingScreenState();
		const list = loading.hold();
		render(LoadingScreen, { props: { loading } });

		// The list is drawn, and the map it was waiting for starts in the same moment.
		list();
		const map = loading.hold();
		await nextFrame();
		await nextFrame();
		expect(cover()).not.toBeNull();

		map();
		await nextFrame();
		await nextFrame();
		expect(cover()).toBeNull();
	});

	it('holds it until the work it waits for is done, or has failed', async () => {
		const loading = new LoadingScreenState();
		let answered = () => {};
		let failed = (_: Error) => {};
		loading.holdUntil(new Promise<void>((done) => (answered = done)));
		loading.holdUntil(new Promise<void>((_, fail) => (failed = fail)));
		render(LoadingScreen, { props: { loading } });

		answered();
		await nextFrame();
		await nextFrame();
		expect(cover()).not.toBeNull();

		failed(new Error('offline'));
		await nextFrame();
		await nextFrame();
		expect(cover()).toBeNull();
	});

	it('waits for the photos in view to decode, and not for those out of view', async () => {
		vi.stubGlobal('IntersectionObserver', Watch);
		const loading = new LoadingScreenState();
		render(LoadingScreen, { props: { loading } });
		let decoded = () => {};
		photo({ isInView: true }, new Promise<void>((done) => (decoded = done)));
		// Cut off by a scrolling part, or below the window: a lazy photo the browser never fetches, so never decoded.
		photo({ isInView: false }, new Promise<void>(() => {}));
		photo({ isInView: true, isUnder: true }, new Promise<void>(() => {}));

		await nextFrame();
		await nextFrame();
		expect(cover()).not.toBeNull();

		decoded();
		await nextFrame();
		expect(cover()).toBeNull();
	});

	it('lifts at its time limit whatever still holds it', async () => {
		const loading = new LoadingScreenState();
		loading.hold();
		render(LoadingScreen, { props: { loading } });

		await vi.advanceTimersByTimeAsync(9_900);
		expect(cover()).not.toBeNull();

		await vi.advanceTimersByTimeAsync(200);
		expect(loading.isLifted).toBe(true);
		expect(cover()).toBeNull();
	});

	it('is the one its place set, which every piece inside holds', async () => {
		const loading = new LoadingScreenState();
		let held: LoadingScreenState | undefined;
		// The place (the app's layout) sets it, and a piece inside asks for it.
		function Place(...args: Parameters<typeof LoadingScreen>) {
			setLoadingScreen(loading);
			held = getLoadingScreen();
			return LoadingScreen(...args);
		}
		const list = loading.hold();
		render(Place);

		expect(held).toBe(loading);
		await nextFrame();
		expect(cover()).not.toBeNull();

		list();
		await nextFrame();
		await nextFrame();
		expect(cover()).toBeNull();
	});

	it('is not held by a piece under another screen', async () => {
		const loading = new LoadingScreenState();
		render(LoadingScreen, { props: { loading } });
		const under = document.createElement('div');
		under.setAttribute('inert', '');
		const map = document.createElement('div');
		under.append(map);
		document.body.append(under);

		loading.hold(map);
		await nextFrame();
		await nextFrame();

		expect(cover()).toBeNull();
	});
});

// The photos the browser shows in view: jsdom draws nothing, so a test says which.
const inView = new WeakSet<Element>();

// The browser's watch on what is in view, for jsdom, which has none: it reports every photo it was given at once.
class Watch {
	#report: IntersectionObserverCallback;
	#targets: Element[] = [];
	constructor(report: IntersectionObserverCallback) {
		this.#report = report;
	}
	observe(target: Element) {
		this.#targets.push(target);
		if (this.#targets.length > 1) return;
		queueMicrotask(() =>
			this.#report(
				this.#targets.map(
					(each) =>
						({ target: each, isIntersecting: inView.has(each) }) as IntersectionObserverEntry
				),
				this as unknown as IntersectionObserver
			)
		);
	}
	disconnect() {}
}

// A photo on the page, in view or not, whose decoding finishes when `decoding` does.
function photo(
	{ isInView, isUnder = false }: { isInView: boolean; isUnder?: boolean },
	decoding: Promise<void>
) {
	const image = document.createElement('img');
	image.src = '/files/photo';
	image.decode = () => decoding;
	if (isInView) inView.add(image);
	const parent = document.createElement('div');
	if (isUnder) parent.setAttribute('inert', '');
	parent.append(image);
	document.body.append(parent);
	return image;
}
