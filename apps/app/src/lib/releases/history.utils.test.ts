// What's New's history (#399), kept plain (Justin, 2026-11-27): each day under its date, only the features and fixes
// people notice, in everyday words, and the same days as a GitHub release's notes (#157).
import { describe, expect, it } from 'vite-plus/test';
import {
	isHidden,
	isMissingHighlights,
	toBatchCounts,
	toBatchTallies,
	toBatches,
	toDay,
	toBatchSources,
	toHistory,
	toHistoryChanges,
	toNewSince,
	toPlainLines,
	toCommitProblem,
	toReleaseNotes,
	toTime,
	type HistoryBatchType,
	type LandedType
} from './history.utils';
import { FIRST_SUMMARY } from './releases.utils';

// A feature landing at the given moment, its plain words in its message.
function feature(at: string, words: string, landed = 0): LandedType {
	return {
		subject: `✨ feat(app): ${words.toLowerCase()}`,
		body: `What's New: ${words}`,
		at,
		landed
	};
}

describe('the plain words of a commit', () => {
	it("are its What's New lines, one per thing people will notice", () => {
		const body = [
			'Adds the pins table and the menu list.',
			'',
			"What's New: Pin anything to the menu.",
			'What’s new: Unpin it from the same place.'
		].join('\n');

		expect(toPlainLines({ subject: '✨ feat(app): add a pinned list (#346)', body })).toEqual([
			'Pin anything to the menu.',
			'Unpin it from the same place.'
		]);
	});

	it('are the words written for it before that rule, else nothing', () => {
		const plain = { 'Add a Pinned list to the menu': 'Pin anything to the menu.' };

		expect(toPlainLines({ subject: '✨ feat(app): add a Pinned list to the menu' }, plain)).toEqual(
			['Pin anything to the menu.']
		);
		expect(toPlainLines({ subject: '🐛 fix(app): keep the dot round' }, plain)).toEqual([]);
	});

	it('are told for work people never see too, as its housekeeping (Justin, 2026-11-29)', () => {
		const plain = { 'Read phone or desktop from mq': 'Every screen tells a phone the same way.' };

		expect(
			toPlainLines({
				subject: '♻️ refactor(app): tidy the menu',
				body: "What's New: Tidied the menu's code. Nothing looks different."
			})
		).toEqual(["Tidied the menu's code. Nothing looks different."]);
		expect(
			toPlainLines({ subject: '♻️ refactor(app): read phone or desktop from mq' }, plain)
		).toEqual(['Every screen tells a phone the same way.']);
		expect(toPlainLines({ subject: 'Merge branch next', body: "What's New: Nothing." })).toEqual(
			[]
		);
	});
});

describe('the check before each commit (Justin, 2026-11-29)', () => {
	it('asks every commit to say what it did, housekeeping too', () => {
		expect(
			toCommitProblem('♻️ refactor(app): read phone or desktop from mq\n\nMoves the line.')
		).toMatch("What's New: ");
		expect(
			toCommitProblem(
				"♻️ refactor(app): read phone or desktop from mq\n\nWhat's New: Every screen tells a phone the same way.\n"
			)
		).toBeUndefined();
	});

	it('reads no comment and nothing below the cut line git adds for a verbose commit', () => {
		expect(toCommitProblem("📝 docs(repo): rules\n# What's New: in a comment\n")).toBeDefined();
		expect(
			toCommitProblem(
				"📝 docs(repo): rules\n\n# ------------------------ >8 ------------------------\nWhat's New: in the diff\n"
			)
		).toBeDefined();
	});

	it('keeps each line short and free of ticket numbers', () => {
		const long = Array.from({ length: 26 }, () => 'word').join(' ');

		expect(toCommitProblem(`✨ feat(app): a\n\nWhat's New: ${long}`)).toMatch('25 words');
		expect(toCommitProblem("✨ feat(app): a\n\nWhat's New: Pins, from #346.")).toMatch(
			'ticket numbers'
		);
	});

	it("asks nothing of git's own merges, reverts and fixups, nor of a merge onto next", () => {
		for (const subject of [
			"Merge remote-tracking branch 'origin/next' into fix/440-housekeeping-lines",
			'Revert "✨ feat(app): pins"',
			'fixup! ✨ feat(app): pins',
			'🔀 merge(app): explain the housekeeping (#440) onto next'
		])
			expect(toCommitProblem(`${subject}\n`)).toBeUndefined();
	});
});

describe("What's New's history", () => {
	it('lists only what has plain words, as features and fixes, a line met twice once', () => {
		const landed: LandedType[] = [
			{
				subject: '✨ feat(app): show the bell (#348)',
				body: "What's New: A bell.",
				at: '',
				landed: 0
			},
			{
				subject: '⚡ perf(ui): draw the avatar with CSS',
				body: "What's New: Faster faces.",
				at: '',
				landed: 1
			},
			{ subject: '🐛 fix(app): keep the dot round', at: '', landed: 2 },
			{
				subject: '✨ feat(app): show the bell again',
				body: "What's New: A bell.",
				at: '',
				landed: 3
			}
		];

		expect(
			toHistoryChanges(landed).map(({ kind, text, tickets, landed }) => ({
				kind,
				text,
				tickets,
				landed
			}))
		).toEqual([
			{ kind: 'feature', text: 'A bell.', tickets: [348], landed: 0 },
			{ kind: 'fix', text: 'Faster faces.', tickets: [], landed: 1 }
		]);
	});

	it('lists the work people never see as housekeeping, in its plain words', () => {
		const landed: LandedType[] = [
			{
				subject: '📝 docs(repo): write the component rules (#430)',
				body: "What's New: Wrote down how new pieces of the app are built.",
				at: '',
				landed: 0
			},
			{ subject: '🧪 test(app): pin the line', at: '', landed: 1 },
			feature('', 'A bell.', 2)
		];

		expect(
			toHistoryChanges(landed).map(({ kind, text, tickets }) => ({ kind, text, tickets }))
		).toEqual([
			{
				kind: 'housekeeping',
				text: 'Wrote down how new pieces of the app are built.',
				tickets: [430]
			},
			{ kind: 'feature', text: 'A bell.', tickets: [] }
		]);
	});

	it('tells housekeeping even of a ticket hidden for now: only its features and fixes wait', () => {
		const landed: LandedType[] = [
			{
				subject: '♻️ refactor(app): translate only on next (#360)',
				body: "What's New: Translate to English stays on next.app for now.",
				at: '',
				landed: 0
			}
		];

		expect(toHistoryChanges(landed, {}, [360]).map(({ text }) => text)).toEqual([
			'Translate to English stays on next.app for now.'
		]);
	});

	it('leaves out the changes of a ticket hidden for now, its work in but switched off for now', () => {
		const landed: LandedType[] = [
			{
				...feature('2026-11-26T03:00:00Z', 'Type in Spanish.', 0),
				subject: '✨ feat(app): spanish (#360)'
			},
			{
				...feature('2026-11-26T04:00:00Z', 'Import a time log.', 1),
				subject: '✨ feat(app): log (#359)'
			}
		];

		expect(toHistoryChanges(landed, {}, [360]).map(({ text }) => text)).toEqual([
			'Import a time log.'
		]);
		expect(
			toHistory('h', [], landed, { hidden: [360] }).batches[0].changes.map(({ text }) => text)
		).toEqual(['Import a time log.']);
		expect(isHidden({ tickets: [359, 360] }, [360])).toBe(true);
		expect(isHidden({ tickets: [359] }, [360])).toBe(false);
	});

	it("tells each day on the team's clock, as 2026-11-27", () => {
		// 03:00 in London is 9 PM the day before in Chicago.
		expect(toDay('2026-11-26T03:00:00Z')).toBe('2026-11-25');
		expect(toDay('2026-11-26T15:00:00Z')).toBe('2026-11-26');
	});

	it('folds the changes into days', () => {
		const changes = toHistoryChanges([
			feature('2026-11-26T03:00:00Z', 'One', 0),
			feature('2026-11-26T15:00:00Z', 'Two', 1),
			feature('2026-11-26T22:00:00Z', 'Three', 2)
		]);

		expect(
			toBatches(changes).map((batch) => [batch.day, batch.changes.map((change) => change.text)])
		).toEqual([
			['2026-11-25', ['One']],
			['2026-11-26', ['Two', 'Three']]
		]);
	});

	it("ends a day where a release ends, next's prereleases too", () => {
		const landed = [
			{ ...feature('2026-11-26T14:00:00Z', 'One', 0), release: '1.0.0' },
			{ ...feature('2026-11-26T15:00:00Z', 'Two', 1), release: '1.1.0-next.1' },
			{ ...feature('2026-11-26T15:30:00Z', 'Three', 2), release: '1.1.0-next.1' },
			{ ...feature('2026-11-26T16:00:00Z', 'Four', 3), release: '1.1.0-next.2' },
			{ ...feature('2026-11-26T17:00:00Z', 'Five', 4) }
		];

		expect(toBatches(toHistoryChanges(landed)).map((batch) => batch.changes.length)).toEqual([
			1, 2, 1, 1
		]);
	});

	it('keeps a release made on dev in one section, however many days it took; next keeps a section a day', () => {
		const landed = [
			{ ...feature('2026-11-26T15:00:00Z', 'One', 0), release: '1.1.0' },
			{ ...feature('2026-11-27T15:00:00Z', 'Two', 1), release: '1.1.0' },
			{ ...feature('2026-11-28T15:00:00Z', 'Three', 2), release: '1.2.0-next.1' },
			{ ...feature('2026-11-29T15:00:00Z', 'Four', 3), release: '1.2.0-next.1' }
		];

		expect(
			toBatches(toHistoryChanges(landed)).map((batch) => [
				batch.day,
				batch.changes.map((change) => change.text)
			])
		).toEqual([
			['2026-11-27', ['One', 'Two']],
			['2026-11-28', ['Three']],
			['2026-11-29', ['Four']]
		]);
	});

	it('dates a release made on dev the day it reached dev, not the days its work landed on next', () => {
		const landed = [
			{ ...feature('2026-11-25T15:00:00Z', 'One', 0), release: '1.0.0' },
			{ ...feature('2026-11-26T15:00:00Z', 'Two', 1), release: '1.1.0' },
			{ ...feature('2026-11-27T15:00:00Z', 'Three', 2), release: '1.1.0' }
		];
		const releases = [
			{ version: '1.0.0', url: 'https://example.com/v1.0.0', date: '2026-11-26T03:00:00Z' },
			{ version: '1.1.0', url: 'https://example.com/v1.1.0', date: '2026-11-30T15:00:00Z' }
		];
		const history = toHistory('abc', ['a', 'b', 'c'], landed, {
			releases,
			highlights: { '1.0.0': { features: [{ title: 'Sign in.', points: [] }], fixes: [] } }
		});

		expect(
			history.batches.map((batch) => [
				batch.day,
				batch.release?.version,
				batch.changes.map((change) => change.text)
			])
		).toEqual([
			['2026-11-30', '1.1.0', ['Three', 'Two']],
			['2026-11-25', '1.0.0', ['Sign in.']]
		]);
		expect(toReleaseNotes({ batches: history.batches.slice(0, 1), others: [] })).toBe(
			'## 2026-11-30\n\n### ✨ Features\n\n- Three\n- Two\n'
		);
	});

	it('names each section by its release, newest first, and gives the build its version', () => {
		const landed = [
			{ ...feature('2026-11-25T15:00:00Z', 'One', 0), release: '1.0.0-next.1' },
			{ ...feature('2026-11-26T15:00:00Z', 'Two', 1), release: '1.0.0-next.1' },
			{ ...feature('2026-11-26T16:00:00Z', 'Three', 2), release: '1.0.0-next.2' }
		];
		const releases = ['1.0.0-next.1', '1.0.0-next.2'].map((version) => ({
			version,
			url: `https://example.com/v${version}`
		}));
		const history = toHistory('abc', ['a', 'b', 'c'], landed, {
			releases,
			version: 'v1.0.0-next.2'
		});

		expect(history.version).toBe('v1.0.0-next.2');
		expect(history.batches.map((batch) => [batch.day, batch.release?.version])).toEqual([
			['2026-11-26', '1.0.0-next.2'],
			['2026-11-26', '1.0.0-next.1'],
			['2026-11-25', '1.0.0-next.1']
		]);
		expect(history.batches[1].changes.map((change) => change.text)).toEqual(['Two']);
	});

	it('tells a release that has highlights in them: titled features and fixes, in place of its lines', () => {
		const landed = [
			{ ...feature('2026-11-25T15:00:00Z', 'One', 0), release: '1.0.0' },
			{ ...feature('2026-11-26T15:00:00Z', 'Two', 1), release: '1.1.0' },
			{
				subject: '🐛 fix(app): three',
				body: "What's New: Three.",
				at: '2026-11-26T16:00:00Z',
				landed: 2,
				release: '1.1.0'
			},
			{ ...feature('2026-11-28T15:00:00Z', 'Four', 3), release: '1.2.0' }
		];
		const releases = ['1.0.0', '1.1.0', '1.2.0'].map((version) => ({
			version,
			url: `https://example.com/v${version}`
		}));
		const history = toHistory('abc', ['a', 'b', 'c', 'd'], landed, {
			releases,
			highlights: {
				'1.1.0': {
					features: [
						{ title: 'Sign in', points: ['With Google.', 'With a code.'] },
						{ title: 'Search', points: ['From the menu.'] }
					],
					fixes: [{ title: 'Pins', points: ['A pin shows once.'] }]
				}
			}
		});

		expect(
			history.batches.map((batch) => [
				batch.day,
				batch.release?.version,
				batch.changes.map((change) => [change.kind, change.text, change.points ?? []])
			])
		).toEqual([
			['2026-11-28', '1.2.0', [['feature', 'Four', []]]],
			[
				'2026-11-26',
				'1.1.0',
				[
					['feature', 'Sign in', ['With Google.', 'With a code.']],
					['feature', 'Search', ['From the menu.']],
					['fix', 'Pins', ['A pin shows once.']]
				]
			],
			['2026-11-25', '1.0.0', [['feature', 'One', []]]]
		]);
		// Everything the release brought counts as landing with its last change.
		expect(history.batches[1].changes.map((change) => change.landed)).toEqual([2, 2, 2]);
		expect(toBatchCounts(history.batches[1])).toEqual(['2 features', '1 fix']);
	});

	it("lists next's prereleases as they are, the highlights of the release they lead to aside", () => {
		const landed = [{ ...feature('2026-11-26T15:00:00Z', 'One', 0), release: '1.0.0-next.1' }];

		expect(
			toHistory('abc', ['a'], landed, {
				highlights: { '1.0.0': { features: [{ title: 'Sign in', points: [] }], fixes: [] } }
			}).batches[0].changes.map((change) => change.text)
		).toEqual(['One']);
	});

	it('gives next.app its release notes: the release to come, then each release on dev, as dev.app tells them', () => {
		const landed = [
			{ ...feature('2026-11-26T15:00:00Z', 'One', 0), release: '1.2.0-next.1' },
			{ ...feature('2026-11-27T15:00:00Z', 'Two', 1), release: '1.2.0-next.2' }
		];
		const history = toHistory('abc', ['a', 'b'], landed, {
			releases: [
				...['1.2.0-next.1', '1.2.0-next.2'].map((version) => ({
					version,
					url: `https://example.com/v${version}`
				})),
				{ version: '1.0.0', url: 'https://example.com/v1.0.0', date: '2026-11-20T15:00:00Z' },
				{ version: '1.1.0', url: 'https://example.com/v1.1.0', date: '2026-11-24T15:00:00Z' }
			],
			highlights: {
				'1.0.0': { features: [{ title: 'Sign in', points: ['With Google.'] }], fixes: [] },
				'1.1.0': { features: [], fixes: [{ title: 'Pins', points: ['A pin shows once.'] }] },
				'1.2.0': { features: [{ title: 'Search', points: ['From the menu.'] }], fixes: [] }
			},
			upcoming: '1.2.0'
		});

		expect(
			history.notes?.map((batch) => [
				batch.isUpcoming ?? false,
				batch.day,
				batch.release?.version,
				batch.changes.map((change) => change.text)
			])
		).toEqual([
			[true, '2026-11-27', '1.2.0', ['Search']],
			[false, '2026-11-24', '1.1.0', ['Pins']],
			[false, '2026-11-20', '1.0.0', ['Sign in']]
		]);
		// Every change is the list as it is, with nothing to come in it; none of the notes counts as new.
		expect(history.batches.map((batch) => batch.release?.version)).toEqual([
			'1.2.0-next.2',
			'1.2.0-next.1'
		]);
		expect(history.notes?.flatMap((batch) => batch.changes.map((change) => change.landed))).toEqual(
			[-1, -1, -1]
		);
		expect(toNewSince(history, 'a')).toHaveLength(1);
	});

	it('gives next.app its releases on dev while the release to come is not written', () => {
		const landed = [{ ...feature('2026-11-26T15:00:00Z', 'One', 0), release: '1.2.0-next.1' }];
		const history = toHistory('abc', ['a'], landed, {
			releases: [
				{ version: '1.1.0', url: 'https://example.com/v1.1.0', date: '2026-11-24T15:00:00Z' }
			],
			highlights: { '1.1.0': { features: [{ title: 'Pins', points: [] }], fixes: [] } },
			upcoming: '1.2.0'
		});

		expect(
			history.notes?.map((batch) => [batch.isUpcoming ?? false, batch.release?.version])
		).toEqual([[false, '1.1.0']]);
	});

	it('gives no release notes where nothing is written, and none on dev, whose list is its notes', () => {
		const landed = [{ ...feature('2026-11-26T15:00:00Z', 'One', 0), release: '1.2.0-next.1' }];

		expect(toHistory('abc', ['a'], landed, { upcoming: '1.2.0' }).notes).toBeUndefined();
		expect(
			toHistory('abc', ['a'], [{ ...landed[0], release: '1.1.0' }], {
				highlights: { '1.1.0': { features: [{ title: 'Pins', points: [] }], fixes: [] } }
			}).notes
		).toBeUndefined();
	});

	it("gives each of next's versions a section, its housekeeping told in plain words", () => {
		const tidy = (at: string, landed: number, release: string): LandedType => ({
			subject: '♻️ refactor(app): read phone or desktop from mq',
			body: "What's New: Every screen tells a phone from a desktop the same way.",
			at,
			landed,
			release
		});
		const landed = [
			{ ...feature('2026-11-28T15:00:00Z', 'Group', 0), release: '1.2.0-next.29' },
			tidy('2026-11-29T02:56:00Z', 1, '1.2.0-next.30'),
			{ ...tidy('2026-11-29T04:23:00Z', 2, '1.2.0-next.31'), body: "What's New: More screens." }
		];
		const history = toHistory('abc', ['a', 'b', 'c'], landed, {
			releases: ['1.2.0-next.29', '1.2.0-next.30', '1.2.0-next.31'].map((version) => ({
				version,
				url: `https://example.com/v${version}`
			})),
			version: 'v1.2.0-next.31'
		});

		expect(
			history.batches.map((batch) => [
				batch.day,
				batch.release?.version,
				batch.changes.map((change) => [change.kind, change.text])
			])
		).toEqual([
			['2026-11-28', '1.2.0-next.31', [['housekeeping', 'More screens.']]],
			[
				'2026-11-28',
				'1.2.0-next.30',
				[['housekeeping', 'Every screen tells a phone from a desktop the same way.']]
			],
			['2026-11-28', '1.2.0-next.29', [['feature', 'Group']]]
		]);
		expect(toNewSince(history, 'a').map((change) => change.text)).toEqual([
			'More screens.',
			'Every screen tells a phone from a desktop the same way.'
		]);
	});

	it('lists the titles of a next version whose commits carry no words, so it is never empty', () => {
		const landed: LandedType[] = [
			{ ...feature('2026-11-28T15:00:00Z', 'Group', 0), release: '1.2.0-next.29' },
			{
				subject: '♻️ refactor(app): read phone or desktop from mq (#431)',
				at: '2026-11-29T02:56:00Z',
				landed: 1,
				release: '1.2.0-next.30'
			},
			{
				subject: '✨ feat(app): a bell with no words',
				at: '2026-11-29T02:56:00Z',
				landed: 1,
				release: '1.2.0-next.30'
			}
		];
		const [newest] = toHistory('abc', ['a', 'b'], landed, {
			releases: [{ version: '1.2.0-next.30', url: '' }]
		}).batches;

		expect(newest.release?.version).toBe('1.2.0-next.30');
		expect(newest.changes.map(({ kind, text, tickets }) => ({ kind, text, tickets }))).toEqual([
			{ kind: 'housekeeping', text: 'A bell with no words', tickets: [] },
			{ kind: 'housekeeping', text: 'Read phone or desktop from mq', tickets: [431] }
		]);
	});

	it('gives no section to work with nothing to see that no version holds yet', () => {
		const landed = [
			{ ...feature('2026-11-28T15:00:00Z', 'Group', 0), release: '1.2.0-next.29' },
			{ subject: '♻️ refactor(app): tidy', at: '2026-11-29T02:56:00Z', landed: 1 }
		];

		expect(toHistory('abc', ['a', 'b'], landed).batches).toHaveLength(1);
	});

	it('knows a release made without its highlights, and never asks them of a prerelease', () => {
		const highlights = { '1.1.0': { features: [], fixes: [] } };

		expect(isMissingHighlights('1.2.0', highlights)).toBe(true);
		expect(isMissingHighlights('1.1.0', highlights)).toBe(false);
		expect(isMissingHighlights('1.2.0-next.4', highlights)).toBe(false);
	});

	it('has no version, and days with no release, while nothing is released', () => {
		const history = toHistory('abc', ['a'], [feature('2026-11-26T15:00:00Z', 'One')]);

		expect(history.version).toBeUndefined();
		expect(history.batches[0].release).toBeUndefined();
	});

	it('tells which changes landed after the commit last seen, and none for a commit it does not hold', () => {
		const history = toHistory(
			'cccccccccccccc',
			['aaaaaaaaaaaa', 'bbbbbbbbbbbb', 'cccccccccccc'],
			[0, 1, 2].map((index) => feature('2026-11-26T15:00:00Z', `Thing ${index}`, index))
		);

		expect(toNewSince(history, 'aaaaaaaaaaaaaaaa').map((change) => change.landed)).toEqual([2, 1]);
		expect(toNewSince(history, 'cccccccccccccccc')).toEqual([]);
		expect(toNewSince(history, 'dddddddddddd')).toEqual([]);
	});

	it('counts the features and fixes a day holds, only the kinds it has', () => {
		const change = { tickets: [], at: '', landed: 0 };
		expect(
			toBatchCounts({
				changes: [
					{ ...change, kind: 'feature', text: 'A' },
					{ ...change, kind: 'feature', text: 'B' },
					{ ...change, kind: 'fix', text: 'C' }
				]
			})
		).toEqual(['2 features', '1 fix']);
		expect(toBatchCounts({ changes: [{ ...change, kind: 'fix', text: 'C' }] })).toEqual(['1 fix']);
		expect(toBatchTallies({ changes: [{ ...change, kind: 'fix', text: 'C' }] })).toEqual([
			{ kind: 'fix', text: '1 fix' }
		]);
		expect(
			toBatchCounts({
				changes: [
					{ ...change, kind: 'housekeeping', text: 'D' },
					{ ...change, kind: 'feature', text: 'A' },
					{ ...change, kind: 'housekeeping', text: 'E' }
				]
			})
		).toEqual(['1 feature', '2 housekeeping tasks']);
		expect(toBatchTallies({ changes: [{ ...change, kind: 'housekeeping', text: 'D' }] })).toEqual([
			{ kind: 'housekeeping', text: '1 housekeeping task' }
		]);
	});
});

describe("next.app's sources and times (Justin, 2026-11-30)", () => {
	const SESSION = 'https://claude.ai/code/session_01AbcDEF';
	const OTHER = 'https://claude.ai/code/session_02XyzUVW';

	it('ends a section with its tickets, its pull requests and the chats it was made in, each a link', () => {
		const own: LandedType[] = [
			{
				subject: '✨ feat(app): pin anything to the menu (#346)',
				body: `What's New: Pin anything to the menu.\n\nClaude-Session: ${SESSION}`,
				at: '2026-11-29T04:30:00Z',
				landed: 3,
				pull: 350
			},
			{
				subject: '🐛 fix(app): keep the pins in order (#346, #347)',
				body: `Closes #348\nRefs #349\nWhat's New: The pins keep their order.\n\nClaude-Session: ${OTHER}`,
				at: '2026-11-29T04:30:00Z',
				landed: 3,
				pull: 350
			},
			{
				subject: '♻️ refactor(app): name the menu pieces (#351)',
				body: `What's New: The menu's pieces have clearer names.\n\nClaude-Session: ${SESSION}`,
				at: '2026-11-29T05:00:00Z',
				landed: 4
			}
		];

		expect(toBatchSources(own)).toEqual([
			{
				kind: 'ticket',
				label: 'Ticket #346',
				text: 'Pin anything to the menu',
				url: 'https://github.com/layerdbiz/tridentcubed/issues/346'
			},
			{
				kind: 'ticket',
				label: 'Ticket #347',
				text: 'Keep the pins in order',
				url: 'https://github.com/layerdbiz/tridentcubed/issues/347'
			},
			{
				kind: 'ticket',
				label: 'Ticket #348',
				text: 'Keep the pins in order',
				url: 'https://github.com/layerdbiz/tridentcubed/issues/348'
			},
			{
				kind: 'ticket',
				label: 'Ticket #349',
				text: 'Keep the pins in order',
				url: 'https://github.com/layerdbiz/tridentcubed/issues/349'
			},
			{
				kind: 'ticket',
				label: 'Ticket #351',
				text: 'Name the menu pieces',
				url: 'https://github.com/layerdbiz/tridentcubed/issues/351'
			},
			{
				kind: 'pull',
				label: 'Pull request #350',
				text: '',
				url: 'https://github.com/layerdbiz/tridentcubed/pull/350'
			},
			{ kind: 'chat', label: 'Chat', text: 'for #346, #351', url: SESSION },
			{ kind: 'chat', label: 'Chat', text: 'for #346, #347, #348, #349', url: OTHER }
		]);
	});

	it("tells a pull request named in a title from a ticket, as a squash merge's title names it", () => {
		const own: LandedType[] = [
			{
				subject: '✨ feat(app): install the app (#207)',
				body: "What's New: Install the app.",
				at: '2026-11-17T04:30:00Z',
				landed: 0
			}
		];

		expect(toBatchSources(own, { pulls: [207] }).map((source) => source.label)).toEqual([
			'Pull request #207'
		]);
	});

	it("leaves out a hidden ticket's work, and any link that is not a chat's", () => {
		const own: LandedType[] = [
			{
				subject: '✨ feat(app): map of the team (#290)',
				body: `What's New: See the team on a map.\n\nClaude-Session: ${SESSION}`,
				at: '2026-11-29T04:30:00Z',
				landed: 0,
				pull: 291
			},
			{
				subject: '📝 docs(app): say how the map works (#292)',
				body: "Refs #290\nWhat's New: The map's rules are written down.\n\nClaude-Session: https://example.com/x",
				at: '2026-11-29T04:30:00Z',
				landed: 0
			}
		];

		expect(toBatchSources(own, { hidden: [290] }).map((source) => source.label)).toEqual([
			'Ticket #292'
		]);
	});

	it('gives the time a moment falls at, on the clock given', () => {
		expect(toTime('2026-11-30T04:30:00Z')).toBe('10:30 pm');
		expect(toTime('2026-11-30T07:00:00Z')).toBe('1:00 am');
		expect(toTime('2026-11-30T05:11:00Z', 'UTC')).toBe('5:11 am');
	});

	it("gives next.app's sections their time and sources, and the release notes and dev.app neither", () => {
		const landed: LandedType[] = [
			{
				subject: '✨ feat(app): pin anything to the menu (#346)',
				body: `What's New: Pin anything to the menu.\n\nClaude-Session: ${SESSION}`,
				at: '2026-11-29T04:30:00Z',
				landed: 0,
				release: '1.2.0-next.1',
				pull: 350
			}
		];
		const releases = [{ version: '1.2.0-next.1', url: '', date: '2026-11-29T04:31:00Z' }];

		const next = toHistory('a', ['a'], landed, { releases, isDeveloperView: true });
		const dev = toHistory('a', ['a'], landed, { releases });

		expect(next.batches.map((batch) => [batch.day, batch.time])).toEqual([
			['2026-11-28', '10:31 pm']
		]);
		expect(next.batches[0].sources?.map((source) => source.label)).toEqual([
			'Ticket #346',
			'Pull request #350',
			'Chat'
		]);
		expect(dev.batches[0].time).toBeUndefined();
		expect(dev.batches[0].sources).toBeUndefined();
	});
});

describe('the release notes on GitHub', () => {
	const DAY: HistoryBatchType = {
		day: '2026-11-26',
		from: '2026-11-26T15:00:00Z',
		to: '2026-11-26T20:00:00Z',
		changes: [
			{ kind: 'feature', text: 'Pin anything to the menu.', tickets: [346], at: '', landed: 3 },
			{ kind: 'fix', text: 'A pin shows once.', tickets: [346, 345], at: '', landed: 1 }
		]
	};

	it('read like What’s New: each day under its date, then its features and fixes', () => {
		expect(toReleaseNotes({ batches: [DAY], others: [] })).toBe(
			[
				'## 2026-11-26',
				'',
				'### ✨ Features',
				'',
				'- Pin anything to the menu. (#346)',
				'',
				'### 🐛 Fixes',
				'',
				'- A pin shows once. (#346, #345)',
				''
			].join('\n')
		);
	});

	it('put the words above first, and fold the rest away under Other changes', () => {
		const notes = toReleaseNotes({
			summary: FIRST_SUMMARY,
			batches: [{ ...DAY, changes: [DAY.changes[1]] }],
			others: [{ kind: 'fix', text: 'Call the right number', area: 'site', tickets: [177] }]
		});

		expect(notes.split('\n\n')).toEqual([
			FIRST_SUMMARY,
			'## 2026-11-26',
			'### 🐛 Fixes',
			'- A pin shows once. (#346, #345)',
			'<details><summary>Other changes</summary>',
			'- site: Call the right number (#177)',
			'</details>\n'
		]);
	});

	it('give a titled feature its title in bold and its highlights under it', () => {
		const notes = toReleaseNotes({
			batches: [
				{
					...DAY,
					changes: [
						{
							kind: 'feature',
							text: 'Pins',
							points: ['Pin anything to the menu.', 'Unpin it there too.'],
							tickets: [],
							at: '',
							landed: 3
						}
					]
				}
			],
			others: []
		});

		expect(notes).toBe(
			[
				'## 2026-11-26',
				'',
				'### ✨ Features',
				'',
				'- **Pins**',
				'  - Pin anything to the menu.',
				'  - Unpin it there too.',
				''
			].join('\n')
		);
	});

	it('list the housekeeping last, under its own heading', () => {
		const notes = toReleaseNotes({
			batches: [
				{
					...DAY,
					changes: [
						{
							kind: 'housekeeping',
							text: 'Wrote down how new pieces are built.',
							tickets: [430],
							at: '',
							landed: 4
						},
						DAY.changes[1]
					]
				}
			],
			others: []
		});

		expect(notes.split('\n\n')).toEqual([
			'## 2026-11-26',
			'### 🐛 Fixes',
			'- A pin shows once. (#346, #345)',
			'### 🧹 Housekeeping',
			'- Wrote down how new pieces are built. (#430)\n'
		]);
	});

	it('still say something when a release holds nothing to list', () => {
		expect(toReleaseNotes({ batches: [], others: [] })).toBe(
			'Nothing new since the version before.\n'
		);
	});
});
