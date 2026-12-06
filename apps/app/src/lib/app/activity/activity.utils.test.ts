// The Activity's Grouped view (#306, Justin 2026-11-26): one person's back-to-back entries fold into one group, so the
// page is not one huge list; since #551 (2026-11-30) groups end at another project or at ACTIVITY_GROUP_MOST entries.
import { describe, expect, it } from 'vite-plus/test';
import type { ActivityEventType } from './activity.types';
import {
	isInTime,
	toAgo,
	toBucket,
	toPeopleGroups,
	toProjectGroups,
	toActivityGroups,
	toActivityTally,
	toRun,
	toRunSummary
} from './activity.utils';
import { ACTIVITY_GROUP_MOST } from './activity.constants';

// A local time on 25 November 2026, so a test reads the same in every time zone.
function at(hour: number, minute = 0) {
	return new Date(2026, 10, 25, hour, minute).toISOString();
}

let count = 0;
function change(
	who: string,
	time: string,
	extra: Partial<ActivityEventType> = {}
): ActivityEventType {
	count += 1;
	return {
		id: `c${count}`,
		at: time,
		kind: 'change',
		who,
		userId: `u-${who}`,
		thing: 'project',
		table: 'project',
		rowId: `r${count}`,
		columns: ['Title'],
		...extra
	} as ActivityEventType;
}

function idsOf(groups: ActivityEventType[][]) {
	return groups.map((group) => group.map((event) => event.id));
}

function groupsOf(events: ActivityEventType[], options?: { hasOlder?: boolean }) {
	return toActivityGroups(events, (event) => event, options);
}

// A group of the Group view (#403 round 5, #551): one person's back-to-back work in one project, at most
// ACTIVITY_GROUP_MOST lines, and the oldest held back while older lines may still join it.
describe('toActivityGroups', () => {
	it('folds one person’s back-to-back entries into one group, newest first', () => {
		const events = [
			change('Duncan', at(15, 40)),
			change('Duncan', at(15, 30)),
			change('Duncan', at(15, 10))
		];

		const groups = groupsOf(events);

		expect(idsOf(groups)).toEqual([events.map((event) => event.id)]);
		expect(toRun(groups[0])).toMatchObject({ who: 'Duncan', from: at(15, 10), to: at(15, 40) });
	});

	// Justin, 2026-11-28: "The minute that someone else enters the picture... it will group his things together, and
	// then if I come in after that, we'll group the next things that I do together."
	it('starts a new group each time someone else comes in between', () => {
		const events = [
			change('Duncan', at(15, 40)),
			change('Oziel', at(15, 35)),
			change('Oziel', at(15, 32)),
			change('Duncan', at(15, 30)),
			change('Duncan', at(15, 10))
		];
		const [d1, o1, o2, d2, d3] = events.map((event) => event.id);

		expect(idsOf(groupsOf(events))).toEqual([[d1], [o1, o2], [d2, d3]]);
	});

	// Justin, 2026-11-28: "Even if it spreads across multiple days."
	it('keeps one person’s back-to-back entries in one group however far apart, across days too', () => {
		const nextDay = new Date(2026, 10, 26, 9, 5).toISOString();
		const events = [
			change('Duncan', nextDay),
			change('Duncan', at(23, 55)),
			change('Duncan', at(8, 0))
		];

		expect(idsOf(groupsOf(events))).toEqual([events.map((event) => event.id)]);
	});

	// Justin, 2026-11-30: "a better way of grouping the changes that we made... inside of whatever thing that we were
	// doing". Opening a project, downloading its PDF or signing in starts no group of its own.
	it('starts a new group when the person changes things in another project, but not for an open or a sign-in', () => {
		const who = { who: 'Duncan', userId: 'u-Duncan' };
		const events: ActivityEventType[] = [
			change('Duncan', at(15, 50), { projectId: 'p2' }),
			{ id: 'o2', at: at(15, 45), kind: 'open', projectId: 'p2', ...who },
			change('Duncan', at(15, 40), { projectId: 'p1' }),
			{ id: 'd1', at: at(15, 35), kind: 'download', projectId: 'p3', ...who },
			change('Duncan', at(15, 30), { projectId: 'p1' }),
			{ id: 'o1', at: at(15, 25), kind: 'open', projectId: 'p1', ...who },
			{ id: 's1', at: at(15, 20), kind: 'signIn', ...who }
		];
		const [c2, o2, c1, d1, c0, o1, s1] = events.map((event) => event.id);

		expect(idsOf(groupsOf(events))).toEqual([
			[c2, o2],
			[c1, d1, c0, o1, s1]
		]);
	});

	it('keeps opens of several projects with no changes in one group', () => {
		const who = { who: 'Duncan', userId: 'u-Duncan' };
		const events: ActivityEventType[] = [
			{ id: 'o3', at: at(15, 50), kind: 'open', projectId: 'p3', ...who },
			{ id: 'o2', at: at(15, 45), kind: 'open', projectId: 'p2', ...who },
			{ id: 'o1', at: at(15, 40), kind: 'open', projectId: 'p1', ...who }
		];

		expect(idsOf(groupsOf(events))).toEqual([['o3', 'o2', 'o1']]);
	});

	// Justin, 2026-11-30: "maybe cap it out at 50 things at a time".
	it(`holds at most ${ACTIVITY_GROUP_MOST} entries in a group, and starts the next group with the rest`, () => {
		const events = Array.from({ length: ACTIVITY_GROUP_MOST * 2 + 3 }, (_, index) =>
			change('Oziel', new Date(2026, 10, 25, 18, 0, -index).toISOString())
		);

		expect(groupsOf(events).map((group) => group.length)).toEqual([
			ACTIVITY_GROUP_MOST,
			ACTIVITY_GROUP_MOST,
			3
		]);
	});

	// Justin, 2026-11-30: "whenever you click show older, what you're expecting it to do is to create more groups".
	it('holds back the oldest group while older entries may still join it, unless it is full', () => {
		const events = [
			change('Duncan', at(15, 40)),
			change('Oziel', at(15, 35)),
			change('Oziel', at(15, 30))
		];
		const full = Array.from({ length: ACTIVITY_GROUP_MOST }, (_, index) =>
			change('Oziel', new Date(2026, 10, 25, 15, 0, -index).toISOString())
		);

		expect(idsOf(groupsOf(events, { hasOlder: true }))).toEqual([[events[0].id]]);
		expect(groupsOf(events, { hasOlder: false })).toHaveLength(2);
		expect(groupsOf([events[0], ...full], { hasOlder: true })).toHaveLength(2);
	});

	it('puts back-to-back items that are no one’s entry, the bell’s new versions, in a group of their own', () => {
		const items = ['v3', 'v2', change('Duncan', at(15, 40)), 'v1'];

		expect(
			toActivityGroups(items, (item) => (typeof item === 'string' ? undefined : item))
		).toEqual([['v3', 'v2'], [items[2]], ['v1']]);
	});
});

describe('toRunSummary', () => {
	it('counts what a run did by kind, and names the projects it touched once each, newest first', () => {
		const susanna = { projectId: 'p1', project: 'MSC Susanna' };
		const run = toRun([
			change('Duncan', at(15, 50), { ...susanna, table: 'photo', thing: 'photo', kind: 'add' }),
			change('Duncan', at(15, 45), { kind: 'trash', table: 'customer', thing: 'customer' }),
			change('Duncan', at(15, 40), { rowId: 'p2', projectId: 'p2', name: 'Harbor Lines job' }),
			change('Duncan', at(15, 35), { ...susanna, table: 'panel', thing: 'panel' }),
			{ id: 's1', at: at(15, 30), kind: 'signIn', who: 'Duncan', userId: 'u-Duncan' }
		]);

		expect(toRunSummary(run)).toEqual({
			signIns: 1,
			signOuts: 0,
			codes: 0,
			opened: 0,
			downloads: 0,
			added: 1,
			changed: 2,
			trashed: 1,
			projects: [
				{ id: 'p1', title: 'MSC Susanna' },
				{ id: 'p2', title: 'Harbor Lines job' }
			]
		});
	});

	it('counts each project opened once, every PDF downloaded, sign-outs and unused codes, and names those projects too', () => {
		const who = { who: 'Duncan', userId: 'u-Duncan' };
		const run = toRun([
			{ id: 'o1', at: at(16, 30), kind: 'signOut', ...who },
			{
				id: 'd1',
				at: at(16, 25),
				kind: 'download',
				projectId: 'p1',
				project: 'MSC Susanna',
				...who
			},
			{
				id: 'd2',
				at: at(16, 20),
				kind: 'download',
				projectId: 'p1',
				project: 'MSC Susanna',
				...who
			},
			{
				id: 'v1',
				at: at(16, 15),
				kind: 'open',
				projectId: 'p2',
				project: 'Harbor Lines job',
				...who
			},
			{ id: 'v2', at: at(16, 10), kind: 'open', projectId: 'p1', project: 'MSC Susanna', ...who },
			{ id: 'v3', at: at(16, 5), kind: 'open', projectId: 'p1', project: 'MSC Susanna', ...who },
			{ id: 'v4', at: at(16, 2), kind: 'open', projectId: 'p3', ...who },
			{ id: 'k1', at: at(16, 0), kind: 'code', email: 'duncan@example.com', ...who }
		]);

		expect(toRunSummary(run)).toEqual({
			signIns: 0,
			signOuts: 1,
			codes: 1,
			opened: 3,
			downloads: 2,
			added: 0,
			changed: 0,
			trashed: 0,
			projects: [
				{ id: 'p1', title: 'MSC Susanna' },
				{ id: 'p2', title: 'Harbor Lines job' }
			]
		});
	});
});

// The Activity Log and the bell (#403, Justin 2026-11-27): rows under Today, Yesterday, Last 7 days and Earlier, how
// long ago in the Online list's colours, and the Projects and Users views with each group's counts.
describe('toBucket', () => {
	const now = new Date(2026, 10, 25, 18).getTime();

	it('puts each time under Today, Yesterday, Last 7 days or Earlier', () => {
		expect(toBucket(at(9), now)).toBe('Today');
		expect(toBucket(new Date(2026, 10, 24, 23).toISOString(), now)).toBe('Yesterday');
		expect(toBucket(new Date(2026, 10, 19, 8).toISOString(), now)).toBe('Last 7 days');
		expect(toBucket(new Date(2026, 10, 18, 8).toISOString(), now)).toBe('Earlier');
	});
});

describe('toAgo', () => {
	const now = new Date(2026, 10, 25, 18).getTime();

	it('says how long ago in words, fresh within 5 minutes, recent within the hour, old after', () => {
		expect(toAgo(at(17, 58), now)).toEqual({ words: '2 min ago', tone: 'fresh' });
		expect(toAgo(at(17, 50), now)).toEqual({ words: '10 min ago', tone: 'recent' });
		expect(toAgo(at(15), now)).toEqual({ words: '3 hours ago', tone: 'old' });
		expect(toAgo(at(17), now)).toEqual({ words: '1 hour ago', tone: 'old' });
		expect(toAgo(new Date(2026, 10, 21, 18).toISOString(), now)).toEqual({
			words: '4 days ago',
			tone: 'old'
		});
	});

	it('never says less than a minute', () => {
		expect(toAgo(at(18), now).words).toBe('1 min ago');
	});
});

describe('isInTime', () => {
	const now = new Date(2026, 10, 25, 18).getTime();

	it('keeps what falls in the time picked: any time, today, the last 7 days or the last 30 days', () => {
		const lastWeek = new Date(2026, 10, 20, 8).toISOString();
		expect(isInTime(at(9), 'today', now)).toBe(true);
		expect(isInTime(lastWeek, 'today', now)).toBe(false);
		expect(isInTime(lastWeek, 'week', now)).toBe(true);
		expect(isInTime(new Date(2026, 9, 1).toISOString(), 'month', now)).toBe(false);
		expect(isInTime(new Date(2026, 9, 1).toISOString(), 'any', now)).toBe(true);
	});
});

describe('toActivityTally', () => {
	it('counts what a group did by kind, added first, then changed, deleted, opened and downloaded', () => {
		const events = [
			change('Duncan', at(15, 40)),
			change('Duncan', at(15, 30), { kind: 'add' }),
			change('Duncan', at(15, 20)),
			{
				id: 'o1',
				at: at(15, 10),
				kind: 'open',
				who: 'Duncan',
				userId: 'u-Duncan',
				projectId: 'p1'
			} as ActivityEventType
		];

		expect(toActivityTally(events)).toEqual([
			{ kind: 'add', count: 1 },
			{ kind: 'change', count: 2 },
			{ kind: 'open', count: 1 }
		]);
	});
});

describe('toProjectGroups', () => {
	it('gathers each project’s entries, the project touched last first, with who worked in it', () => {
		const panel = { table: 'panel', thing: 'panel' } as const;
		const events = [
			change('Duncan', at(15, 40), { ...panel, projectId: 'p1', project: 'Reactor' }),
			change('Oziel', at(15, 30), { ...panel, projectId: 'p2', project: 'Turbine' }),
			change('Ana', at(15, 20), { ...panel, projectId: 'p1', project: 'Reactor' }),
			change('Duncan', at(15, 10), { ...panel, projectId: 'p1', project: 'Reactor' })
		];

		const groups = toProjectGroups(events);

		expect(groups.map((group) => [group.id, group.title, group.events.length])).toEqual([
			['p1', 'Reactor', 3],
			['p2', 'Turbine', 1]
		]);
		expect(groups[0].people).toEqual(['Duncan', 'Ana']);
	});

	it('names a project by its own title on a change to the project itself, and keeps the rest together apart', () => {
		const events = [
			change('Duncan', at(15, 40), {
				table: 'project',
				thing: 'project',
				projectId: 'p1',
				name: 'Reactor'
			}),
			{ id: 's1', at: at(15, 30), kind: 'signIn', who: 'Ana', userId: 'u-Ana' } as ActivityEventType
		];

		const groups = toProjectGroups(events);

		expect(groups.map((group) => [group.id, group.title])).toEqual([
			['p1', 'Reactor'],
			['', '']
		]);
	});
});

describe('toPeopleGroups', () => {
	it('gathers each person’s entries, whoever did something last first', () => {
		const events = [
			change('Duncan', at(15, 40)),
			change('Oziel', at(15, 30)),
			change('Duncan', at(15, 20))
		];

		expect(toPeopleGroups(events).map((group) => [group.who, group.events.length])).toEqual([
			['Duncan', 2],
			['Oziel', 1]
		]);
	});
});
