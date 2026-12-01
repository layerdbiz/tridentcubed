// The Dashboard's lists side by side in one strip (#578, Justin, 2026-11-30: a tap on a list far away should slide
// through the lists in between, not straight to it). The list on show sits in place, each other a width further along
// for each list between, and a change of list moves the whole strip, so a far tap flies past every list on the way and
// a swipe brings in a list already drawn. The other four are drawn one at a time once the first screen is up, nearest
// first (`ready` counts them), so the first screen comes no later; the shell drops them while a project is open, since
// the Dashboard stays drawn under it and each change there would work out five lists.
import { DASHBOARD_LISTS, type DashboardListType } from '../dashboard/dashboard.utils';

// A flight to the next list, and how much longer for each list it passes.
const FLIGHT_MS = 300;
const PASS_MS = 80;

/** A list in the strip: which one, how many widths from the one on show, and whether it is the one on show. */
export type ShellStripType = { page: DashboardListType; place: number; isOn: boolean };

/**
 * The lists the strip draws, in the menu's order: the one on show; the `ready` lists nearest it, the next one to the
 * right before the one to the left; the one peeking in during a swipe; and, in a flight, every list between the one it
 * `landed` on last and the one on show.
 */
export function toShellStrip({
	on,
	landed,
	ready,
	peek
}: {
	on: DashboardListType;
	landed: DashboardListType;
	ready: number;
	peek?: DashboardListType;
}): ShellStripType[] {
	const at = DASHBOARD_LISTS.indexOf(on);
	const from = DASHBOARD_LISTS.indexOf(landed);
	const drawn = new Set([on, ...toNearest(at).slice(0, ready)]);
	if (peek) drawn.add(peek);
	for (let index = Math.min(at, from); index <= Math.max(at, from); index += 1) {
		drawn.add(DASHBOARD_LISTS[index]);
	}
	return DASHBOARD_LISTS.flatMap((page, index) =>
		drawn.has(page) ? [{ page, place: index - at, isOn: page === on }] : []
	);
}

/** How long the strip takes to fly from one list to another: a flight to the next list, longer for each it passes. */
export function toShellFlightMs(from: DashboardListType, to: DashboardListType) {
	const passed = Math.max(
		0,
		Math.abs(DASHBOARD_LISTS.indexOf(to) - DASHBOARD_LISTS.indexOf(from)) - 1
	);
	return FLIGHT_MS + PASS_MS * passed;
}

// The other lists by how near they are to the one at `at`: the next one to the right, then the one to the left, then
// the ones two away, and on.
function toNearest(at: number) {
	const nearest: DashboardListType[] = [];
	for (let step = 1; step < DASHBOARD_LISTS.length; step += 1) {
		for (const index of [at + step, at - step]) {
			const page = DASHBOARD_LISTS[index];
			if (page) nearest.push(page);
		}
	}
	return nearest;
}
