// The gestures that turn a Presentation's slides (#642): a swipe on a touch screen, a drag with the mouse, and the
// side arrow keys. A slide is a page in a frame, so they are followed in the frame's own page too (play may reach
// into its own pages) as well as on play's own room around it. Only a press that moves sideways first is a swipe: one
// that moves up or down first is the page's own scroll, and a press that does not move is the page's own tap, so a
// prototype stays in use while it is presented.
import { toKeyTurn } from './present.slides';

export type SwipeType = {
	/** A swipe starts: anything still sliding is put in place. */
	grab: () => void;
	/** How far the swipe has gone, sideways, in pixels: to the left below zero. */
	drag: (distance: number) => void;
	/** Let go, after `distance`, at `flick` pixels a millisecond. */
	release: (distance: number, flick: number) => void;
};

/** A press that moves less than this is a tap. */
const TAP = 6;
/** Where a key is the page's own: typed into, or a list or slider the arrows move through. */
const OWN_KEYS =
	'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="listbox"], [role="slider"], [role="menu"], [role="combobox"], [role="tablist"], [role="radiogroup"]';

type PressType = {
	id: number;
	x: number;
	y: number;
	/** Unsure until it has moved past a tap; then a swipe if it went sideways first, or the page's own. */
	state: 'unsure' | 'swipe' | 'own';
	samples: { x: number; t: number }[];
};

/**
 * Follows swipes on play's own element (any pointer, the element set to let the page scroll up and down only), or in
 * a frame's page (the mouse by its pointer, a finger by its touches, which keep coming while the page scrolls).
 * Returns what stops it.
 */
export function followSwipes(on: Window | HTMLElement, swipe: SwipeType): () => void {
	const isPage = 'document' in on;
	const frame = isPage ? on.frameElement : null;
	let press: PressType | undefined;

	/** Sideways on play's own screen: a frame's page measures from its own corner, which the swipe moves. */
	function toX(clientX: number) {
		return clientX + (frame?.getBoundingClientRect().left ?? 0);
	}

	function begin(id: number, x: number, y: number, t: number) {
		press = { id, x: toX(x), y, state: 'unsure', samples: [{ x: toX(x), t }] };
	}

	/** Says whether the press is a swipe. */
	function follow(clientX: number, y: number, t: number): boolean {
		if (!press) return false;
		const x = toX(clientX);
		if (press.state === 'unsure') {
			const dx = x - press.x;
			const dy = y - press.y;
			if (Math.hypot(dx, dy) <= TAP) return false;
			press.state = Math.abs(dx) > Math.abs(dy) ? 'swipe' : 'own';
			if (press.state === 'swipe') swipe.grab();
		}
		if (press.state !== 'swipe') return false;
		swipe.drag(x - press.x);
		press.samples.push({ x, t });
		press.samples = press.samples.filter((sample) => t - sample.t < 100);
		return true;
	}

	/** Says whether the press was a swipe. */
	function end(clientX: number, t: number, isCancel: boolean): boolean {
		const done = press;
		press = undefined;
		if (done?.state !== 'swipe') return false;
		if (isCancel) {
			swipe.release(0, 0);
			return true;
		}
		const x = toX(clientX);
		const first = done.samples[0];
		const last = { x, t };
		const flick = last.t > first.t ? (last.x - first.x) / (last.t - first.t) : 0;
		swipe.release(x - done.x, flick);
		return true;
	}

	/** The press that ends a mouse drag is not a press on what it was let go over. */
	function swallowClick() {
		const target = isPage ? on : on.ownerDocument.defaultView;
		const stop = (event: Event) => {
			event.preventDefault();
			event.stopPropagation();
		};
		target?.addEventListener('click', stop, { capture: true, once: true });
		setTimeout(() => target?.removeEventListener('click', stop, { capture: true }), 0);
	}

	function down(event: PointerEvent) {
		// In a frame's page a finger is followed by its touches, below.
		if (event.button !== 0 || (isPage && event.pointerType === 'touch')) return;
		begin(event.pointerId, event.clientX, event.clientY, event.timeStamp);
	}

	function move(event: PointerEvent) {
		if (press?.id !== event.pointerId) return;
		const wasSure = press.state !== 'unsure';
		if (!follow(event.clientX, event.clientY, event.timeStamp)) return;
		if (!wasSure) {
			try {
				(event.target as Element).setPointerCapture(event.pointerId);
			} catch {
				// Gone already: the swipe still follows while the pointer is over the page.
			}
		}
		// A drag with the mouse would otherwise select the page's words as it goes.
		if (isPage) on.getSelection()?.removeAllRanges();
	}

	function up(event: PointerEvent) {
		if (press?.id !== event.pointerId) return;
		if (end(event.clientX, event.timeStamp, event.type === 'pointercancel')) swallowClick();
	}

	function touchStart(event: TouchEvent) {
		if (event.touches.length !== 1) {
			// A second finger is a pinch: whatever the first one began goes back.
			if (press) end(0, event.timeStamp, true);
			return;
		}
		const touch = event.touches[0];
		begin(touch.identifier, touch.clientX, touch.clientY, event.timeStamp);
	}

	function touchMove(event: TouchEvent) {
		const touch = [...event.changedTouches].find((each) => each.identifier === press?.id);
		if (!touch) return;
		// Sideways, the page does not scroll as well.
		if (follow(touch.clientX, touch.clientY, event.timeStamp) && event.cancelable)
			event.preventDefault();
	}

	function touchEnd(event: TouchEvent) {
		const touch = [...event.changedTouches].find((each) => each.identifier === press?.id);
		if (touch) end(touch.clientX, event.timeStamp, event.type === 'touchcancel');
	}

	const target = on as EventTarget;
	const pointers: [string, EventListener][] = [
		['pointerdown', down as EventListener],
		['pointermove', move as EventListener],
		['pointerup', up as EventListener],
		['pointercancel', up as EventListener]
	];
	const touches: [string, EventListener][] = isPage
		? [
				['touchstart', touchStart as EventListener],
				['touchmove', touchMove as EventListener],
				['touchend', touchEnd as EventListener],
				['touchcancel', touchEnd as EventListener]
			]
		: [];
	for (const [name, listener] of [...pointers, ...touches])
		target.addEventListener(name, listener, { passive: name !== 'touchmove' });
	return () => {
		for (const [name, listener] of [...pointers, ...touches])
			target.removeEventListener(name, listener);
	};
}

/** The side arrow keys, in a page or in play itself, unless what has the keys uses them itself. Returns what stops it. */
export function followKeys(on: Window, turn: (by: number) => void): () => void {
	function keydown(event: KeyboardEvent) {
		if (event.defaultPrevented) return;
		if ((event.target as Element | null)?.closest?.(OWN_KEYS)) return;
		const by = toKeyTurn(event);
		if (!by) return;
		event.preventDefault();
		turn(by);
	}
	on.addEventListener('keydown', keydown);
	return () => on.removeEventListener('keydown', keydown);
}
