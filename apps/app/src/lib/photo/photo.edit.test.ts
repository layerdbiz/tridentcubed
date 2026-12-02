import { describe, expect, it } from 'vite-plus/test';
import { pinchedFrame, toEditWords, type FrameType } from './photo.edit';

describe('toEditWords', () => {
	it('names nothing for a picture left as it came', () => {
		expect(toEditWords(undefined)).toEqual([]);
		expect(toEditWords({})).toEqual([]);
		expect(toEditWords({ ratio: 'original', frame: { x: 0, y: 0, w: 1, h: 1 } })).toEqual([]);
	});

	it('names each change that shows on the picture, in one order', () => {
		expect(
			toEditWords({
				tilt: 3,
				isFlipped: true,
				turns: 1,
				frame: { x: 0.1, y: 0, w: 0.8, h: 1 }
			})
		).toEqual(['Cropped', 'Turned', 'Flipped', 'Straightened']);
		expect(toEditWords({ turns: 2 })).toEqual(['Turned']);
	});
});

// #537 (Justin, 2026-11-29): two fingers zoom the photo in and out and slide it under a frame that holds still, so
// the frame, in parts of the picture, shrinks or grows and moves the other way.
describe('pinchedFrame', () => {
	function rounded(frame: FrameType) {
		const round = (value: number) => Math.round(value * 10_000) / 10_000;
		return { x: round(frame.x), y: round(frame.y), w: round(frame.w), h: round(frame.h) };
	}

	it('halves the frame around the fingers when they spread twice as far apart', () => {
		const frame = pinchedFrame(
			{ x: 0.2, y: 0.2, w: 0.6, h: 0.6 },
			{ from: { x: 0.5, y: 0.5 }, to: { x: 0.5, y: 0.5 }, scale: 2 }
		);

		expect(rounded(frame)).toEqual({ x: 0.35, y: 0.35, w: 0.3, h: 0.3 });
	});

	it('keeps the part under the fingers under them, wherever they pinch', () => {
		const frame = pinchedFrame(
			{ x: 0, y: 0, w: 1, h: 1 },
			{ from: { x: 0.25, y: 0.25 }, to: { x: 0.25, y: 0.25 }, scale: 2 }
		);

		expect(rounded(frame)).toEqual({ x: 0.125, y: 0.125, w: 0.5, h: 0.5 });
	});

	it('slides the photo with the fingers, so the frame moves the other way', () => {
		const frame = pinchedFrame(
			{ x: 0.3, y: 0.3, w: 0.4, h: 0.4 },
			{ from: { x: 0.5, y: 0.5 }, to: { x: 0.6, y: 0.45 }, scale: 1 }
		);

		expect(rounded(frame)).toEqual({ x: 0.2, y: 0.35, w: 0.4, h: 0.4 });
	});

	it('keeps the frame its own shape', () => {
		const frame = pinchedFrame(
			{ x: 0, y: 0, w: 1, h: 0.5 },
			{ from: { x: 0.5, y: 0.25 }, to: { x: 0.5, y: 0.25 }, scale: 2 }
		);

		expect(frame.w / frame.h).toBeCloseTo(2);
		expect(rounded(frame)).toEqual({ x: 0.25, y: 0.125, w: 0.5, h: 0.25 });
	});

	it('zooms out no further than the whole picture', () => {
		const square = pinchedFrame(
			{ x: 0.25, y: 0.25, w: 0.5, h: 0.5 },
			{ from: { x: 0.5, y: 0.5 }, to: { x: 0.5, y: 0.5 }, scale: 0.1 }
		);
		const wide = pinchedFrame(
			{ x: 0.1, y: 0.3, w: 0.8, h: 0.4 },
			{ from: { x: 0.5, y: 0.5 }, to: { x: 0.5, y: 0.5 }, scale: 0.1 }
		);

		expect(rounded(square)).toEqual({ x: 0, y: 0, w: 1, h: 1 });
		expect(rounded(wide)).toEqual({ x: 0, y: 0.25, w: 1, h: 0.5 });
	});

	it('zooms in no further than the smallest frame the corners allow', () => {
		const frame = pinchedFrame(
			{ x: 0, y: 0, w: 1, h: 1 },
			{ from: { x: 0.5, y: 0.5 }, to: { x: 0.5, y: 0.5 }, scale: 100 }
		);

		expect(rounded(frame)).toEqual({ x: 0.46, y: 0.46, w: 0.08, h: 0.08 });
	});

	it('never slides the frame off the picture', () => {
		const frame = pinchedFrame(
			{ x: 0, y: 0.5, w: 0.5, h: 0.5 },
			{ from: { x: 0.5, y: 0.5 }, to: { x: 0.9, y: 0.1 }, scale: 1 }
		);

		expect(rounded(frame)).toEqual({ x: 0, y: 0.5, w: 0.5, h: 0.5 });
	});
});
