import { describe, expect, test } from 'vite-plus/test';
import { toBounds, toLaid, type LaidBoxType } from './layout';
import type { PlaceType } from './pack';

const LAPTOP = { width: 1700, height: 1060 };
const PHONE = { width: 417, height: 876 };

/** A laptop and a phone, in light and then in dark, as the board hands them over. */
const BOXES: LaidBoxType[] = [
	{ ...LAPTOP, group: 'main:light', pair: 'main:laptop' },
	{ ...PHONE, group: 'main:light', pair: 'main:phone' },
	{ ...LAPTOP, group: 'main:dark', pair: 'main:laptop' },
	{ ...PHONE, group: 'main:dark', pair: 'main:phone' }
];
const COMPUTER = { width: 1600, height: 900 };
const HANDHELD = { width: 390, height: 780 };

function overlaps(a: PlaceType, b: PlaceType): boolean {
	return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function isApart(places: PlaceType[]): boolean {
	return places.every((a, at) => places.slice(at + 1).every((b) => !overlaps(a, b)));
}

describe('toLaid', () => {
	test('across is one row and down is one column, in order, with none overlapping', () => {
		const across = toLaid(BOXES, COMPUTER, 'across', 20, 30);
		expect(across.places.map((place) => place.x)).toEqual(
			across.places.map((place) => place.x).toSorted((a, b) => a - b)
		);
		expect(isApart(across.places)).toBe(true);
		expect(across.height).toBeCloseTo(Math.max(...across.places.map((place) => place.height)));

		const down = toLaid(BOXES, COMPUTER, 'down', 20, 30);
		expect(down.places.map((place) => place.y)).toEqual(
			down.places.map((place) => place.y).toSorted((a, b) => a - b)
		);
		expect(isApart(down.places)).toBe(true);
	});

	test('auto draws the screens at least as large as a row or a column does, in any room', () => {
		for (const room of [COMPUTER, HANDHELD]) {
			const auto = toLaid(BOXES, room, 'auto', 20, 30);
			expect(auto.scale).toBeGreaterThanOrEqual(toLaid(BOXES, room, 'across', 20, 30).scale);
			expect(auto.scale).toBeGreaterThanOrEqual(toLaid(BOXES, room, 'down', 20, 30).scale);
			expect(isApart(auto.places)).toBe(true);
		}
	});

	test('two laptops sit side by side on a computer and one over the other on a phone', () => {
		const laptops: LaidBoxType[] = [
			{ ...LAPTOP, group: 'main:light', pair: 'main:laptop' },
			{ ...LAPTOP, group: 'main:dark', pair: 'main:laptop' }
		];
		const wide = toLaid(laptops, COMPUTER, 'auto').places;
		expect(wide[0].y).toBe(wide[1].y);
		const tall = toLaid(laptops, HANDHELD, 'auto').places;
		expect(tall[0].x).toBe(tall[1].x);
	});

	test('pairs keeps the light and dark of one screen next to each other, each in its own place', () => {
		const laid = toLaid(BOXES, COMPUTER, 'pairs', 20, 30);
		expect(laid.places).toHaveLength(4);
		expect(isApart(laid.places)).toBe(true);
		// The two laptops touch nothing between them, and neither do the two phones: no other box lies between.
		const [laptop, phone, darkLaptop, darkPhone] = laid.places;
		const between = (a: PlaceType, b: PlaceType, other: PlaceType) =>
			overlaps(toBounds([a, b]), other);
		expect(between(laptop, darkLaptop, phone) || between(laptop, darkLaptop, darkPhone)).toBe(
			false
		);
		expect(between(phone, darkPhone, laptop) || between(phone, darkPhone, darkLaptop)).toBe(false);
	});

	test('stacked piles a phone on its laptop, lower and further right, and keeps the two piles apart', () => {
		const laid = toLaid(BOXES, COMPUTER, 'stack', 20, 30);
		const [laptop, phone, darkLaptop, darkPhone] = laid.places;
		expect(overlaps(laptop, phone)).toBe(true);
		expect(phone.x + phone.width).toBeGreaterThan(laptop.x + laptop.width);
		expect(phone.y + phone.height).toBeGreaterThan(laptop.y + laptop.height);
		expect(overlaps(toBounds([laptop, phone]), toBounds([darkLaptop, darkPhone]))).toBe(false);
	});

	test('every layout fits the room whole', () => {
		for (const layout of ['auto', 'across', 'down', 'stack', 'pairs'] as const) {
			const laid = toLaid(BOXES, COMPUTER, layout, 20, 30);
			const bounds = toBounds(laid.places);
			expect(bounds.x).toBeGreaterThanOrEqual(-0.5);
			expect(bounds.y).toBeGreaterThanOrEqual(-0.5);
			expect(bounds.width * laid.scale).toBeLessThanOrEqual(COMPUTER.width + 1);
			expect(bounds.height * laid.scale).toBeLessThanOrEqual(COMPUTER.height + 1);
			expect(laid.width).toBeCloseTo(bounds.width, 0);
		}
	});
});

describe('toBounds', () => {
	test('holds every place, wherever each was put', () => {
		expect(
			toBounds([
				{ x: -50, y: 10, width: 100, height: 100 },
				{ x: 200, y: -20, width: 100, height: 100 }
			])
		).toEqual({ x: -50, y: -20, width: 350, height: 130 });
	});
});
