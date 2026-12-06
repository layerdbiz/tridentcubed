import { describe, expect, test } from 'vite-plus/test';
import { toDirected } from './screens.direction';

const MONITOR = { width: 1000, height: 600 };
const LAPTOP = { width: 800, height: 500 };
const TABLET = { width: 400, height: 600 };
const PHONE = { width: 200, height: 400 };
const FOUR = [MONITOR, LAPTOP, TABLET, PHONE];

describe('toDirected', () => {
	test('horizontal is one row in order, each box at its own size and in the middle of the row', () => {
		const laid = toDirected(FOUR, { width: 4000, height: 4000 }, 'horizontal', 0);
		expect(laid.scale).toBe(1);
		expect(laid.places).toEqual([
			{ x: 0, y: 0, width: 1000, height: 600 },
			{ x: 1000, y: 50, width: 800, height: 500 },
			{ x: 1800, y: 0, width: 400, height: 600 },
			{ x: 2200, y: 100, width: 200, height: 400 }
		]);
		expect({ width: laid.width, height: laid.height }).toEqual({ width: 2400, height: 600 });
	});

	test('vertical is one column in order, each box in the middle of the column', () => {
		const laid = toDirected(FOUR, { width: 4000, height: 4000 }, 'vertical', 0);
		expect(laid.places).toEqual([
			{ x: 0, y: 0, width: 1000, height: 600 },
			{ x: 100, y: 600, width: 800, height: 500 },
			{ x: 300, y: 1100, width: 400, height: 600 },
			{ x: 400, y: 1700, width: 200, height: 400 }
		]);
		expect({ width: laid.width, height: laid.height }).toEqual({ width: 1000, height: 2100 });
	});

	test('the gap stays the same on screen and the scale fits the room whole', () => {
		const laid = toDirected(FOUR, { width: 1200, height: 1200 }, 'horizontal', 24);
		expect(laid.scale).toBeCloseTo((1200 - 3 * 24) / 2400, 3);
		expect(laid.places[1].x - (laid.places[0].x + laid.places[0].width)).toBeCloseTo(
			24 / laid.scale,
			1
		);
		expect(laid.width * laid.scale).toBeLessThanOrEqual(1200 + 0.5);
	});

	test('the label line above each box is part of its place, as the device draws it', () => {
		const laid = toDirected([PHONE, PHONE], { width: 4000, height: 4000 }, 'vertical', 0, 30);
		expect(laid.places).toEqual([
			{ x: 0, y: 0, width: 200, height: 430 },
			{ x: 0, y: 430, width: 200, height: 430 }
		]);
	});

	test('auto runs four laptops two by two in a wide room, one row is not enough', () => {
		const laid = toDirected(
			[LAPTOP, LAPTOP, LAPTOP, LAPTOP],
			{ width: 1600, height: 1000 },
			'auto'
		);
		expect(laid.scale).toBeCloseTo(1, 3);
		expect(laid.places.map(({ x, y }) => ({ x, y }))).toEqual([
			{ x: 0, y: 0 },
			{ x: 800, y: 0 },
			{ x: 0, y: 500 },
			{ x: 800, y: 500 }
		]);
	});

	test('auto lays phones in one row in a wide room and laptops in one column in a tall one', () => {
		const phones = toDirected([PHONE, PHONE, PHONE, PHONE], { width: 1600, height: 900 }, 'auto');
		expect(new Set(phones.places.map((place) => place.y)).size).toBe(1);
		const laptops = toDirected([LAPTOP, LAPTOP, LAPTOP], { width: 390, height: 780 }, 'auto');
		expect(new Set(laptops.places.map((place) => place.x)).size).toBe(1);
	});

	test('auto takes the way that wastes the least room: never smaller than a row or a column', () => {
		for (const room of [
			{ width: 1600, height: 900 },
			{ width: 390, height: 780 },
			{ width: 1000, height: 1000 }
		]) {
			const auto = toDirected(FOUR, room, 'auto', 16, 24);
			expect(auto.scale).toBeGreaterThanOrEqual(toDirected(FOUR, room, 'horizontal', 16, 24).scale);
			expect(auto.scale).toBeGreaterThanOrEqual(toDirected(FOUR, room, 'vertical', 16, 24).scale);
		}
	});

	test('auto may run down then across, as the photo grid turns a page', () => {
		// Two tall boxes then two short ones: a column of the tall and a column of the short wastes the least room.
		const laid = toDirected([TABLET, TABLET, PHONE, PHONE], { width: 600, height: 1200 }, 'auto');
		expect(laid.places[0].x).toBe(laid.places[1].x);
		expect(laid.places[1].y).toBeGreaterThan(laid.places[0].y);
		expect(laid.places[2].x).toBeGreaterThan(laid.places[0].x);
	});

	test('every direction keeps each box its true size against the others', () => {
		for (const direction of ['horizontal', 'vertical', 'auto'] as const) {
			const laid = toDirected(FOUR, { width: 900, height: 700 }, direction, 16);
			expect(laid.places.map(({ width, height }) => ({ width, height }))).toEqual(FOUR);
		}
	});

	test('nothing to lay out is an empty room', () => {
		expect(toDirected([], { width: 100, height: 100 }, 'auto')).toEqual({
			scale: 1,
			width: 0,
			height: 0,
			places: []
		});
	});
});
