// How the screens are laid out on the canvas (#584, #644; Justin, 2026-12-02: "it should show them in different
// layouts"). The Direction is the app's (`screens/screens.direction.ts`): Horizontal one row, Vertical one column, Auto
// the way that wastes the least room for the canvas's shape, every screen at its true size. Stacked is a switch of its
// own, with any direction (Justin, 2026-12-02): the screens of one version in one theme are piled on each other, the
// largest at the back and each smaller one in front, down and to the right, and the direction lays the piles out.
// Every layout gives each screen a place of its own; the viewer may then move any of them by hand (Free).
import {
	toArranged,
	toDirected,
	toDirectedBy,
	type ArrangedType,
	type DirectionType,
	type PackedType,
	type PlaceType,
	type WayType
} from './screens.direction';
import type { SizeType } from './screens.viewport';

export type LaidBoxType = SizeType & {
	/** The screens that belong together: one version in one theme, on every device. */
	group: string;
};

/** How far a stacked screen stands out past the one behind it, as a share of its own width and height. */
const OUT = { across: 0.22, down: 0.08 };

/**
 * Lays `boxes` out in `room`. `gap` and `label` are screen pixels at the fitted scale: the space between boxes, and
 * the line above each box for its name. `isStacked` piles each group first.
 */
export function toLaid(
	boxes: LaidBoxType[],
	room: SizeType,
	direction: DirectionType,
	gap = 0,
	label = 0,
	isStacked = false
): PackedType {
	if (!isStacked) return toDirected(boxes, room, direction, gap, label);
	const groups = [...new Set(boxes.map((box) => box.group))];
	return toDirectedBy(
		groups.length,
		room,
		direction,
		(way, space, line) => toPiles(boxes, groups, way, space, line),
		gap,
		label
	);
}

/**
 * The Canvas view's layout (Justin, 2026-12-08): each group of boxes a row from the left, in order, and the rows one
 * under the other, so a component's values read like its Stories. Unlike the screens, `gap` and `label` are the
 * canvas's own pixels, so they shrink with everything else as it is fitted: dozens of rows each keeping a name line
 * the same size on screen would leave no room for the drawings themselves. A row stands a gap and a half below the
 * one before it.
 */
export function toLaidInRows(boxes: LaidBoxType[], room: SizeType, gap = 0, label = 0): PackedType {
	const laid = toRowsOf(boxes, gap, label);
	const scale = Math.min(
		1,
		room.width / Math.max(1, laid.width),
		room.height / Math.max(1, laid.height)
	);
	return { scale, ...laid };
}

function toRowsOf(boxes: LaidBoxType[], gap: number, label: number): ArrangedType {
	const places: PlaceType[] = [];
	let y = 0;
	let width = 0;
	const groups = [...new Set(boxes.map((box) => box.group))];
	for (const [at, group] of groups.entries()) {
		if (at > 0) y += gap * 1.5;
		let x = 0;
		let tallest = 0;
		for (const [index, box] of boxes.entries()) {
			if (box.group !== group) continue;
			places[index] = { x, y, width: box.width, height: box.height + label };
			x += box.width + gap;
			tallest = Math.max(tallest, box.height + label);
		}
		width = Math.max(width, x - gap);
		y += tallest;
	}
	return { width, height: y, places };
}

/** Each group's screens in a pile, and the piles run the one way given. */
function toPiles(
	boxes: LaidBoxType[],
	groups: string[],
	way: WayType,
	gap: number,
	label: number
): ArrangedType {
	const piles = groups.map((group) =>
		toPile(
			boxes
				.map((box, index) => ({
					index,
					width: box.width,
					height: box.height + label,
					group: box.group
				}))
				.filter((box) => box.group === group)
		)
	);
	const laid = toArranged(piles, way, gap);

	const places: PlaceType[] = [];
	for (const [at, pile] of piles.entries()) {
		for (const each of pile.places)
			places[each.index] = {
				x: laid.places[at].x + each.x,
				y: laid.places[at].y + each.y,
				width: each.width,
				height: each.height
			};
	}
	return { width: laid.width, height: laid.height, places };
}

/** One pile: the first box at the back, and each one after it in front, standing out down and to the right. */
function toPile(
	boxes: (SizeType & { index: number })[]
): SizeType & { places: (PlaceType & { index: number })[] } {
	let right = 0;
	let bottom = 0;
	const places = boxes.map((box, at) => {
		if (at > 0) {
			right += box.width * OUT.across;
			bottom += box.height * OUT.down;
		} else {
			right = box.width;
			bottom = box.height;
		}
		return {
			index: box.index,
			x: right - box.width,
			y: bottom - box.height,
			width: box.width,
			height: box.height
		};
	});
	const left = Math.min(...places.map((place) => place.x));
	const top = Math.min(...places.map((place) => place.y));
	return {
		width: right - left,
		height: bottom - top,
		places: places.map((place) => ({ ...place, x: place.x - left, y: place.y - top }))
	};
}

/** The box that holds every place, wherever each was put. */
export function toBounds(places: PlaceType[]): PlaceType {
	if (!places.length) return { x: 0, y: 0, width: 1, height: 1 };
	const left = Math.min(...places.map((place) => place.x));
	const top = Math.min(...places.map((place) => place.y));
	return {
		x: left,
		y: top,
		width: Math.max(...places.map((place) => place.x + place.width)) - left,
		height: Math.max(...places.map((place) => place.y + place.height)) - top
	};
}
