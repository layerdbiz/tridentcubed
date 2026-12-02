// #537 (Justin, 2026-11-29): two fingers on the photo editor's crop zoom the photo and slide it under a frame that
// holds still; the mouse wheel zooms around the pointer. What is checked is what the person does and sees: the frame
// each pinch leaves, that the frame stays put on screen while the photo moves, and when a pinch ends.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import type { FrameType } from './photo.edit';
import { PhotoPinch } from './photo.pinch.svelte';

const BOX = { left: 0, top: 0, width: 400, height: 300 };
const WHOLE: FrameType = { x: 0, y: 0, w: 1, h: 1 };

function rounded(frame: FrameType) {
	const round = (value: number) => Math.round(value * 10_000) / 10_000;
	return { x: round(frame.x), y: round(frame.y), w: round(frame.w), h: round(frame.h) };
}

function finger(pointerId: number, clientX: number, clientY: number) {
	return { pointerId, clientX, clientY };
}

function wheel(clientX: number, clientY: number, deltaY: number) {
	return { clientX, clientY, deltaY, deltaMode: 0, ctrlKey: false };
}

// A crop the pinch works on, as the editor gives it: the frame it holds, and every call the pinch makes.
function createCrop(start: FrameType = WHOLE) {
	const crop = {
		frame: start,
		starts: 0,
		ends: [] as boolean[],
		pinch: undefined as unknown as PhotoPinch
	};
	crop.pinch = new PhotoPinch({
		box: () => BOX,
		frame: () => crop.frame,
		onstart: () => crop.starts++,
		onframe: (frame) => (crop.frame = frame),
		onend: (isChanged) => crop.ends.push(isChanged)
	});
	return crop;
}

describe('two fingers on the crop', () => {
	it('do nothing with one finger alone, which stays the editor’s', () => {
		const crop = createCrop();

		expect(crop.pinch.down(finger(1, 100, 150))).toBe(false);
		expect(crop.pinch.move(finger(1, 140, 150))).toBe(false);
		expect(crop.pinch.up(finger(1, 140, 150))).toBe(false);
		expect(crop.starts).toBe(0);
		expect(crop.frame).toEqual(WHOLE);
	});

	it('start a pinch when the second one comes down', () => {
		const crop = createCrop();

		crop.pinch.down(finger(1, 100, 150));

		expect(crop.pinch.down(finger(2, 300, 150))).toBe(true);
		expect(crop.pinch.isPinching).toBe(true);
		expect(crop.starts).toBe(1);
	});

	it('zoom the photo in around them when they spread twice as far apart', () => {
		const crop = createCrop();
		crop.pinch.down(finger(1, 100, 150));
		crop.pinch.down(finger(2, 300, 150));

		crop.pinch.move(finger(1, 0, 150));
		crop.pinch.move(finger(2, 400, 150));

		expect(rounded(crop.frame)).toEqual({ x: 0.25, y: 0.25, w: 0.5, h: 0.5 });
	});

	it('hold the frame still on screen while the photo grows under it', () => {
		const crop = createCrop({ x: 0.2, y: 0.2, w: 0.6, h: 0.6 });
		crop.pinch.down(finger(1, 100, 150));
		crop.pinch.down(finger(2, 300, 150));

		crop.pinch.move(finger(1, 0, 150));
		crop.pinch.move(finger(2, 400, 150));

		expect(crop.pinch.view.zoom).toBeCloseTo(2);
		expect(rounded(crop.pinch.framed(crop.frame))).toEqual({ x: 0.2, y: 0.2, w: 0.6, h: 0.6 });
	});

	it('slide the photo when they move together, the frame going the other way', () => {
		const crop = createCrop({ x: 0.25, y: 0.25, w: 0.5, h: 0.5 });
		crop.pinch.down(finger(1, 100, 150));
		crop.pinch.down(finger(2, 300, 150));

		crop.pinch.move(finger(1, 140, 150));
		crop.pinch.move(finger(2, 340, 150));

		expect(rounded(crop.frame)).toEqual({ x: 0.15, y: 0.25, w: 0.5, h: 0.5 });
	});

	it('leave the frame alone while they only tremble, and follow once they clearly spread', () => {
		const crop = createCrop();
		crop.pinch.down(finger(1, 100, 150));
		crop.pinch.down(finger(2, 300, 150));

		crop.pinch.move(finger(2, 304, 152));

		expect(crop.frame).toEqual(WHOLE);

		crop.pinch.move(finger(2, 400, 150));

		expect(rounded(crop.frame)).toEqual({ x: 0.0833, y: 0.1667, w: 0.6667, h: 0.6667 });
	});

	it('end a pinch that only trembled with nothing changed', () => {
		const crop = createCrop();
		crop.pinch.down(finger(1, 100, 150));
		crop.pinch.down(finger(2, 300, 150));
		crop.pinch.move(finger(1, 98, 149));
		crop.pinch.move(finger(2, 303, 151));

		crop.pinch.up(finger(2, 303, 151));

		expect(crop.ends).toEqual([false]);
		expect(crop.frame).toEqual(WHOLE);
	});

	it('end the pinch when either lifts, saying whether the frame changed', () => {
		const moved = createCrop();
		moved.pinch.down(finger(1, 100, 150));
		moved.pinch.down(finger(2, 300, 150));
		moved.pinch.move(finger(2, 400, 150));
		const still = createCrop();
		still.pinch.down(finger(1, 100, 150));
		still.pinch.down(finger(2, 300, 150));

		expect(moved.pinch.up(finger(1, 100, 150))).toBe(true);
		expect(still.pinch.up(finger(2, 300, 150))).toBe(true);
		expect(moved.ends).toEqual([true]);
		expect(still.ends).toEqual([false]);
		expect(moved.pinch.isPinching).toBe(false);
	});

	it('leave the finger still down to itself once the pinch ends', () => {
		const crop = createCrop();
		crop.pinch.down(finger(1, 100, 150));
		crop.pinch.down(finger(2, 300, 150));
		crop.pinch.up(finger(2, 300, 150));
		const after = { ...crop.frame };

		expect(crop.pinch.move(finger(1, 0, 0))).toBe(false);
		expect(crop.frame).toEqual(after);
	});

	it('pay no mind to a third finger', () => {
		const crop = createCrop();
		crop.pinch.down(finger(1, 100, 150));
		crop.pinch.down(finger(2, 300, 150));

		expect(crop.pinch.down(finger(3, 200, 50))).toBe(false);
		crop.pinch.move(finger(3, 0, 0));

		expect(crop.frame).toEqual(WHOLE);
		expect(crop.starts).toBe(1);
	});
});

describe('the mouse wheel on the crop', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('zooms in when turned away, keeping the part under the pointer under it', () => {
		const crop = createCrop();

		crop.pinch.wheel(wheel(100, 75, -100));

		expect(crop.frame.w).toBeLessThan(1);
		expect((0.25 - crop.frame.x) / crop.frame.w).toBeCloseTo(0.25);
		expect((0.25 - crop.frame.y) / crop.frame.h).toBeCloseTo(0.25);
	});

	it('zooms out when turned toward you, no further than the whole picture', () => {
		const crop = createCrop({ x: 0.25, y: 0.25, w: 0.5, h: 0.5 });

		crop.pinch.wheel(wheel(200, 150, 100));
		const out = crop.frame.w;
		for (let turn = 0; turn < 20; turn++) crop.pinch.wheel(wheel(200, 150, 100));

		expect(out).toBeGreaterThan(0.5);
		expect(rounded(crop.frame)).toEqual(WHOLE);
	});

	it('makes one pinch of a run of turns, ending a moment after the last', () => {
		const crop = createCrop();

		crop.pinch.wheel(wheel(200, 150, -100));
		vi.advanceTimersByTime(100);
		crop.pinch.wheel(wheel(200, 150, -100));
		vi.advanceTimersByTime(100);

		expect(crop.starts).toBe(1);
		expect(crop.ends).toEqual([]);

		vi.advanceTimersByTime(200);

		expect(crop.ends).toEqual([true]);
		expect(crop.pinch.isPinching).toBe(false);
	});
});
