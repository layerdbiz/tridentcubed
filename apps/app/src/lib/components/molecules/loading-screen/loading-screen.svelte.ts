// What the Loading screen (glossary, #486) waits for. It covers the app while it starts and stays until the first
// screen is all there: each piece that is not whole yet holds it (the list until it is drawn, the map until its first
// full view), and once nothing holds it, it waits a frame for what the last piece brought on screen, then for the
// photos in view to decode, and lifts. It lifts once and never comes back: a piece drawn later holds nothing, and
// appears in its place as it comes (Justin, 2026-11-29, #448: "nothing fades in after it").
import { afterPaint } from '@layerd/ui';
import { createContext } from 'svelte';

/** How long the Loading screen stays at most: on a bad connection it lifts, and what is late comes in its place. */
export const LOADING_SCREEN_LIMIT_MS = 10_000;

export class LoadingScreenState {
	/** Whether it has lifted: it is fading out, or gone. */
	isLifted = $state(false);
	#holds = 0;
	// Counts every hold, so a wait that began before the latest one knows to give way to the wait after it.
	#round = 0;

	/** Whether a piece on the first screen is not whole yet. */
	get isHeld() {
		return this.#holds > 0;
	}

	/**
	 * Holds it up until the function this returns is called, once the piece is whole; calling it again does nothing.
	 * Given the piece's own element, it holds only when that element is on screen, not under another screen (an inert
	 * part). Once it has lifted, a hold does nothing.
	 */
	hold(node?: Element): () => void {
		if (this.isLifted || (node && isCovered(node))) return () => {};
		this.#holds += 1;
		this.#round += 1;
		let isDone = false;
		return () => {
			if (isDone) return;
			isDone = true;
			this.#holds -= 1;
			if (!this.#holds) void this.settle();
		};
	}

	/** Holds it until `work` is done, or has failed: for a piece that is whole once what it asked for is here. */
	holdUntil(work: PromiseLike<unknown>) {
		const letGo = this.hold();
		void work.then(letGo, letGo);
	}

	/**
	 * Lifts it once nothing holds it: after a frame for what the last piece let go brought on screen (it may hold it
	 * too, as the map does after the list), and the photos in view decoded, unless something held it again meanwhile.
	 * The last hold let go settles it; the Loading screen settles it as it is drawn, for when nothing holds it at all.
	 */
	async settle() {
		const round = this.#round;
		await afterPaint();
		if (!this.#isStill(round)) return;
		const photos = await photosInView();
		await Promise.allSettled(photos.map((image) => image.decode()));
		if (this.#isStill(round)) this.lift();
	}

	// Whether nothing has held it since the wait that began at this round, and it is still up.
	#isStill(round: number) {
		return !this.isLifted && !this.isHeld && round === this.#round;
	}

	/** Lifts it now, whatever still holds it: its time limit. */
	lift() {
		this.isLifted = true;
	}
}

// Under another screen: an inert part, such as the dashboard under an open project.
function isCovered(node: Element) {
	return Boolean(node.closest('[inert]'));
}

// The photos a person will see the moment it lifts: the ones the browser shows in the window, not cut off by a part
// that scrolls (a lazy photo there is never fetched, so it never decodes), not under another screen, and not a
// spinner on a Loading screen: its own, or the page's before the app started (src/app.html).
function photosInView(): Promise<HTMLImageElement[]> {
	const photos = [...document.images].filter(
		(image) =>
			image.getAttribute('src') && !isCovered(image) && !image.closest('[data-loading-screen]')
	);
	if (!photos.length) return Promise.resolve([]);
	return new Promise((resolve) => {
		// Its first report, a frame on, holds every photo it was given.
		const observer = new IntersectionObserver((entries) => {
			observer.disconnect();
			resolve(
				entries.flatMap((entry) =>
					entry.isIntersecting && entry.target instanceof HTMLImageElement ? [entry.target] : []
				)
			);
		});
		for (const photo of photos) observer.observe(photo);
	});
}

const [getContext, setContext, hasContext] = createContext<LoadingScreenState>();
// What a piece holds when no Loading screen is over it: one that has lifted already, so its holds do nothing.
const LIFTED = new LoadingScreenState();
LIFTED.lift();

/** Makes this the Loading screen of every piece drawn inside the component that calls it (the app's layout). */
export function setLoadingScreen(loading: LoadingScreenState) {
	return setContext(loading);
}

/** The Loading screen over the component that calls it, to hold it; outside one, a lifted one that holds nothing. */
export function getLoadingScreen() {
	return hasContext() ? getContext() : LIFTED;
}
