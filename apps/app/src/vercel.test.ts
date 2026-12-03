import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vite-plus/test';

// Two Vercel projects read this folder's `vercel.json`: the dev one, whose live branch is `dev`, and the
// production one, whose live branch is `main`. Vercel calls a build of a project's live branch "production" and
// every other build "preview". Until #254 the rule named branches, so each push to `dev` also built a preview in
// the production project that nobody opens, four builds where two were needed. The dev project also builds
// `next`, the branch for risky and overnight work, as a preview served at next.app.tridentcubed.com (#341).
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

	it('builds a push to next in the dev project, the quick place for risky work at next.app', () => {
		expect(isBuilt({ VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'next' })).toBe(true);
	});

	it('skips a branch whose name only starts with next', () => {
		expect(isBuilt({ VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'next-try' })).toBe(false);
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

// The adapter packs the server code into Vercel functions, following every import into node_modules for each one
// (Node File Trace). Photo conversion and PDF export each keep a function of their own with five minutes to run:
// sharp and Chromium load only there, and a print or a full-size photo never shares memory with page requests.
// Putting every route in one function would trace once, but would end both (research on #397).
describe('the long jobs keep their own Vercel functions', () => {
	for (const route of ['api/convert', 'api/export/pdf']) {
		it(`gives ${route} a function of its own with five minutes`, () => {
			const source = readFileSync(
				fileURLToPath(new URL(`./routes/${route}/+server.ts`, import.meta.url)),
				'utf8'
			);
			expect(source).toContain('export const config = { maxDuration: 300, split: true };');
		});
	}
});

// Left alone, the adapter starts each function's trace from nothing and reads and parses the same packages four
// times. The patch in `patches/` gives the four traces one cache, which took the step from about 14 s to 7 s with
// the same files in every function (#397). pnpm stops an install when the patch no longer fits a new adapter
// version, but says nothing when the patch setting itself goes missing; this catches that.
describe('the Vercel adapter traces with one shared cache', () => {
	const adapter = readFileSync(
		realpathSync(
			fileURLToPath(
				new URL(
					'../../../packages/config/vite/node_modules/@sveltejs/adapter-vercel/index.js',
					import.meta.url
				)
			)
		),
		'utf8'
	);

	it('hands every trace the same cache', () => {
		expect(adapter).toMatch(/nodeFileTrace\(\[entry\], \{[^}]*cache: nft_cache/);
	});

	it('forgets its own entry files, which it rewrites for every function, before each trace', () => {
		expect(adapter).toMatch(/forget_entry_files\(.*\);\s+const traced = await nodeFileTrace/);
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
	it('keeps every file of the shared static folder a day, by one rule only', () => {
		const files = readStatic();
		expect(files).toContain('/install/icon-192.png');
		expect(files).toContain('/favicon.svg');

		for (const path of files) {
			const keeps = toKeeps(path);
			expect(keeps, path).toHaveLength(1);
			expect(toMaxAge(keeps[0]), path).toBe(DAY);
		}
	});

	it('leaves the built files, the version checks, the service worker and the manifest as SvelteKit sends them', () => {
		for (const path of [
			'/_app/immutable/assets/cover.B1x2y3.webp',
			'/_app/version.json',
			'/api/history.json',
			'/service-worker.js',
			'/manifest.webmanifest',
			'/offline',
			'/'
		])
			expect(toKeeps(path), path).toEqual([]);
	});

	// A route whose address ends in a file's name answers with its own keep time (a Live picture's is short, and is
	// reset on Cloudflare), and with none on a miss, so no rule may give it one. A route named by an id never ends
	// in a file's ending. Each is asked at the files it answers: a person's go addresses (#624) sit beside the static
	// folder's own `team/` pictures, and the email pictures beside its `emails/` folder, which keep their day.
	const SAMPLES: Record<string, string[]> = {
		'team/[name]/[file]': ['/team/chris-fox/signature.png', '/team/chris-fox-2/banner.png'],
		'email/[file]': ['/email/icon-phone.png', '/email/bbb-logo.png']
	};

	it("leaves every route of the app's own that answers a file name to say how long it keeps", () => {
		const routes = readdirSync(fileURLToPath(new URL('./routes/', import.meta.url)), {
			recursive: true,
			encoding: 'utf8'
		})
			.filter((file) => file.endsWith('+server.ts'))
			.map((file) => file.split(/[\\/]/).slice(0, -1))
			.filter((segments) =>
				segments.some((segment) => /^\[(?:\.\.\.)?(?:file|path)\]$/.test(segment))
			);
		expect(routes.length).toBeGreaterThanOrEqual(5);
		expect(routes.map((segments) => segments.join('/'))).toEqual(
			expect.arrayContaining(Object.keys(SAMPLES))
		);

		for (const segments of routes) {
			const route = segments.join('/');
			const paths = SAMPLES[route] ?? [
				`/${segments.map((segment) => (segment.startsWith('[') ? 'logo.png' : segment)).join('/')}`
			];
			for (const path of paths) expect(toKeeps(path), path).toEqual([]);
		}
	});

	it('still keeps the static folder’s team pictures and email pictures a day, beside those routes', () => {
		for (const path of ['/team/hector-ramirez.webp', '/emails/icon-phone.png']) {
			expect(toKeeps(path).map(toMaxAge), path).toEqual([DAY]);
		}
	});
});
