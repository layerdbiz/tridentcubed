// The release rule (#157) with plain commit subjects, the way `git log` gives them: which commits a release lists,
// as new features or fixes, which version it gets and what the app calls its version.
import { describe, expect, it } from 'vite-plus/test';
import {
	FIRST_SUMMARY,
	isPrerelease,
	planRelease,
	toChange,
	toNextPrerelease,
	toPrereleaseBase,
	toPrereleaseVersion,
	toReleaseGlow,
	toReleaseUrl,
	toTag,
	toTagVersion
} from './releases.utils';

describe('the release rule', () => {
	it('lists a feature and a fix in plain words, with the ticket taken off the end', () => {
		const release = planRelease('1.0.0', [
			{ subject: '✨ feat(app): count an attached PDF as the Items panel’s item list (#290)' },
			{ subject: '🐛 fix(app): photo sliders show every photo and always light a dot (#253)' }
		]);

		expect(release?.changes).toEqual([
			{
				kind: 'feature',
				text: 'Count an attached PDF as the Items panel’s item list',
				area: 'app',
				tickets: [290]
			},
			{
				kind: 'fix',
				text: 'Photo sliders show every photo and always light a dot',
				area: 'app',
				tickets: [253]
			}
		]);
	});

	it('leaves out the work the team never sees: chores, builds, docs, tests, refactors and merges', () => {
		const release = planRelease('1.0.0', [
			{ subject: '🔧 chore(app): undo speed test entry 3 (#270)' },
			{ subject: '👷 ci(repo): start checks when a branch is pushed (#272)' },
			{ subject: '📝 docs(app): decide the V1 pages and how they connect (#160)' },
			{ subject: '♻️ refactor(ui): move the menu list into the library (#313)' },
			{ subject: 'Merge pull request #174 from layerdbiz/claude/project-thread-2liu0v' },
			{ subject: '⚡ perf(app): taps, swipes and preview drags no longer freeze the screen (#252)' }
		]);

		expect(release?.changes.map((change) => change.text)).toEqual([
			'Taps, swipes and preview drags no longer freeze the screen'
		]);
	});

	it('makes no release when nothing since the last one is a feature or a fix', () => {
		expect(planRelease('1.2.3', [{ subject: '🔧 chore(repo): tidy the scripts' }])).toBeUndefined();
	});

	it('makes no release of housekeeping, even told in plain words (Justin, 2026-11-29)', () => {
		const housekeeping = {
			subject: '♻️ refactor(app): read phone or desktop from mq (#431)',
			body: "What's New: Every screen tells a phone from a desktop the same way."
		};

		expect(planRelease('1.2.3', [housekeeping])).toBeUndefined();
		expect(toChange(housekeeping)).toEqual({
			kind: 'housekeeping',
			text: 'Read phone or desktop from mq',
			area: 'app',
			tickets: [431]
		});
		expect(toChange({ subject: "🔀 merge(app): what's new (#440) onto next" })).toBeUndefined();
		expect(toChange({ subject: 'Merge remote-tracking branch origin/next' })).toBeUndefined();
	});

	it.each([
		['a fix', ['🐛 fix(app): the time log prints in reports again (#224)'], '1.2.4'],
		['a feature', ['🐛 fix(app): a fix', '✨ feat(app): a feature'], '1.3.0'],
		['a breaking change', ['✨ feat(app)!: a new sign-in', '🐛 fix(app): a fix'], '2.0.0']
	])('moves 1.2.3 on for %s', (_, subjects, version) => {
		const release = planRelease(
			'1.2.3',
			subjects.map((subject) => ({ subject }))
		);

		expect(release?.version).toBe(version);
	});

	it('reads a breaking change from the commit body too', () => {
		const release = planRelease('1.2.3', [
			{
				subject: '🐛 fix(app): sign in again after the change',
				body: 'BREAKING CHANGE: every session ends.'
			}
		]);

		expect(release?.version).toBe('2.0.0');
	});

	it('lists features first, and a title met twice once', () => {
		const release = planRelease('1.0.0', [
			{ subject: '🐛 fix(app): stop the update note coming back (#211)' },
			{ subject: '✨ feat(app): install the app on phones' },
			{ subject: '🐛 fix(app): stop the update note coming back (#211)' }
		]);

		expect(release?.changes.map((change) => change.kind)).toEqual(['feature', 'fix']);
	});

	it('names no area when the title has none, and every ticket it names', () => {
		const release = planRelease('1.0.0', [
			{ subject: 'fix: legal pages list the Mexico number (#177) (#175)' }
		]);

		expect(release?.changes).toEqual([
			{ kind: 'fix', text: 'Legal pages list the Mexico number', tickets: [177, 175] }
		]);
	});

	it('takes several tickets in one bracket off the end too', () => {
		const release = planRelease('1.0.0', [
			{ subject: '🐛 fix(app): show a thing pinned on two devices once (#346, #345)' }
		]);

		expect(release?.changes[0]).toMatchObject({
			text: 'Show a thing pinned on two devices once',
			tickets: [346, 345]
		});
	});

	it('makes the first release v1.0.0 with its welcome line, even with nothing to list', () => {
		const release = planRelease(undefined, [], '2026-11-26');

		expect(release).toEqual({
			version: '1.0.0',
			date: '2026-11-26',
			summary: FIRST_SUMMARY,
			changes: []
		});
	});
});

describe('the version people read', () => {
	it('counts next up toward the first release, v1.0.0-next.1 first', () => {
		expect(toPrereleaseBase(undefined, [])).toBe('1.0.0');
		expect(toNextPrerelease('1.0.0', [])).toBe('1.0.0-next.1');
		expect(toNextPrerelease('1.0.0', [1, 3, 2])).toBe('1.0.0-next.4');
	});

	it("leads next's prereleases to the release its changes since the last one make", () => {
		expect(toPrereleaseBase('1.0.0', [{ subject: '✨ feat(app): a thing' }])).toBe('1.1.0');
		expect(toPrereleaseBase('1.0.0', [{ subject: '🐛 fix(app): a thing' }])).toBe('1.0.1');
		// Every push to next is a prerelease, even one with no feature or fix.
		expect(toPrereleaseBase('1.0.0', [{ subject: '📝 docs(repo): a note' }])).toBe('1.0.1');
	});

	it('reads prerelease tags apart from releases', () => {
		expect(toPrereleaseVersion('v1.0.0-next.12')).toEqual({
			version: '1.0.0-next.12',
			base: '1.0.0',
			number: 12
		});
		expect(toPrereleaseVersion('v1.0.0')).toBeUndefined();
		expect(toPrereleaseVersion('v1.0.0-rc.1')).toBeUndefined();
		expect(toTagVersion('v1.0.0-next.12')).toBeUndefined();
		expect(isPrerelease('1.0.0-next.12')).toBe(true);
		expect(isPrerelease('1.0.0')).toBe(false);
	});

	it("gives each release its own glow from the theme's colours, the same every time", () => {
		const glows = ['1.0.0-next.1', '1.0.0-next.2', '1.0.0-next.3', '1.0.0'].map(toReleaseGlow);

		expect(toReleaseGlow('1.0.0-next.1')).toEqual(glows[0]);
		expect(new Set(glows.map((glow) => `${glow.color} ${glow.blend}`)).size).toBeGreaterThan(1);
		for (const glow of glows) expect(glow.color).not.toBe(glow.blend);
	});

	it('gives releases one after another glows of a different main colour, eight before one comes again', () => {
		const glows = Array.from({ length: 9 }, (_, index) =>
			toReleaseGlow(`v1.0.0-next.${index + 1}`)
		);

		for (const [index, glow] of glows.slice(1).entries()) {
			expect(glow.color).not.toBe(glows[index].color);
		}
		expect(new Set(glows.slice(0, 8).map((glow) => `${glow.color} ${glow.blend}`)).size).toBe(8);
	});

	it('reads only plain release tags, and links each to its notes', () => {
		expect(toTagVersion('v1.10.2')).toBe('1.10.2');
		expect(toTagVersion('v1.2')).toBeUndefined();
		expect(toTagVersion('v1.2.0-rc.1')).toBeUndefined();
		expect(toTagVersion('persist')).toBeUndefined();
		expect(toTag('1.2.0')).toBe('v1.2.0');
		expect(toReleaseUrl('1.2.0')).toBe(
			'https://github.com/layerdbiz/tridentcubed/releases/tag/v1.2.0'
		);
	});
});
