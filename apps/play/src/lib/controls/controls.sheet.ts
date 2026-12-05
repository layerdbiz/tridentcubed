// How tall More's sheet is (#654; Justin, 2026-12-05: "slide it up and down... and then close it by dragging it all
// the way down or tapping on it one time"). Its grab bar sets the height by dragging; let go low enough and it
// closes, keeping the height it had.

/** The sheet's height to start, in pixels: most of a phone, never more than this on a big screen. */
export const SHEET_START = 600;
/** The least the sheet can be while it stays open; let go lower and it closes. */
export const SHEET_LEAST = 180;
/** What stays clear above the sheet at its tallest, so the menu's button and the page still show. */
export const SHEET_CLEAR = 140;
/** How far a press must move to be a drag rather than a tap, in pixels. */
export const SHEET_TAP = 6;

/** The height a sheet can have in a window `room` pixels tall. */
export function toSheetHeight(height: number, room: number): number {
	const most = Math.max(SHEET_LEAST, room - SHEET_CLEAR);
	return Math.round(Math.min(most, Math.max(SHEET_LEAST, height)));
}

/** The height a kept height (or none) starts at in a window `room` pixels tall. */
export function fromKeptSheet(kept: string | null, room: number): number {
	const height = Number(kept);
	return toSheetHeight(
		Number.isFinite(height) && height > 0 ? height : Math.min(SHEET_START, room * 0.7),
		room
	);
}

/** What letting go of the grab bar does: a tap or a drag below the least height closes it. */
export function toLetGo(moved: number, dragged: number): 'close' | 'stay' {
	if (Math.abs(moved) < SHEET_TAP) return 'close';
	return dragged < SHEET_LEAST ? 'close' : 'stay';
}
