// What's New's history as a build reads it from git (#157, Justin, 2026-11-28), on a small repository made for each
// test: a release on dev told in its highlights, next.app showing the release to come on top, and a build of dev that
// stops rather than make a release without its highlights.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';
import type { HighlightsType } from './highlights';
import { MissingHighlightsError, readHistoryOf, toPulls } from './history.server';

let repository = '';
const saved = { ...process.env };

function run(...args: string[]) {
	return execFileSync('git', args, { cwd: repository, encoding: 'utf8' }).trim();
}

function commit(subject: string, words: string) {
	run('commit', '--allow-empty', '--quiet', '-m', subject, '-m', `What's New: ${words}`);
}

function tag(version: string) {
	run('tag', '--annotate', `v${version}`, '--message', `v${version}`);
}

const HIGHLIGHTS: Record<string, HighlightsType> = {
	'1.0.0': { features: [{ title: 'Sign in', points: ['With Google.'] }], fixes: [] },
	'1.1.0': { features: [{ title: 'Search', points: ['From the menu.'] }], fixes: [] }
};

beforeEach(() => {
	repository = mkdtempSync(join(tmpdir(), 'history-'));
	run('init', '--quiet', '--initial-branch', 'dev');
	run('config', 'user.name', 'Test');
	run('config', 'user.email', 'test@example.com');
	run('config', 'commit.gpgsign', 'false');
	run('config', 'tag.gpgsign', 'false');
	// The module asks git in the working folder: point it at this repository.
	process.env.GIT_DIR = join(repository, '.git');
	process.env.GIT_WORK_TREE = repository;
	commit('✨ feat(app): sign in (#1)', 'Sign in with Google.');
	tag('1.0.0');
	commit('✨ feat(app): search (#2)', 'Search from the menu.');
});

afterEach(() => {
	process.env = { ...saved };
	rmSync(repository, { recursive: true, force: true });
});

describe("a build's history", () => {
	it('tells a release on dev in its highlights', () => {
		process.env.VERCEL_GIT_COMMIT_REF = 'dev';

		const history = readHistoryOf('HEAD', HIGHLIGHTS);

		expect(history.version).toBe('v1.1.0');
		expect(
			history.batches.map((batch) => [
				batch.release?.version,
				batch.changes.map((change) => [change.text, change.points])
			])
		).toEqual([
			['1.1.0', [['Search', ['From the menu.']]]],
			['1.0.0', [['Sign in', ['With Google.']]]]
		]);
	});

	it('stops a build of dev that would make a release without its highlights', () => {
		process.env.VERCEL_GIT_COMMIT_REF = 'dev';
		commit('✨ feat(app): pins (#3)', 'Pin anything to the menu.');
		tag('1.1.0');
		commit('✨ feat(app): bell (#4)', 'The bell rings.');

		expect(() => readHistoryOf('HEAD', HIGHLIGHTS)).toThrow(MissingHighlightsError);
		expect(() => readHistoryOf('HEAD', HIGHLIGHTS)).toThrow(/v1\.2\.0 has no highlights/);
	});

	it('gives next.app its release notes, the release to come on top, beside every change', () => {
		process.env.VERCEL_GIT_COMMIT_REF = 'next';

		const history = readHistoryOf('HEAD', HIGHLIGHTS);

		expect(history.version).toBe('v1.1.0-next.1');
		expect(
			history.notes?.map((batch) => [
				batch.isUpcoming ?? false,
				batch.release?.version,
				batch.changes.map((change) => change.text)
			])
		).toEqual([
			[true, '1.1.0', ['Search']],
			[false, '1.0.0', ['Sign in']]
		]);
		expect(
			history.batches.map((batch) => [
				batch.release?.version,
				batch.changes.map((change) => change.text)
			])
		).toEqual([
			['1.1.0-next.1', ['Search from the menu.']],
			['1.0.0', ['Sign in']]
		]);
	});

	it('gives next.app only its releases on dev while the next highlights are not written', () => {
		process.env.VERCEL_GIT_COMMIT_REF = 'next';

		const history = readHistoryOf('HEAD', { '1.0.0': HIGHLIGHTS['1.0.0'] });

		expect(history.notes?.map((batch) => batch.isUpcoming ?? false)).toEqual([false]);
	});

	it('gives dev.app no release notes beside its list, which tells its releases already', () => {
		process.env.VERCEL_GIT_COMMIT_REF = 'dev';

		expect(readHistoryOf('HEAD', HIGHLIGHTS).notes).toBeUndefined();
	});
	it("gives next.app's sections their time and links, the pull request read from its merge", () => {
		process.env.VERCEL_GIT_COMMIT_REF = 'next';
		run('checkout', '--quiet', '-b', 'feat/3-pins');
		run(
			'commit',
			'--allow-empty',
			'--quiet',
			'-m',
			'✨ feat(app): pins (#3)',
			'-m',
			"What's New: Pin anything to the menu.\n\nClaude-Session: https://claude.ai/code/session_01Pins"
		);
		const head = run('rev-parse', 'HEAD');
		run('checkout', '--quiet', 'dev');
		run('merge', '--no-ff', '--quiet', '-m', '🔀 merge(app): pins (#3) onto next', 'feat/3-pins');

		const history = readHistoryOf('HEAD', HIGHLIGHTS, new Map([[head, 4]]));

		expect(history.batches[0].time).toMatch(/^\d{1,2}:\d{2} [ap]m$/);
		expect(history.batches[0].sources?.map((source) => source.label)).toEqual([
			'Ticket #2',
			'Ticket #3',
			'PR #4',
			'Claude chat #3'
		]);
	});

	it("gives dev.app's sections no time and no links", () => {
		process.env.VERCEL_GIT_COMMIT_REF = 'dev';

		const history = readHistoryOf('HEAD', HIGHLIGHTS);

		expect(history.batches.map((batch) => [batch.time, batch.sources])).toEqual([
			[undefined, undefined],
			[undefined, undefined]
		]);
	});

	it("reads each pull request's head from the repository's list of them", () => {
		const listed = ['aaa111\trefs/pull/543/head', 'bbb222\trefs/pull/97/head', ''].join('\n');

		expect(toPulls(listed)).toEqual(
			new Map([
				['aaa111', 543],
				['bbb222', 97]
			])
		);
	});
});
