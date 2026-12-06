// The Dashboard's lists side by side in one strip (#578): which lists are drawn, where each sits, and how long a
// flight from one list to another takes.
import { describe, expect, it } from 'vite-plus/test';
import { toShellFlightMs, toShellStrip } from './shell.utils';

function drawn(...args: Parameters<typeof toShellStrip>) {
	return toShellStrip(...args).map((list) => list.page);
}

describe('the strip at rest', () => {
	it('draws only the list on show until the others are ready, in its place', () => {
		expect(toShellStrip({ on: 'team', landed: 'team', ready: 0 })).toEqual([
			{ page: 'team', place: 0, isOn: true }
		]);
	});

	it('draws the lists nearest the one on show first, the next one to the right before the one to the left', () => {
		expect(drawn({ on: 'team', landed: 'team', ready: 1 })).toEqual(['team', 'transport']);
		expect(drawn({ on: 'team', landed: 'team', ready: 2 })).toEqual([
			'customers',
			'team',
			'transport'
		]);
		expect(drawn({ on: 'team', landed: 'team', ready: 3 })).toEqual([
			'customers',
			'team',
			'transport',
			'facilities'
		]);
		expect(drawn({ on: 'projects', landed: 'projects', ready: 2 })).toEqual([
			'projects',
			'customers',
			'team'
		]);
	});

	it('draws all five, in the menu’s order, once the other four are ready', () => {
		expect(toShellStrip({ on: 'customers', landed: 'customers', ready: 4 })).toEqual([
			{ page: 'projects', place: -1, isOn: false },
			{ page: 'customers', place: 0, isOn: true },
			{ page: 'team', place: 1, isOn: false },
			{ page: 'transport', place: 2, isOn: false },
			{ page: 'facilities', place: 3, isOn: false }
		]);
	});
});

describe('the strip in a swipe', () => {
	it('draws the list peeking in beside the one on show, ready or not', () => {
		expect(toShellStrip({ on: 'team', landed: 'team', ready: 0, peek: 'customers' })).toEqual([
			{ page: 'customers', place: -1, isOn: false },
			{ page: 'team', place: 0, isOn: true }
		]);
	});
});

describe('the strip in a flight', () => {
	it('draws every list between the one it left and the one it lands on, each a width further along', () => {
		expect(toShellStrip({ on: 'facilities', landed: 'projects', ready: 0 })).toEqual([
			{ page: 'projects', place: -4, isOn: false },
			{ page: 'customers', place: -3, isOn: false },
			{ page: 'team', place: -2, isOn: false },
			{ page: 'transport', place: -1, isOn: false },
			{ page: 'facilities', place: 0, isOn: true }
		]);
		expect(drawn({ on: 'customers', landed: 'transport', ready: 0 })).toEqual([
			'customers',
			'team',
			'transport'
		]);
	});

	it('takes 0.3 s to the next list, and 0.08 s more for each list it passes', () => {
		for (const [from, to, ms] of [
			['projects', 'customers', 300],
			['team', 'customers', 300],
			['projects', 'team', 380],
			['facilities', 'customers', 460],
			['projects', 'facilities', 540],
			['team', 'team', 300]
		] as const) {
			expect(toShellFlightMs(from, to), `${from} to ${to}`).toBe(ms);
		}
	});
});
