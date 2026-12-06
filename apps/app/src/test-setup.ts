// The browser pieces jsdom lacks, for the app's tests that draw a component (the `client` project in vite.config.ts,
// #298). The same stand-ins as the library's own (`packages/ui/src/test-setup.ts`).
import { vi } from 'vite-plus/test';

// A drawn component never reaches the server, and a remote function cannot load outside a SvelteKit page. The app's
// barrel (`#lib`) brings every one in with the pieces a component imports from it (#461), so each is a stand-in
// here that fails if a test calls it. A test that needs one mocks it itself, as before.
const { remote } = vi.hoisted(() => ({
	remote: (names: string[]) =>
		Object.fromEntries(
			names.map((name) => [
				name,
				() => {
					throw new Error(
						`${name} is a remote function: a component test does not call the server`
					);
				}
			])
		)
}));
vi.mock('#lib/app/activity/activity.remote.js', () =>
	remote(['fetchActivity', 'recordActivity', 'fetchNotifications'])
);
vi.mock('#lib/app/auth/auth.remote.js', () => remote(['signOut', 'fetchSelf']));
vi.mock('#lib/app/files/files.remote.js', () =>
	remote(['askUpload', 'fetchFileDetails', 'fetchFieldList'])
);
vi.mock('#lib/app/rows/rows.remote.js', () => remote(['fetchLists', 'fetchProject', 'saveRows']));

{
	class NoopObserver {
		observe() {}
		unobserve() {}
		disconnect() {}
		takeRecords() {
			return [];
		}
	}

	globalThis.ResizeObserver ??= NoopObserver as unknown as typeof ResizeObserver;
	globalThis.IntersectionObserver ??= NoopObserver as unknown as typeof IntersectionObserver;

	window.matchMedia ??= ((query: string) => ({
		matches: false,
		media: query,
		onchange: null,
		addEventListener() {},
		removeEventListener() {},
		addListener() {},
		removeListener() {},
		dispatchEvent: () => false
	})) as typeof window.matchMedia;

	// jsdom has no showModal: the stand-in opens the library's Dialog, as a browser does (#375).
	if (!('showModal' in HTMLDialogElement.prototype)) {
		Object.defineProperties(HTMLDialogElement.prototype, {
			showModal: {
				configurable: true,
				value(this: HTMLDialogElement) {
					this.open = true;
				}
			},
			close: {
				configurable: true,
				value(this: HTMLDialogElement) {
					this.open = false;
				}
			}
		});
	}

	// jsdom has no popovers: it hides every [popover] and has no showPopover. The stand-in shows one when asked, as a
	// browser does, so a test can find the menu list that floats in one.
	if (!('showPopover' in HTMLElement.prototype)) {
		Object.defineProperties(HTMLElement.prototype, {
			showPopover: {
				configurable: true,
				value(this: HTMLElement) {
					this.toggleAttribute('data-popover-open', true);
				}
			},
			hidePopover: {
				configurable: true,
				value(this: HTMLElement) {
					this.removeAttribute('data-popover-open');
				}
			}
		});
	}
	document.head.insertAdjacentHTML(
		'beforeend',
		'<style>[popover][data-popover-open] { display: block !important; }</style>'
	);

	// Svelte's transitions run on the Web Animations API, which jsdom lacks: every animation finishes at once.
	if (!('animate' in Element.prototype)) {
		Object.defineProperty(Element.prototype, 'animate', {
			configurable: true,
			value: () => {
				const animation = {
					onfinish: null as null | (() => void),
					finished: Promise.resolve(),
					currentTime: 0,
					effect: null,
					cancel: () => {},
					play: () => {},
					pause: () => {}
				};
				queueMicrotask(() => animation.onfinish?.());
				return animation as unknown as Animation;
			}
		});
	}

	// jsdom lays nothing out, so it scrolls no box: a section that glides to the top (the library Accordion's `snap`)
	// asks for it all the same.
	if (!('scrollTo' in Element.prototype)) {
		Object.defineProperty(Element.prototype, 'scrollTo', {
			configurable: true,
			writable: true,
			value: () => {}
		});
	}
}
