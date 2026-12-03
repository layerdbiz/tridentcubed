// What's New in the open app the moment SvelteKit finds a new version (#401): it asks for the newest history and
// starts the new version's download once, not again each time an answer lands. It did, about 15 times a second, until
// the tab was closed. Opened, it names the version, titles each day by its date, and links each released day to its
// notes on GitHub (#400).
import { fireEvent, render, within } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import type { HistoryType } from './history.utils';
import { HISTORY_PATH } from './releases.constants';
import { whatsNew } from './releases.state.svelte';
import { toReleaseUrl } from './releases.utils';
import ReleasesWhatsNew from './releases-whats-new.svelte';

const worker = vi.hoisted(() => ({ downloads: 0 }));

vi.mock('$app/state', () => ({ updated: { current: true, check: async () => true } }));
vi.mock('../update/update.utils', () => ({
	downloadWorker: async () => {
		worker.downloads += 1;
	},
	forgetWorker: async () => undefined,
	takeOver: async () => undefined
}));

const HISTORY: HistoryType = {
	head: 'b'.repeat(40),
	chain: ['a'.repeat(12), 'b'.repeat(12)],
	batches: []
};

const RELEASED: HistoryType = {
	head: 'c'.repeat(40),
	chain: ['a'.repeat(12), 'b'.repeat(12), 'c'.repeat(12)],
	version: 'v1.1.0',
	batches: [
		{
			day: '2026-11-26',
			from: '2026-11-26T15:00:00Z',
			to: '2026-11-26T16:00:00Z',
			release: { version: '1.1.0', url: toReleaseUrl('1.1.0') },
			changes: [
				{
					kind: 'feature',
					text: 'Pin anything',
					tickets: [346],
					at: '2026-11-26T15:00:00Z',
					landed: 2
				}
			]
		}
	]
};

async function settle() {
	for (let round = 0; round < 10; round += 1) await new Promise((done) => setTimeout(done));
}

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	worker.downloads = 0;
});

describe("What's New when a new version is out", () => {
	it('asks for the newest history and the new version once, not again each time an answer lands', async () => {
		const asked = vi.fn(async (_path: string) => Response.json(HISTORY));
		vi.stubGlobal('fetch', asked);

		render(ReleasesWhatsNew, { props: { save: { state: 'saved' } } });
		await settle();

		expect(asked.mock.calls.filter(([path]) => path === HISTORY_PATH)).toHaveLength(1);
		expect(worker.downloads).toBe(1);
	});

	// #572 (Justin, 2026-12-01: checking every few minutes "is kind of wasteful"): SvelteKit's own check says when a
	// new version is out, as the app opens, comes back into view and once an hour; nothing here asks on a timer.
	it('asks nothing on a timer: an app left open for hours reads the history once', async () => {
		vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
		const asked = vi.fn(async (_path: string, _init?: RequestInit) => Response.json(HISTORY));
		vi.stubGlobal('fetch', asked);

		render(ReleasesWhatsNew, { props: { save: { state: 'saved' } } });
		await settle();
		vi.advanceTimersByTime(3 * 60 * 60_000);
		await settle();

		expect(asked.mock.calls.filter(([path]) => path === HISTORY_PATH)).toHaveLength(1);
	});

	it('asks for the history so that one already on the device is not downloaded again', async () => {
		const asked = vi.fn(async (_path: string, _init?: RequestInit) => Response.json(HISTORY));
		vi.stubGlobal('fetch', asked);

		render(ReleasesWhatsNew, { props: { save: { state: 'saved' } } });
		await settle();

		const [, init] = asked.mock.calls.find(([path]) => path === HISTORY_PATH) ?? [];
		expect(init?.cache).toBe('no-cache');
	});
});

describe("What's New with releases", () => {
	it('opens a new release on its glow with the version, and links a released day to its notes', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => Response.json(RELEASED))
		);

		// Last seen on the commit before the release's change.
		whatsNew.seen = 'b'.repeat(40);
		const { findByRole, findByText } = render(ReleasesWhatsNew, {
			props: { save: { state: 'saved' } }
		});
		whatsNew.openAll();

		const link = await findByRole('link', { name: /v1\.1\.0 release notes/ });
		expect(link.getAttribute('href')).toBe(
			'https://github.com/layerdbiz/tridentcubed/releases/tag/v1.1.0'
		);
		// Something landed since the commit last seen: the head is the release's glow.
		const heading = await findByRole('heading', { name: 'v1.1.0' });
		expect(heading.closest('.glow')).not.toBeNull();
		expect(await findByText('New release')).toBeTruthy();
		// The glow ends on the library's wave.
		expect(heading.closest('.glow')?.querySelector('svg path')).not.toBeNull();
	});

	it('titles each day by its date in bold, with its version and what it holds beneath', async () => {
		whatsNew.close();
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => Response.json(RELEASED))
		);
		whatsNew.seen = 'c'.repeat(40);

		const { findByText } = render(ReleasesWhatsNew, { props: { save: { state: 'saved' } } });
		whatsNew.openAll();

		const day = await findByText('2026-11-26');
		const beneath = day.nextElementSibling!;
		expect(day.className).toContain('font-bold');
		expect(beneath.textContent?.replace(/\s+/g, ' ').trim()).toBe('v1.1.0 1 feature');
		// Each count follows a dot of its kind's full colour: green for features.
		expect(beneath.querySelector('[aria-hidden="true"]')?.className).toContain('bg-success');
	});

	it('opens on the glow every time: once everything is seen it says Latest release, not New release', async () => {
		whatsNew.close();
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => Response.json(RELEASED))
		);
		whatsNew.seen = 'c'.repeat(40);

		const { findByRole, findByText, queryByText } = render(ReleasesWhatsNew, {
			props: { save: { state: 'saved' } }
		});
		whatsNew.openAll();

		const heading = await findByRole('heading', { name: 'v1.1.0' });
		const glow = heading.closest<HTMLElement>('.glow')!;
		expect(glow).not.toBeNull();
		expect(await findByText('Latest release')).toBeTruthy();
		// Under it, what it brought, each count after its kind's icon, in place of its day (Justin, 2026-11-30).
		expect(within(glow).getByText('1 feature').firstElementChild?.className).toContain(
			'icon-[mdi--star-four-points-outline]'
		);
		expect(within(glow).queryByText(/2026-11-26/)).toBeNull();
		expect(queryByText('New release')).toBeNull();
	});

	it('opens only the newest release, one at a time, its lines all alike, with nothing marked new line by line', async () => {
		whatsNew.close();
		const older = {
			day: '2026-11-25',
			from: '2026-11-25T15:00:00Z',
			to: '2026-11-25T15:00:00Z',
			release: { version: '1.0.0', url: toReleaseUrl('1.0.0') },
			changes: [
				{
					kind: 'fix',
					text: 'A pin shows once',
					tickets: [],
					at: '2026-11-25T15:00:00Z',
					landed: 1
				}
			]
		};
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => Response.json({ ...RELEASED, batches: [...RELEASED.batches, older] }))
		);
		// Last seen before both: everything is new to this person.
		whatsNew.seen = 'a'.repeat(40);

		const { findByText, queryByText } = render(ReleasesWhatsNew, {
			props: { save: { state: 'saved' } }
		});
		whatsNew.openAll();

		expect(await findByText('Pin anything')).toBeTruthy();
		expect(queryByText('A pin shows once')).toBeNull();
		expect(await findByText('New release')).toBeTruthy();
		expect(queryByText('New')).toBeNull();
		expect(queryByText(/^\d+ new$/)).toBeNull();

		await fireEvent.click((await findByText('2026-11-25')).closest('[aria-expanded]')!);
		expect(await findByText('A pin shows once')).toBeTruthy();
		await vi.waitFor(() => expect(queryByText('Pin anything')).toBeNull());
	});
});

describe("What's New with a version of housekeeping", () => {
	it('names it on top, and tells what was done under Cleanup, on a purple dot (Justin, 2026-11-30)', async () => {
		whatsNew.close();
		const tidy = {
			day: '2026-11-28',
			from: '2026-11-29T04:23:00Z',
			to: '2026-11-29T04:23:00Z',
			release: { version: '1.2.0-next.31', url: toReleaseUrl('1.2.0-next.31') },
			changes: [
				{
					kind: 'housekeeping' as const,
					text: 'Every screen tells a phone from a desktop the same way.',
					tickets: [],
					at: '2026-11-29T04:23:00Z',
					landed: 3
				}
			]
		};
		vi.stubGlobal(
			'fetch',
			vi.fn(async () =>
				Response.json({
					...RELEASED,
					version: 'v1.2.0-next.31',
					batches: [tidy, ...RELEASED.batches]
				})
			)
		);
		whatsNew.seen = 'c'.repeat(40);

		const { findByRole, findByText, queryByText } = render(ReleasesWhatsNew, {
			props: { save: { state: 'saved' } }
		});
		whatsNew.openAll();

		expect(await findByRole('heading', { name: 'v1.2.0-next.31' })).toBeTruthy();
		expect(await findByText('Cleanup')).toBeTruthy();
		expect(
			await findByText('Every screen tells a phone from a desktop the same way.')
		).toBeTruthy();
		const glow = (await findByRole('heading', { name: 'v1.2.0-next.31' })).closest<HTMLElement>(
			'.glow'
		)!;
		expect(within(glow).getByText('1 cleanup').firstElementChild?.className).toContain(
			'icon-[mdi--broom]'
		);
		expect(queryByText(/housekeeping/i)).toBeNull();
		expect(queryByText(/Behind the scenes/)).toBeNull();
	});
});

describe("What's New telling a release in its highlights", () => {
	const TOLD: HistoryType = {
		...RELEASED,
		batches: [
			{
				...RELEASED.batches[0],
				changes: [
					{
						kind: 'feature',
						text: 'Pins',
						points: ['Pin anything to the menu.', 'Unpin it there too.'],
						tickets: [],
						at: '2026-11-26T15:00:00Z',
						landed: 2
					}
				]
			}
		]
	};

	it('shows each feature under a short bold title in the dark text, its highlights on light green bullets', async () => {
		whatsNew.close();
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => Response.json(TOLD))
		);
		whatsNew.seen = 'c'.repeat(40);

		const { findByText } = render(ReleasesWhatsNew, { props: { save: { state: 'saved' } } });
		whatsNew.openAll();

		const title = await findByText('Pins');
		expect(title.className).toContain('font-bold');
		expect(title.className).toContain('text-secondary');
		const point = await findByText('Pin anything to the menu.');
		expect(point.closest('li')?.querySelector('.bg-success-300')).not.toBeNull();
		expect(await findByText('Unpin it there too.')).toBeTruthy();
	});
});

describe("What's New on next.app, as release notes or every change", () => {
	const coming = {
		day: '2026-11-28',
		from: '2026-11-28T15:00:00Z',
		to: '2026-11-28T15:00:00Z',
		release: { version: '1.2.0', url: toReleaseUrl('1.2.0') },
		isUpcoming: true,
		changes: [
			{
				kind: 'feature' as const,
				text: 'Search',
				points: ['Search from the menu.'],
				tickets: [],
				at: '2026-11-28T15:00:00Z',
				landed: -1
			}
		]
	};
	const onDev = {
		day: '2026-11-26',
		from: '2026-11-26T20:00:00Z',
		to: '2026-11-26T20:00:00Z',
		release: { version: '1.1.0', url: toReleaseUrl('1.1.0'), date: '2026-11-26T20:00:00Z' },
		changes: [
			{
				kind: 'feature' as const,
				text: 'Pins',
				points: ['Pin anything to the menu.'],
				tickets: [],
				at: '2026-11-26T20:00:00Z',
				landed: -1
			}
		]
	};
	const NEXT: HistoryType = { ...RELEASED, version: 'v1.2.0-next.3', notes: [coming, onDev] };

	afterEach(() => localStorage.clear());

	it('opens on the release notes: Coming to dev, with no link to notes not yet made, then each release on dev', async () => {
		whatsNew.close();
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => Response.json(NEXT))
		);
		whatsNew.seen = 'c'.repeat(40);

		const { findByRole, findAllByText, findByText, queryByRole, queryByText } = render(
			ReleasesWhatsNew,
			{
				props: { save: { state: 'saved' } }
			}
		);
		whatsNew.openAll();

		expect((await findByRole('tab', { name: 'Dev' })).getAttribute('aria-selected')).toBe('true');
		expect((await findAllByText('Coming to dev')).length).toBeGreaterThan(0);
		expect(await findByText('Search')).toBeTruthy();
		expect(queryByRole('link', { name: /v1\.2\.0 release notes/ })).toBeNull();
		expect(queryByText('Pin anything')).toBeNull();

		await fireEvent.click((await findByText('v1.1.0')).closest('[aria-expanded]')!);
		expect(await findByText('Pin anything to the menu.')).toBeTruthy();
		expect(await findByRole('link', { name: /v1\.1\.0 release notes/ })).toBeTruthy();
	});

	it('shows every change on a tap, and opens on it the next time', async () => {
		whatsNew.close();
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => Response.json(NEXT))
		);
		whatsNew.seen = 'c'.repeat(40);

		const first = render(ReleasesWhatsNew, { props: { save: { state: 'saved' } } });
		whatsNew.openAll();
		await fireEvent.click(await first.findByRole('tab', { name: 'Next' }));

		expect(await first.findByText('Pin anything')).toBeTruthy();
		expect(first.queryByText('Search')).toBeNull();
		first.unmount();

		whatsNew.close();
		const again = render(ReleasesWhatsNew, { props: { save: { state: 'saved' } } });
		whatsNew.openAll();
		expect((await again.findByRole('tab', { name: 'Next' })).getAttribute('aria-selected')).toBe(
			'true'
		);
		expect(await again.findByText('Pin anything')).toBeTruthy();
	});

	it('opens on every change when a version is tapped in the bell', async () => {
		whatsNew.close();
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => Response.json(NEXT))
		);
		whatsNew.seen = 'c'.repeat(40);

		const { findByRole, findByText } = render(ReleasesWhatsNew, {
			props: { save: { state: 'saved' } }
		});
		whatsNew.openAt(RELEASED.batches[0].from);

		expect((await findByRole('tab', { name: 'Next' })).getAttribute('aria-selected')).toBe('true');
		expect(await findByText('Pin anything')).toBeTruthy();
	});

	it("gives every change's sections their time and ends each with its sources, and the release notes neither", async () => {
		whatsNew.close();
		const sourced: HistoryType = {
			...NEXT,
			batches: [
				{
					...RELEASED.batches[0],
					time: '10:00am',
					sources: [
						{
							kind: 'ticket',
							label: 'Ticket #346',
							url: 'https://github.com/layerdbiz/tridentcubed/issues/346'
						},
						{
							kind: 'pull',
							label: 'PR #347',
							url: 'https://github.com/layerdbiz/tridentcubed/pull/347'
						},
						{
							kind: 'chat',
							label: 'Claude chat #346',
							url: 'https://claude.ai/code/session_01Abc'
						}
					]
				}
			]
		};
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => Response.json(sourced))
		);
		whatsNew.seen = 'c'.repeat(40);

		const { findByRole, findByText, queryByText } = render(ReleasesWhatsNew, {
			props: { save: { state: 'saved' } }
		});
		whatsNew.openAll();
		await fireEvent.click(await findByRole('tab', { name: 'Next' }));

		// The time right after its @, smaller than the day (Justin, 2026-11-30).
		const at = await findByText('@10:00am');
		expect(at.parentElement?.textContent).toBe('2026-11-26 @10:00am');
		expect(at.className).toContain('text-[0.75em]');
		expect(await findByText('Sources')).toBeTruthy();
		const ticket = await findByRole('link', { name: 'Ticket #346' });
		expect(ticket.getAttribute('href')).toBe(
			'https://github.com/layerdbiz/tridentcubed/issues/346'
		);
		expect(ticket.getAttribute('target')).toBe('_blank');
		expect((await findByRole('link', { name: 'PR #347' })).getAttribute('href')).toBe(
			'https://github.com/layerdbiz/tridentcubed/pull/347'
		);
		// The whole line is the link (Justin, 2026-11-30).
		const chat = await findByRole('link', { name: 'Claude chat #346' });
		expect(chat.getAttribute('href')).toBe('https://claude.ai/code/session_01Abc');
		expect(chat.closest('li')?.textContent?.trim()).toBe('Claude chat #346');

		await fireEvent.click(await findByRole('tab', { name: 'Dev' }));
		await vi.waitFor(() => expect(queryByText('Sources')).toBeNull());
		expect(queryByText(/10:00am/)).toBeNull();
	});

	it('shows no tabs on dev.app, whose list is its release notes', async () => {
		whatsNew.close();
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => Response.json(RELEASED))
		);
		whatsNew.seen = 'c'.repeat(40);

		const { findByText, queryByRole } = render(ReleasesWhatsNew, {
			props: { save: { state: 'saved' } }
		});
		whatsNew.openAll();

		expect(await findByText('Pin anything')).toBeTruthy();
		expect(queryByRole('tablist')).toBeNull();
	});
});

describe("What's New opening the section the scroll reaches (Justin, 2026-11-30)", () => {
	// The browser's IntersectionObserver, played by hand: each section the base component watches, and its answer.
	const watched: {
		element: Element;
		tell: IntersectionObserverCallback;
		by: IntersectionObserver;
	}[] = [];
	class Watch {
		constructor(private tell: IntersectionObserverCallback) {}
		observe(element: Element) {
			watched.push({ element, tell: this.tell, by: this as unknown as IntersectionObserver });
		}
		unobserve() {}
		disconnect() {}
		takeRecords() {
			return [];
		}
	}

	/** The section titled `day` reaches the band, as the person scrolls it there. */
	async function reach(day: string, findByText: (text: string) => Promise<HTMLElement>) {
		const section = (await findByText(day)).closest('li')!;
		for (const each of watched.filter((one) => one.element === section))
			each.tell(
				[
					{
						isIntersecting: true,
						target: section,
						intersectionRatio: 0.01,
						time: 0,
						boundingClientRect: section.getBoundingClientRect(),
						intersectionRect: section.getBoundingClientRect(),
						rootBounds: null
					}
				],
				each.by
			);
	}

	// Past the moment after a section opens, when the band is not listened to.
	const settleGlide = () => new Promise((done) => setTimeout(done, 500));

	/** The Scroller scrolled this far down, as the browser would say. */
	function scrolledTo(top: number) {
		const area = document.querySelector<HTMLElement>('.scroller')!;
		Object.defineProperty(area, 'scrollTop', { value: top, writable: true, configurable: true });
		return area;
	}

	/** The list scrolls in the library Scroller, as in a browser, where its styles make it scroll up and down. */
	function scrolls() {
		const style = window.getComputedStyle;
		vi.stubGlobal('getComputedStyle', (element: Element) =>
			element.classList.contains('scroller')
				? new Proxy(style(element), {
						get: (shown, key) => (key === 'overflowY' ? 'auto' : Reflect.get(shown, key))
					})
				: style(element)
		);
	}

	const older = {
		day: '2026-11-25',
		from: '2026-11-25T15:00:00Z',
		to: '2026-11-25T15:00:00Z',
		release: { version: '1.0.0', url: toReleaseUrl('1.0.0') },
		changes: [
			{ kind: 'fix', text: 'A pin shows once', tickets: [], at: '2026-11-25T15:00:00Z', landed: 1 }
		]
	};

	afterEach(() => {
		localStorage.clear();
		watched.length = 0;
	});

	it('opens the section the scroll reaches as a tap does, the one above shutting once the scrolling stops', async () => {
		whatsNew.close();
		vi.stubGlobal('IntersectionObserver', Watch);
		scrolls();
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => Response.json({ ...RELEASED, batches: [...RELEASED.batches, older] }))
		);
		whatsNew.seen = 'c'.repeat(40);

		const { findByRole, findByText, queryByText } = render(ReleasesWhatsNew, {
			props: { save: { state: 'saved' } }
		});
		whatsNew.openAll();
		expect(await findByText('Pin anything')).toBeTruthy();
		expect((await findByRole('switch')).getAttribute('aria-checked')).toBe('true');
		await settleGlide();

		await reach('2026-11-25', findByText);

		expect(await findByText('A pin shows once')).toBeTruthy();
		expect(await findByRole('heading', { name: 'v1.0.0' })).toBeTruthy();
		// Still open while the list moves: shut now, it would shift the list under the finger.
		expect(queryByText('Pin anything')).toBeTruthy();

		const area = scrolledTo(400);
		await fireEvent.scroll(area);
		await new Promise((done) => setTimeout(done, 300));

		await vi.waitFor(() => expect(queryByText('Pin anything')).toBeNull());
		expect(await findByText('A pin shows once')).toBeTruthy();
	});

	it('opens the first section at the very top of the list, which the band never meets while it is shut', async () => {
		whatsNew.close();
		vi.stubGlobal('IntersectionObserver', Watch);
		scrolls();
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => Response.json({ ...RELEASED, batches: [...RELEASED.batches, older] }))
		);
		whatsNew.seen = 'c'.repeat(40);

		const { findByRole, findByText, queryByText } = render(ReleasesWhatsNew, {
			props: { save: { state: 'saved' } }
		});
		whatsNew.openAll();
		expect(await findByText('Pin anything')).toBeTruthy();
		await settleGlide();
		await reach('2026-11-25', findByText);
		await fireEvent.scroll(scrolledTo(400));
		await new Promise((done) => setTimeout(done, 300));
		await vi.waitFor(() => expect(queryByText('Pin anything')).toBeNull());
		await settleGlide();

		// Scrolled back up all the way: the first opens, the one below it shuts, and the head names it.
		await fireEvent.scroll(scrolledTo(0));

		expect(await findByText('Pin anything')).toBeTruthy();
		await vi.waitFor(() => expect(queryByText('A pin shows once')).toBeNull());
		expect(await findByRole('heading', { name: 'v1.1.0' })).toBeTruthy();
	});

	it('only names the section in the head with Auto Open off, and keeps the pick on this device', async () => {
		whatsNew.close();
		vi.stubGlobal('IntersectionObserver', Watch);
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => Response.json({ ...RELEASED, batches: [...RELEASED.batches, older] }))
		);
		whatsNew.seen = 'c'.repeat(40);

		const { findByRole, findByText, queryByText } = render(ReleasesWhatsNew, {
			props: { save: { state: 'saved' } }
		});
		whatsNew.openAll();
		const toggle = await findByRole('switch', { name: 'Auto Open' });
		// Its name beside it switches it too.
		await fireEvent.click(await findByText('Auto Open'));
		expect(toggle.getAttribute('aria-checked')).toBe('false');
		expect(localStorage.getItem('trident.whats-new.auto')).toBe('off');
		await settleGlide();

		await reach('2026-11-25', findByText);

		expect(await findByRole('heading', { name: 'v1.0.0' })).toBeTruthy();
		expect(queryByText('A pin shows once')).toBeNull();
		expect(await findByText('Pin anything')).toBeTruthy();
	});
});
