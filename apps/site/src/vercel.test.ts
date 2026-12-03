import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vite-plus/test';

// Two Vercel projects read this folder's `vercel.json`: the dev one, whose live branch is `dev`, and the
// production one, whose live branch is `main`. Vercel calls a build of a project's live branch "production" and
// every other build "preview". Until #254 the rule named branches, so each push to `dev` also built a preview in
// the production project that nobody opens, four builds where two were needed.
const { ignoreCommand, buildCommand } = JSON.parse(
	readFileSync(fileURLToPath(new URL('../vercel.json', import.meta.url)), 'utf8')
) as { ignoreCommand: string; buildCommand?: string };

type PushType = { VERCEL_ENV?: string; VERCEL_GIT_COMMIT_REF: string };

/** Whether Vercel builds a push: it runs the rule as a shell command and builds when the command fails. */
function isBuilt(push: PushType) {
	return (
		spawnSync('sh', ['-c', ignoreCommand], { env: { PATH: process.env.PATH, ...push } }).status !==
		0
	);
}

// Windows has no `sh` outside Git Bash; the rule is checked wherever Vercel's own shell exists.
const hasShell = spawnSync('sh', ['-c', 'exit 0']).status === 0;

describe.skipIf(!hasShell)('which pushes Vercel builds', () => {
	it('builds the dev project on a push to dev', () => {
		expect(isBuilt({ VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: 'dev' })).toBe(true);
	});

	it('skips the production project on a push to dev', () => {
		expect(isBuilt({ VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'dev' })).toBe(false);
	});

	it('builds the production project on a push to main', () => {
		expect(isBuilt({ VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: 'main' })).toBe(true);
	});

	it('skips the dev project on a push to main', () => {
		expect(isBuilt({ VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'main' })).toBe(false);
	});

	it('skips a pull request branch in every project', () => {
		expect(isBuilt({ VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'feat/1-something' })).toBe(
			false
		);
	});

	it('skips a push to next, which only the app builds', () => {
		expect(isBuilt({ VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'next' })).toBe(false);
	});

	it('builds when Vercel does not say which kind of build it is, so a live site never stops updating', () => {
		expect(isBuilt({ VERCEL_GIT_COMMIT_REF: 'dev' })).toBe(true);
	});
});

// Both projects build with the app's own `pnpm build` (`vp build`), the command CI's build job runs. Left unset,
// Vercel picks a command of its own: the monorepo tool's while the repo had one, which first built the UI package
// nobody reads (#367, research on #364), and its SvelteKit preset's `vite build` now, which CI never runs.
describe('how Vercel builds', () => {
	const { scripts } = JSON.parse(
		readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8')
	) as { scripts: { build: string } };

	it("runs the app's own build, the one CI checks", () => {
		expect(buildCommand).toBe('pnpm build');
		expect(scripts.build).toBe('vp build');
	});
});

// Shared files keep a day (#574). Every app serves the shared static folder (`packages/ui/static`), whose files keep
// their names when they change, so Vercel's default sent them with `max-age=0` and a browser asked "has it changed?"
// on every view. Vercel matches a rule's `source` as a path: its words as they are, each `( )` group a regular
// expression (path-to-regexp). The rules use nothing else, so these tests read them the same way.
const { headers = [] } = JSON.parse(
	readFileSync(fileURLToPath(new URL('../vercel.json', import.meta.url)), 'utf8')
) as { headers?: { source: string; headers: { key: string; value: string }[] }[] };

const STATIC = fileURLToPath(new URL('../../../packages/ui/static/', import.meta.url));
const DAY = 86400;

/** A rule's `source` as Vercel matches it. */
function toPattern(source: string) {
	let pattern = '';
	let depth = 0;
	for (let at = 0; at < source.length; at++) {
		const char = source[at];
		if (char === '\\') {
			pattern += source.slice(at, at + 2);
			at++;
			continue;
		}
		if (char === '(') depth++;
		pattern += depth > 0 ? char : char.replace(/[.*+?^${}|[\]/]/g, '\\$&');
		if (char === ')') depth--;
	}
	return new RegExp(`^${pattern}$`);
}

/** The keep times the rules give a path, one per rule that matches it. */
function toKeeps(path: string) {
	return headers
		.filter((rule) => toPattern(rule.source).test(path))
		.map(
			(rule) => rule.headers.find((header) => header.key.toLowerCase() === 'cache-control')?.value
		);
}

/** How many seconds a browser keeps a file the rules give one keep time. */
function toMaxAge(keep: string | undefined) {
	return Number(/max-age=(\d+)/.exec(keep ?? '')?.[1] ?? 0);
}

/** Every file in the shared static folder, by its address. */
function readStatic(folder = ''): string[] {
	return readdirSync(`${STATIC}${folder}`, { withFileTypes: true }).flatMap((entry) =>
		entry.isDirectory() ? readStatic(`${folder}${entry.name}/`) : [`/${folder}${entry.name}`]
	);
}

describe('how long a browser keeps a shared file', () => {
	const KEEPS = { email: 30 * DAY, branding: 7 * DAY };

	it('keeps every file of the shared static folder a day or longer, by one rule only', () => {
		const files = readStatic();
		expect(files).toContain('/services/road-transport.webp');
		expect(files).toContain('/video/wind-blast.webm');

		for (const path of files) {
			const keeps = toKeeps(path);
			expect(keeps, path).toHaveLength(1);
			expect(toMaxAge(keeps[0]), path).toBeGreaterThanOrEqual(DAY);
		}
	});

	it('keeps the email pictures 30 days and the branding pictures 7, as before', () => {
		for (const path of ['/emails/banners/new-website.png', '/team/aaron-davis-email.png'])
			expect(toMaxAge(toKeeps(path)[0]), path).toBe(KEEPS.email);
		expect(toMaxAge(toKeeps('/branding/logo-dark.png')[0])).toBe(KEEPS.branding);
		for (const path of ['/team/hector-ramirez.webp', '/branding/logo-dark.svg', '/favicon.svg'])
			expect(toMaxAge(toKeeps(path)[0]), path).toBe(DAY);
	});

	it('leaves the built files and the version check as SvelteKit sends them', () => {
		for (const path of [
			'/_app/immutable/assets/hero.B1x2y3.webp',
			'/_app/version.json',
			'/',
			'/about'
		])
			expect(toKeeps(path), path).toEqual([]);
	});
});
