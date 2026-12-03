// The ways the screens are laid out on the canvas (#584; Justin, 2026-12-02: "it should show them in different
// layouts"). Auto is the packer: every way of rows and columns is tried, and the one that draws the screens largest
// in the room wins, so two phones sit side by side on a computer and one over the other on a phone. Across and Down
// are one row or one column. Stacked piles the screens of one version in one theme on each other, the largest at the
// back and each smaller one in front, down and to the right. Pairs keeps each screen's light beside its dark. Every
// layout gives each screen a place of its own; the viewer may then move any of them by hand.
import { toPacked, type PackedType, type PlaceType } from './pack';
import type { LayoutType } from './settings';
import type { SizeType } from './viewport';

export type LaidBoxType = SizeType & {
	/** The screens that belong together: one version in one theme, on every device. */
	group: string;
	/** The screens that are one device in every theme. */
	pair: string;
};

type LineType = SizeType & { places: PlaceType[] };

/** How far a stacked screen stands out past the one behind it, as a share of its own width and height. */
const OUT = { across: 0.22, down: 0.08 };

/**
 * Lays `boxes` out in `room`. `gap` and `label` are screen pixels at the fitted scale: the space between boxes, and
 * the line above each box for its name.
 */
export function toLaid(
	boxes: LaidBoxType[],
	room: SizeType,
	layout: LayoutType,
	gap = 0,
	label = 0
): PackedType {
	if (!boxes.length) return { scale: 1, width: 0, height: 0, places: [] };

	if (layout === 'pairs') {
		// The packer keeps the boxes of a group next to each other, so each pair is handed to it as one.
		const order = boxes
			.map((box, index) => ({ box, index }))
			.toSorted(
				(a, b) =>
					boxes.findIndex((each) => each.pair === a.box.pair) -
						boxes.findIndex((each) => each.pair === b.box.pair) || a.index - b.index
			);
		const packed = toPacked(
			order.map((each) => each.box),
			room,
			gap,
			label,
			order.map((each) => each.box.pair)
		);
		const places: PlaceType[] = [];
		for (const [at, each] of order.entries()) places[each.index] = packed.places[at];
		return { ...packed, places };
	}

	if (layout === 'across' || layout === 'down')
		return settle(
			(space, line) =>
				toLine(
					boxes.map((box) => ({ width: box.width, height: box.height + line })),
					layout,
					space
				),
			room,
			gap,
			label
		);

	if (layout === 'stack')
		return settle((space, line) => toPiles(boxes, room, space, line), room, gap, label);

	return toPacked(
		boxes,
		room,
		gap,
		label,
		boxes.map((box) => box.group)
	);
}

/** The gap and the name's line are fixed on screen, so their size on the canvas depends on the scale: a few rounds settle it. */
function settle(
	lay: (gap: number, label: number) => LineType,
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

function toScale(size: SizeType, room: SizeType): number {
	return Math.min(1, room.width / Math.max(1, size.width), room.height / Math.max(1, size.height));
}

/** One row or one column, each box in the middle of it the other way. */
function toLine(boxes: SizeType[], way: 'across' | 'down', gap: number): LineType {
	const isAcross = way === 'across';
	const width = isAcross
		? boxes.reduce((sum, box) => sum + box.width, 0) + gap * (boxes.length - 1)
		: Math.max(...boxes.map((box) => box.width));
	const height = isAcross
		? Math.max(...boxes.map((box) => box.height))
		: boxes.reduce((sum, box) => sum + box.height, 0) + gap * (boxes.length - 1);

	let at = 0;
	const places = boxes.map((box) => {
		const place = isAcross
			? { x: at, y: (height - box.height) / 2, width: box.width, height: box.height }
			: { x: (width - box.width) / 2, y: at, width: box.width, height: box.height };
		at += (isAcross ? box.width : box.height) + gap;
		return place;
	});
	return { width, height, places };
}

/** Each group's screens in a pile, and the piles in the row or column that draws them larger. */
function toPiles(boxes: LaidBoxType[], room: SizeType, gap: number, label: number): LineType {
	const groups = [...new Set(boxes.map((box) => box.group))];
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

	const across = toLine(piles, 'across', gap);
	const down = toLine(piles, 'down', gap);
	const line = toScale(across, room) >= toScale(down, room) ? across : down;

	const places: PlaceType[] = [];
	for (const [at, pile] of piles.entries()) {
		for (const each of pile.places)
			places[each.index] = {
				x: line.places[at].x + each.x,
				y: line.places[at].y + each.y,
				width: each.width,
				height: each.height
			};
	}
	return { width: line.width, height: line.height, places };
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
