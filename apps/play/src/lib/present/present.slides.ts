// Presentation on the page view (#642; Justin, 2026-12-05): a page's versions one at a time, like a slideshow, with a
// strip of letters at the bottom. The ideas and words are the app's own presentation mode
// (`apps/app/src/lib/report/report.presentation.svelte.ts`, #324), copied here: a swipe or drag slides with the
// finger and turns when let go past a sixth of the way or flicked; the arrow keys turn at once.

/** A drag let go past this share of the room, or flicked faster than this (pixels a millisecond), turns. */
const FAR = 1 / 6;
const FLICK = 0.35;

/** The keys that turn: only the side arrows, so a page keeps Up, Down and the space bar for its own scrolling. */
const KEY_TURNS: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };

/**
 * Each version's letter for the strip: the first letter of its name (Main M, Next N, an idea its own letter), and as
 * many more as it takes to tell two apart that start the same (a component's Appearance Ap and Animation An).
 */
export function toLetters(labels: string[]): string[] {
	return labels.map((label, index) => {
		let length = 1;
		while (
			length < label.length &&
			labels.some(
				(other, at) =>
					at !== index &&
					other.slice(0, length).toLowerCase() === label.slice(0, length).toLowerCase()
			)
		)
			length += 1;
		const letters = label.slice(0, length);
		return letters.charAt(0).toUpperCase() + letters.slice(1);
	});
}

/**
 * Where a drag goes when let go: 1 the next (dragged to the left), -1 the one before, 0 back into place. A flick goes
 * the way it was flicked.
 */
export function turnOf(distance: number, flick: number, size: number): number {
	if (Math.abs(flick) > FLICK) return flick < 0 ? 1 : -1;
	if (Math.abs(distance) > size * FAR) return distance < 0 ? 1 : -1;
	return 0;
}

/** The slide a turn shows, from the one at `at`: never before the first or past the last. */
export function toSlide(at: number, turn: number, count: number): number {
	return Math.max(0, Math.min(count - 1, at + turn));
}

/** How far a key turns: the side arrows one either way, held with no Ctrl, Alt, Cmd or Shift; any other key none. */
export function toKeyTurn(event: {
	key: string;
	altKey?: boolean;
	ctrlKey?: boolean;
	metaKey?: boolean;
	shiftKey?: boolean;
}): number {
	if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return 0;
	return KEY_TURNS[event.key] ?? 0;
}
