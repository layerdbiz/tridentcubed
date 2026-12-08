import { describe, expect, test } from 'vite-plus/test';
import { toBounds, toLaid, toLaidInRows, type LaidBoxType } from './screens.layout';
import type { PlaceType } from './screens.direction';

const LAPTOP = { width: 1700, height: 1060 };
const PHONE = { width: 417, height: 876 };

/** A laptop and a phone, in light and then in dark, as the board hands them over. */
const BOXES: LaidBoxType[] = [
	{ ...LAPTOP, group: 'main:light' },
	{ ...PHONE, group: 'main:light' },
	{ ...LAPTOP, group: 'main:dark' },
	{ ...PHONE, group: 'main:dark' }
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
	test('horizontal is one row and vertical is one column, in order, with none overlapping', () => {
		const horizontal = toLaid(BOXES, COMPUTER, 'horizontal', 20, 30);
		expect(horizontal.places.map((place) => place.x)).toEqual(
			horizontal.places.map((place) => place.x).toSorted((a, b) => a - b)
		);
		expect(isApart(horizontal.places)).toBe(true);
		expect(horizontal.height).toBeCloseTo(
			Math.max(...horizontal.places.map((place) => place.height))
		);

		const vertical = toLaid(BOXES, COMPUTER, 'vertical', 20, 30);
		expect(vertical.places.map((place) => place.y)).toEqual(
			vertical.places.map((place) => place.y).toSorted((a, b) => a - b)
		);
		expect(isApart(vertical.places)).toBe(true);
	});

	test('auto draws the screens at least as large as a row or a column does, in any room', () => {
		for (const room of [COMPUTER, HANDHELD]) {
			const auto = toLaid(BOXES, room, 'auto', 20, 30);
			expect(auto.scale).toBeGreaterThanOrEqual(toLaid(BOXES, room, 'horizontal', 20, 30).scale);
			expect(auto.scale).toBeGreaterThanOrEqual(toLaid(BOXES, room, 'vertical', 20, 30).scale);
			expect(isApart(auto.places)).toBe(true);
		}
	});

	test('two laptops sit side by side on a computer and one over the other on a phone', () => {
		const laptops: LaidBoxType[] = [
			{ ...LAPTOP, group: 'main:light' },
			{ ...LAPTOP, group: 'main:dark' }
		];
		const wide = toLaid(laptops, COMPUTER, 'auto').places;
		expect(wide[0].y).toBe(wide[1].y);
		const tall = toLaid(laptops, HANDHELD, 'auto').places;
		expect(tall[0].x).toBe(tall[1].x);
	});

	test('stacked piles a phone on its laptop, lower and further right, and keeps the two piles apart', () => {
		const laid = toLaid(BOXES, COMPUTER, 'auto', 20, 30, true);
		const [laptop, phone, darkLaptop, darkPhone] = laid.places;
		expect(overlaps(laptop, phone)).toBe(true);
		expect(phone.x + phone.width).toBeGreaterThan(laptop.x + laptop.width);
		expect(phone.y + phone.height).toBeGreaterThan(laptop.y + laptop.height);
		expect(overlaps(toBounds([laptop, phone]), toBounds([darkLaptop, darkPhone]))).toBe(false);
	});

	test('stacked works with every direction: horizontal puts the piles in a row, vertical in a column', () => {
		const horizontal = toLaid(BOXES, HANDHELD, 'horizontal', 20, 30, true).places;
		expect(horizontal[2].x).toBeGreaterThan(horizontal[1].x);
		expect(horizontal[2].y).toBe(horizontal[0].y);
		const vertical = toLaid(BOXES, COMPUTER, 'vertical', 20, 30, true).places;
		expect(vertical[2].y).toBeGreaterThan(vertical[1].y);
		expect(vertical[2].x).toBe(vertical[0].x);
	});

	test('every direction fits the room whole', () => {
		for (const [direction, isStacked] of [
			['auto', false],
			['horizontal', false],
			['vertical', false],
			['auto', true],
			['horizontal', true],
			['vertical', true]
		] as const) {
			const laid = toLaid(BOXES, COMPUTER, direction, 20, 30, isStacked);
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

describe('toLaidInRows', () => {
	const DRAWINGS: LaidBoxType[] = [
		{ width: 80, height: 40, group: 'size' },
		{ width: 120, height: 60, group: 'size' },
		{ width: 90, height: 40, group: 'color' },
		{ width: 90, height: 40, group: 'color' },
		{ width: 90, height: 40, group: 'color' }
	];

	test('lays each group in a row from the left, rows one under the other, in order', () => {
		const laid = toLaidInRows(DRAWINGS, COMPUTER, 0, 0);
		expect(laid.scale).toBe(1);
		expect(laid.places.map((place) => [place.x, place.y])).toEqual([
			[0, 0],
			[80, 0],
			[0, 60],
			[90, 60],
			[180, 60]
		]);
		expect(laid.width).toBe(270);
		expect(laid.height).toBe(100);
	});

	test('keeps a gap between drawings and more between rows, with room for each name', () => {
		const laid = toLaidInRows(DRAWINGS, COMPUTER, 10, 20);
		expect(isApart(laid.places)).toBe(true);
		expect(laid.places[1].x).toBe(90);
		expect(laid.places[2].y).toBe(80 + 15);
		expect(laid.places[0].height).toBe(60);
	});

	test('fits a canvas too small by drawing everything smaller', () => {
		const laid = toLaidInRows(DRAWINGS, { width: 135, height: 900 }, 0, 0);
		expect(laid.scale).toBeCloseTo(0.5);
	});

	test('lays nothing out for no drawings', () => {
		expect(toLaidInRows([], COMPUTER).places).toEqual([]);
	});
});
