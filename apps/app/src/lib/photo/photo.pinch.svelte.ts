// #537 (Justin, 2026-11-29: "it would be nice to be able to zoom with your fingers, like a pinch to zoom in, to zoom
// out on a photo whenever you're cropping it ... if you were to move both of your fingers around at the same time,
// that would move the photo around also"). Two fingers on the photo editor's crop zoom the photo in and out and
// slide it under a frame that holds still on screen; on a computer the mouse wheel, or a trackpad's pinch, zooms
// around the pointer. Letting go eases the view back out to the whole photo, the tighter frame over the part picked.
// Only the frame changes (photo.edit.ts `pinchedFrame`), kept as numbers as every crop is; the corners and one
// finger stay the editor's own (photo-editor.svelte).
import { cubicOut } from 'svelte/easing';
import { prefersReducedMotion, Tween } from 'svelte/motion';
import { pinchedFrame, type FrameType, type PinchPointType } from './photo.edit';

/** Where the crop's box is on screen: the whole picture as drawn, before any zoom. */
export type PinchBoxType = { left: number; top: number; width: number; height: number };

/** What a pinch needs of the editor. */
export type PinchCropType = {
	/** The crop's box on screen; none while nothing is drawn. */
	box: () => PinchBoxType | undefined;
	/** The frame as it is now. */
	frame: () => FrameType;
	/** A pinch starts: the editor keeps a step for undo, and lets go of any hold of its own. */
	onstart: () => void;
	/** The frame as the pinch leaves it, at every move. */
	onframe: (frame: FrameType) => void;
	/** The pinch ended; `isChanged` is false when it left the frame as it was. */
	onend: (isChanged: boolean) => void;
};

/** A finger, or the mouse, on the crop: a pointer event is one. */
export type PinchPointerType = { pointerId: number; clientX: number; clientY: number };

/** A turn of the mouse wheel, or a trackpad's pinch (its Ctrl held): a wheel event is one. */
export type PinchWheelType = {
	clientX: number;
	clientY: number;
	deltaY: number;
	deltaMode: number;
	ctrlKey: boolean;
};

/** How the crop is drawn: zoomed by `zoom` from its top left, then moved by `x` and `y`, in parts of its box. */
export type PinchViewType = { zoom: number; x: number; y: number };

const NO_VIEW: PinchViewType = { zoom: 1, x: 0, y: 0 };
// How long the view takes to ease back out once let go, and how long after the wheel's last turn its pinch ends.
const EASE_MS = 260;
const WHEEL_MS = 200;
// How much a pixel of the wheel zooms; a trackpad's pinch sends far smaller turns, so each counts for more.
const WHEEL_ZOOM = 0.002;
const TRACKPAD_ZOOM = 0.01;
// A line of a wheel that turns by lines (Firefox), in pixels.
const LINE = 16;
// How far, in pixels, two fingers spread, close or move together before they zoom or slide the photo: fingers
// resting on the photo, or trembling, are no pinch (Justin, 2026-12-02: a trim nobody asked for "should never be set").
const PINCH_START = 8;

/** How the crop is drawn so `frame` shows where `start` did: the frame holds still while the photo moves. */
function viewOf(start: FrameType, frame: FrameType): PinchViewType {
	const zoom = start.w / frame.w;
	return { zoom, x: start.x - zoom * frame.x, y: start.y - zoom * frame.y };
}

function isSame(one: FrameType, other: FrameType) {
	return one.x === other.x && one.y === other.y && one.w === other.w && one.h === other.h;
}

/** Two fingers or the mouse wheel on one photo editor's crop. */
export class PhotoPinch {
	#crop: PinchCropType;
	// Every finger down on the crop, by its pointer, where it is now; plain, since nothing drawn reads it.
	#fingers: (PinchPointType & { id: number })[] = [];
	// The pinch under way: the two fingers making it, the box and the frame as it began, its fingers' middle on
	// screen and in parts of the box, how far apart they were, and whether they have moved enough to count. The
	// wheel's has no fingers.
	#held: {
		ids: number[];
		box: PinchBoxType;
		start: FrameType;
		middle: PinchPointType;
		from: PinchPointType;
		distance: number;
		isMoved: boolean;
		frame: FrameType;
	} | null = null;
	#wheelTimer: ReturnType<typeof setTimeout> | undefined;
	#view = new Tween<PinchViewType>(NO_VIEW, { duration: EASE_MS, easing: cubicOut });
	#isPinching = $state(false);

	constructor(crop: PinchCropType) {
		this.#crop = crop;
	}

	/** Whether a pinch or the wheel is zooming the crop now. */
	get isPinching() {
		return this.#isPinching;
	}

	/** How the crop is drawn now: zoomed and moved while a pinch holds it, easing back to none after. */
	get view() {
		return this.#view.current;
	}

	/** Where a frame shows in the crop's box as it is drawn now, in parts of the box. */
	framed(frame: FrameType): FrameType {
		const { zoom, x, y } = this.view;
		return { x: x + zoom * frame.x, y: y + zoom * frame.y, w: zoom * frame.w, h: zoom * frame.h };
	}

	/** A finger comes down. True when it is the second, which starts a pinch: the editor's own hold is let go. */
	down(pointer: PinchPointerType) {
		if (this.#held) return false;
		this.#fingers = [
			...this.#fingers.filter((finger) => finger.id !== pointer.pointerId),
			{ id: pointer.pointerId, x: pointer.clientX, y: pointer.clientY }
		];
		if (this.#fingers.length !== 2) return false;
		const box = this.#crop.box();
		if (!box) return false;
		const [one, other] = this.#fingers;
		this.#crop.onstart();
		const start = this.#crop.frame();
		const middle = middleOf(one, other);
		this.#held = {
			ids: this.#fingers.map((finger) => finger.id),
			box,
			start,
			middle,
			from: this.#partOf(box, middle),
			distance: Math.max(1, Math.hypot(other.x - one.x, other.y - one.y)),
			isMoved: false,
			frame: start
		};
		this.#isPinching = true;
		return true;
	}

	/** A finger moves. True when it is one of the pinch's, which moves the photo. */
	move(pointer: PinchPointerType) {
		const finger = this.#fingers.find((each) => each.id === pointer.pointerId);
		if (!finger) return false;
		finger.x = pointer.clientX;
		finger.y = pointer.clientY;
		const held = this.#held;
		if (!held?.ids.includes(pointer.pointerId)) return false;
		const [one, other] = this.#fingers;
		const distance = Math.hypot(other.x - one.x, other.y - one.y);
		const middle = middleOf(one, other);
		if (!held.isMoved) {
			const slid = Math.hypot(middle.x - held.middle.x, middle.y - held.middle.y);
			if (Math.abs(distance - held.distance) < PINCH_START && slid < PINCH_START) return true;
			held.isMoved = true;
		}
		this.#show(
			pinchedFrame(held.start, {
				from: held.from,
				to: this.#partOf(held.box, middle),
				scale: distance / held.distance
			})
		);
		return true;
	}

	/** A finger lifts, or the browser takes it. True when it ends the pinch. */
	up(pointer: PinchPointerType) {
		this.#fingers = this.#fingers.filter((finger) => finger.id !== pointer.pointerId);
		if (!this.#held?.ids.includes(pointer.pointerId)) return false;
		this.#end();
		return true;
	}

	/** A turn of the wheel zooms around the pointer; a run of turns is one pinch, ended a moment after the last. */
	wheel(event: PinchWheelType) {
		if (this.#held?.ids.length) return;
		const box = this.#held?.box ?? this.#crop.box();
		if (!box) return;
		if (!this.#held) {
			this.#crop.onstart();
			const start = this.#crop.frame();
			const none = { x: 0, y: 0 };
			this.#held = {
				ids: [],
				box,
				start,
				middle: none,
				from: none,
				distance: 1,
				isMoved: true,
				frame: start
			};
			this.#isPinching = true;
		}
		const held = this.#held;
		const turn = event.deltaY * (event.deltaMode === 1 ? LINE : 1);
		const scale = Math.exp(-turn * (event.ctrlKey ? TRACKPAD_ZOOM : WHEEL_ZOOM));
		// The point of the photo under the pointer, as the photo is drawn now.
		const { zoom, x, y } = viewOf(held.start, held.frame);
		const seen = this.#partOf(box, { x: event.clientX, y: event.clientY });
		const point = { x: (seen.x - x) / zoom, y: (seen.y - y) / zoom };
		this.#show(pinchedFrame(held.frame, { from: point, to: point, scale }));
		clearTimeout(this.#wheelTimer);
		this.#wheelTimer = setTimeout(() => this.#end(), WHEEL_MS);
	}

	// The frame as the pinch leaves it, given to the editor, and the crop drawn so it holds still.
	#show(frame: FrameType) {
		const held = this.#held;
		if (!held) return;
		held.frame = frame;
		this.#crop.onframe(frame);
		void this.#view.set(viewOf(held.start, frame), { duration: 0 });
	}

	#end() {
		const held = this.#held;
		if (!held) return;
		clearTimeout(this.#wheelTimer);
		this.#held = null;
		this.#isPinching = false;
		this.#crop.onend(!isSame(held.frame, held.start));
		void this.#view.set(NO_VIEW, { duration: prefersReducedMotion.current ? 0 : EASE_MS });
	}

	// A point on screen in parts of the box.
	#partOf(box: PinchBoxType, point: PinchPointType): PinchPointType {
		return {
			x: (point.x - box.left) / (box.width || 1),
			y: (point.y - box.top) / (box.height || 1)
		};
	}
}

function middleOf(one: PinchPointType, other: PinchPointType): PinchPointType {
	return { x: (one.x + other.x) / 2, y: (one.y + other.y) / 2 };
}
