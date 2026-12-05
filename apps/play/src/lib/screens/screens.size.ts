// How big the thing is drawn on each screen (#643; Justin, 2026-12-05). Its width is the device's, a typed number, or
// Fit (the thing's own width); its height the device's, Full (the whole page at once, so the frame grows to the
// page's whole height) or Fit (the thing's own height). Auto, the start, takes what the thing is: a page starts on
// the device's width with its whole height, a component on its own width and height. What it is is found by
// measuring it, never by a mark in a file (`frame/frame.size.ts`); a page on another site cannot be measured and
// keeps the device's size.
import type { SizeType } from './screens.viewport';

/** What a thing turned out to be: a page follows the width of its frame, a component keeps its own. */
export type FoundType = 'page' | 'component';
/** The width the Controls ask for: found by itself, the device's, the thing's own, or a typed number of pixels. */
export type WidthType = 'auto' | 'device' | 'fit' | number;
/** The height the Controls ask for: found by itself, the device's, the whole page, or the thing's own. */
export type HeightType = 'auto' | 'device' | 'full' | 'fit';

/** What a frame measured of the thing in it. */
export type ProbeType = {
	/** What it is; null when nothing is drawn yet. */
	found: FoundType | null;
	/** How far right anything is drawn, at the device's width: the thing's own width. */
	right: number;
	/** At this width and the device's height: how far down anything is drawn, and the whole page's height. */
	measure: (width: number) => { bottom: number; full: number };
};

export type PageSizeType = SizeType & { found: FoundType | null };

/**
 * The size of the page on one screen, for a device whose page is `device`. With no probe (nothing measured yet, or a
 * page on another site) only a typed width changes it.
 */
export function toPageSize(
	device: SizeType,
	width: WidthType,
	height: HeightType,
	probe: ProbeType | null
): PageSizeType {
	const found = probe?.found ?? null;
	const across = width === 'auto' ? (found === 'component' ? 'fit' : 'device') : width;
	const down =
		height === 'auto' ? (found === 'component' ? 'fit' : found ? 'full' : 'device') : height;

	const shownWidth =
		typeof across === 'number'
			? across
			: across === 'fit' && probe && probe.right >= 1
				? Math.ceil(probe.right)
				: device.width;
	if (!probe || down === 'device') return { width: shownWidth, height: device.height, found };

	const measured = probe.measure(shownWidth);
	const shownHeight = Math.ceil(down === 'full' ? measured.full : measured.bottom);
	return { width: shownWidth, height: shownHeight >= 1 ? shownHeight : device.height, found };
}
