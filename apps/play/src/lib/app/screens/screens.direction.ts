// Which way the screens run on the canvas (#644, spec #640; Justin, 2026-12-05): the app's Direction, copied from how
// a report page lays its photos out (`apps/app/src/lib/photo/photo.attachments.ts`: `photoPlaceOf`, `fitGrid`;
// `DIRECTIONS` in `apps/app/src/lib/report/report.constants.ts`). Horizontal runs them across, Vertical down, and
// Auto tries every way of running them across then down, or down then across, in rows or columns of any length,
// and takes the one that wastes the least room: under the app's Fit, the one that shows them biggest. Only the order
// and the direction come from the photos: a screen is never stretched to its cell, as Fill does a photo, but keeps
// its true size against the others (a phone stays smaller than a laptop), and all are drawn at one scale. Each row
// sits in the middle across, and each screen in the middle of its row, as Fit sets a photo in its row.
import type { SizeType } from './screens.viewport';

/** The app's Direction words (`DIRECTIONS` in `apps/app/src/lib/report/report.constants.ts`). */
export const DIRECTIONS = ['horizontal', 'vertical', 'auto'] as const;
export type DirectionType = (typeof DIRECTIONS)[number];

export type PlaceType = { x: number; y: number; width: number; height: number };
export type PackedType = { scale: number; width: number; height: number; places: PlaceType[] };
export type ArrangedType = SizeType & { places: PlaceType[] };

/** One way of running the boxes: across then down with `run` to a row, or down then across with `run` to a column. */
export type WayType = { order: 'across' | 'down'; run: number };

/**
 * Lays `boxes` out in `room`, the way `direction` says. `gap` and `label` are screen pixels at the fitted scale: the
 * space between boxes, and the line above each box for its name, which is part of the box's place.
 */
export function toDirected(
	boxes: SizeType[],
	room: SizeType,
	direction: DirectionType,
	gap = 0,
	label = 0
): PackedType {
	return toDirectedBy(
		boxes.length,
		room,
		direction,
		(way, space, line) =>
			toArranged(
				boxes.map((box) => ({ width: box.width, height: box.height + line })),
				way,
				space
			),
		gap,
		label
	);
}

/**
 * Lays `count` things out the way `direction` says, where `lay` arranges them one way with the gap and the name's line
 * in the canvas's pixels (a pile of screens grows with its names' lines). Auto keeps the way that draws them largest
 * in the room; a later way wins only when it is larger, so across comes before down.
 */
export function toDirectedBy(
	count: number,
	room: SizeType,
	direction: DirectionType,
	lay: (way: WayType, gap: number, label: number) => ArrangedType,
	gap = 0,
	label = 0
): PackedType {
	if (!count) return { scale: 1, width: 0, height: 0, places: [] };
	let best: PackedType | undefined;
	let most = -1;
	for (const way of toWays(count, direction)) {
		const laid = settle((space, line) => lay(way, space, line), room, gap, label);
		const reach = toReach(laid, room);
		if (reach > most + 1e-9) {
			best = laid;
			most = reach;
		}
	}
	return best ?? { scale: 1, width: 0, height: 0, places: [] };
}

/** The ways a direction may run `count` things: one row, one column, or under Auto every row and column length. */
export function toWays(count: number, direction: DirectionType): WayType[] {
	if (direction === 'horizontal') return [{ order: 'across', run: count }];
	if (direction === 'vertical') return [{ order: 'down', run: count }];
	const ways: WayType[] = [];
	for (let run = 1; run <= count; run += 1)
		ways.push({ order: 'across', run }, { order: 'down', run });
	return ways;
}

/**
 * Boxes run one way at their own sizes: across, rows of `run` from the top, each row in the middle across and each
 * box in the middle of its row; down, the same turned, columns of `run` from the left.
 */
export function toArranged(boxes: SizeType[], way: WayType, gap: number): ArrangedType {
	if (way.order === 'across') return toRows(boxes, way.run, gap);
	const turned = toRows(
		boxes.map((box) => ({ width: box.height, height: box.width })),
		way.run,
		gap
	);
	return {
		width: turned.height,
		height: turned.width,
		places: turned.places.map((place) => ({
			x: place.y,
			y: place.x,
			width: place.height,
			height: place.width
		}))
	};
}

function toRows(boxes: SizeType[], run: number, gap: number): ArrangedType {
	const rows: SizeType[][] = [];
	for (let at = 0; at < boxes.length; at += Math.max(1, run))
		rows.push(boxes.slice(at, at + Math.max(1, run)));
	const sizes = rows.map((row) => ({
		width: row.reduce((sum, box) => sum + box.width, 0) + gap * (row.length - 1),
		height: Math.max(...row.map((box) => box.height))
	}));
	const width = Math.max(0, ...sizes.map((size) => size.width));
	const height = sizes.reduce((sum, size) => sum + size.height, 0) + gap * (rows.length - 1);

	const places: PlaceType[] = [];
	let y = 0;
	for (const [at, row] of rows.entries()) {
		let x = (width - sizes[at].width) / 2;
		for (const box of row) {
			places.push({
				x,
				y: y + (sizes[at].height - box.height) / 2,
				width: box.width,
				height: box.height
			});
			x += box.width + gap;
		}
		y += sizes[at].height + gap;
	}
	return { width, height, places };
}

/** The gap and the name's line are fixed on screen, so their size on the canvas depends on the scale: a few rounds settle it. */
function settle(
	lay: (gap: number, label: number) => ArrangedType,
	room: SizeType,
	gap: number,
	label: number
): PackedType {
	let laid = lay(0, 0);
	let scale = toScale(laid, room);
	for (let round = 0; round < 5; round += 1) {
		laid = lay(gap / scale, label / scale);
		const next = toScale(laid, room);
		const isSettled = Math.abs(next - scale) < 0.0005;
		scale = next;
		if (isSettled) break;
	}
	return { scale, ...laid };
}

/** The scale the room draws them at, never larger than their own size. */
function toScale(size: SizeType, room: SizeType): number {
	return Math.min(1, toReach(size, room));
}

/** How large the room could draw them: what Auto compares, so ways that all fit whole still differ. */
function toReach(size: SizeType, room: SizeType): number {
	return Math.min(room.width / Math.max(1, size.width), room.height / Math.max(1, size.height));
}
