// What the service worker does with a request (#201): a kept file (a built file of this version, or one of the
// named static files) comes from the device, a page load goes to the newest version (#401) and gets the Needs
// Internet screen only when the network fails, and everything else is left alone. The PDF reader's files are kept the
// first time a page asks for one, in a store no update empties (#571). Also what it stores when it installs, where it
// gets it (a built file an older version holds is copied, #571), what it removes when a new version takes over, and
// the one message that lets a waiting version take over an open app (#202).
import { describe, expect, it } from 'vite-plus/test';
import { KEPT_STATIC, LOGO, OFFLINE_PATH } from '#lib/app/install/install.constants.js';
import { LIBRARY_FILES } from '#lib/app/pdf/pdf.constants.js';
import { DEPLOYMENT_HEADER, TAKE_OVER } from '#lib/app/update/update.constants.js';
import {
	type AskedType,
	LASTING_STORE,
	answer,
	fill,
	isTakeOver,
	toFiles,
	toKept,
	toLasting,
	toNewestPage,
	toOld,
	toOwnFiles,
	toStale,
	toVersion
} from './service-worker.utils';

const ORIGIN = 'https://app.tridentcubed.com';
const BUILT = '/_app/immutable/chunks/app.abc123.js';
// The PDF reader's files as the build names them: pdfjs-dist's names with a hash before the extension.
const READER = [
	'/_app/immutable/assets/UniJIS-UCS2-H.Ab12cd.bcmap',
	'/_app/immutable/assets/FoxitSerif.Ef34gh.pfb',
	'/_app/immutable/assets/LiberationSans-Bold.Ij56kl.ttf',
	'/_app/immutable/assets/openjpeg.Mn78op.wasm',
	'/_app/immutable/assets/pdf.worker.min.Qr90st.mjs'
];
const MAP = READER[0];
const BUILT_LIST = [BUILT, '/_app/immutable/assets/app.def456.css', ...READER].map((path) => ({
	path: path.slice(1)
}));
const KEPT = toKept(BUILT_LIST);
const LASTING = toLasting(BUILT_LIST);
const NO_SIGNAL = new TypeError('Failed to fetch');

/**
 * A device holding the files it should, and in its lasting store the PDF reader's files in `lasting`, in front of a
 * network that answers, or fails when `isCut` or answers `status`.
 */
function device({
	isCut = false,
	stored = [...KEPT, OFFLINE_PATH],
	lasting = [] as string[],
	status = 200,
	isFull = false
} = {}) {
	const asked: string[] = [];
	const read: string[] = [];
	return {
		asked,
		read,
		lasting,
		answer(request: Partial<AskedType> & { url: string }) {
			const full = { method: 'GET', mode: 'cors' as RequestMode, ...request };
			return answer(
				{ ...full, url: new URL(full.url, ORIGIN).href },
				{
					origin: ORIGIN,
					kept: KEPT,
					lasting: LASTING,
					read: async (path) => {
						read.push(path);
						return stored.includes(path) ? new Response(`device:${path}`) : undefined;
					},
					readLasting: async (path) => {
						read.push(path);
						return lasting.includes(path) ? new Response(`device:${path}`) : undefined;
					},
					keepLasting: async (path, response) => {
						if (isFull) throw new DOMException('Full', 'QuotaExceededError');
						await response.text();
						lasting.push(path);
					},
					ask: async () => {
						asked.push(full.url);
						if (isCut) throw NO_SIGNAL;
						return new Response(`network:${full.url}`, { status });
					},
					// The page asked of the newest version, whatever version the browser is kept on.
					askPage: async () => {
						asked.push(full.url);
						if (isCut) throw NO_SIGNAL;
						return new Response(`newest:${full.url}`);
					}
				}
			);
		}
	};
}

const MISSING = new Response('Not found', { status: 404 });

/**
 * A store that records what was put in it, filled from what older versions hold (`held`) and from a server answering
 * as `serve` says, which records what it was asked for.
 */
function shelve(serve: (path: string) => Response, held: string[] = []) {
	const kept: string[] = [];
	const asked: string[] = [];
	return {
		kept,
		asked,
		find: async (path: string) => (held.includes(path) ? new Response(`held:${path}`) : undefined),
		get: async (path: string) => {
			asked.push(path);
			return serve(path);
		},
		put: async (path: string) => void kept.push(path)
	};
}

async function text(response: Promise<Response> | undefined) {
	return (await response)?.text();
}

describe('the service worker’s rule', () => {
	it('answers a built file of this version from the device, with no network', async () => {
		const phone = device({ isCut: true });

		expect(await text(phone.answer({ url: BUILT, mode: 'cors' }))).toBe(`device:${BUILT}`);
		expect(await text(phone.answer({ url: LOGO, mode: 'no-cors' }))).toBe(`device:${LOGO}`);
		expect(phone.asked).toEqual([]);
	});

	it('asks the network for a kept file the device does not hold', async () => {
		const phone = device({ stored: [OFFLINE_PATH] });

		expect(await text(phone.answer({ url: BUILT }))).toBe(`network:${BUILT}`);
	});

	it('leaves alone a built file of another version, and every other static file', () => {
		const phone = device();

		expect(phone.answer({ url: '/_app/immutable/chunks/app.old999.js' })).toBeUndefined();
		expect(phone.answer({ url: '/videos/hero.mp4', mode: 'no-cors' })).toBeUndefined();
		expect(phone.answer({ url: '/photos/rig.jpg', mode: 'no-cors' })).toBeUndefined();
		expect(phone.answer({ url: '/_app/version.json' })).toBeUndefined();
		expect(phone.read).toEqual([]);
		expect(phone.asked).toEqual([]);
	});

	it('asks the newest version for a page and answers with what it gave', async () => {
		const phone = device();

		expect(await text(phone.answer({ url: '/?screen=workspace', mode: 'navigate' }))).toBe(
			'newest:/?screen=workspace'
		);
		expect(await text(phone.answer({ url: '/login', mode: 'navigate' }))).toBe('newest:/login');
		expect(phone.read).toEqual([]);
	});

	it('answers a page request with the Needs Internet screen only when the network fails', async () => {
		const phone = device({ isCut: true });

		expect(await text(phone.answer({ url: '/?screen=workspace', mode: 'navigate' }))).toBe(
			`device:${OFFLINE_PATH}`
		);
		expect(await text(phone.answer({ url: '/login?next=%2F', mode: 'navigate' }))).toBe(
			`device:${OFFLINE_PATH}`
		);
		expect(phone.asked).toEqual(['/?screen=workspace', '/login?next=%2F']);
	});

	it('passes a server’s own failure on as it came: only a lost network shows the screen', async () => {
		const failed = answer(
			{ method: 'GET', mode: 'navigate', url: `${ORIGIN}/` },
			{
				origin: ORIGIN,
				kept: KEPT,
				lasting: LASTING,
				read: async () => new Response('screen'),
				readLasting: async () => undefined,
				keepLasting: async () => undefined,
				ask: async () => new Response('down', { status: 503 }),
				askPage: async () => new Response('down', { status: 503 })
			}
		);

		expect((await failed)?.status).toBe(503);
	});

	it('fails as the network did when the device has no screen to show', async () => {
		const phone = device({ isCut: true, stored: [] });

		await expect(phone.answer({ url: '/', mode: 'navigate' })).rejects.toBe(NO_SIGNAL);
	});

	it('never answers a remote function, a server route or a file address, even opened as a page', () => {
		const phone = device({ isCut: true });

		for (const mode of ['cors', 'same-origin', 'navigate'] as const) {
			expect(phone.answer({ url: '/_app/remote/abc123/fetchLists', mode })).toBeUndefined();
			expect(phone.answer({ url: '/api/places?q=Houston', mode })).toBeUndefined();
			expect(phone.answer({ url: '/api/export/pdf', mode })).toBeUndefined();
			expect(phone.answer({ url: '/api/auth/callback/google?code=1', mode })).toBeUndefined();
			expect(phone.answer({ url: '/files/5f0c1d6e', mode })).toBeUndefined();
			expect(phone.answer({ url: '/local-files/a/b.jpg?sig=1', mode })).toBeUndefined();
			expect(phone.answer({ url: '/start/photos/rig.jpg', mode })).toBeUndefined();
			expect(phone.answer({ url: '/manifest.webmanifest', mode })).toBeUndefined();
		}
		expect(phone.read).toEqual([]);
		expect(phone.asked).toEqual([]);
	});

	it('leaves every request that is not a page load alone', () => {
		const phone = device();

		for (const mode of ['cors', 'same-origin', 'no-cors'] as const) {
			expect(phone.answer({ url: '/_app/remote/abc123/fetchLists', mode })).toBeUndefined();
			expect(phone.answer({ url: '/api/places?q=Houston', mode })).toBeUndefined();
			expect(phone.answer({ url: '/_app/version.json', mode })).toBeUndefined();
		}
		expect(phone.answer({ url: '/login', method: 'POST', mode: 'navigate' })).toBeUndefined();
	});

	it('never answers a request that is not a plain read', () => {
		const phone = device({ isCut: true });

		for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']) {
			expect(phone.answer({ url: '/', method, mode: 'navigate' })).toBeUndefined();
			expect(phone.answer({ url: '/login', method, mode: 'navigate' })).toBeUndefined();
			expect(phone.answer({ url: BUILT, method })).toBeUndefined();
			expect(phone.answer({ url: '/_app/remote/abc123/saveRows', method })).toBeUndefined();
		}
		expect(phone.read).toEqual([]);
		expect(phone.asked).toEqual([]);
	});

	it('keeps a PDF reader file the first time a page asks for it, then answers it from the device', async () => {
		const phone = device();

		expect(await text(phone.answer({ url: MAP }))).toBe(`network:${MAP}`);
		expect(phone.lasting).toEqual([MAP]);
		expect(await text(phone.answer({ url: MAP }))).toBe(`device:${MAP}`);
		expect(phone.asked).toEqual([MAP]);
	});

	it('answers a kept PDF reader file with no network', async () => {
		const phone = device({ isCut: true, lasting: [MAP] });

		expect(await text(phone.answer({ url: MAP }))).toBe(`device:${MAP}`);
		expect(phone.asked).toEqual([]);
	});

	it('never keeps a PDF reader file the server did not send', async () => {
		const phone = device({ status: 404 });

		expect((await phone.answer({ url: MAP }))?.status).toBe(404);
		expect(phone.lasting).toEqual([]);
	});

	it('still answers a PDF reader file when the device has no room to keep it', async () => {
		const phone = device({ isFull: true });

		expect(await text(phone.answer({ url: MAP }))).toBe(`network:${MAP}`);
	});

	it('never answers a request to another site', () => {
		const phone = device({ isCut: true });

		expect(phone.answer({ url: 'https://tridentcubed.com/', mode: 'navigate' })).toBeUndefined();
		expect(phone.answer({ url: `https://cdn.example.com${BUILT}` })).toBeUndefined();
		expect(phone.asked).toEqual([]);
	});
});

// Vercel keeps a browser on the deployment it started with, by a cookie. A browser kept on an older one asked it for
// the new version's files and got "not found", so the new version never installed and Reload brought the old app
// back (#401). A request naming its deployment reaches that one, whatever the cookie says; named empty, the newest.
describe('which version the service worker asks', () => {
	it('asks for its own files from the deployment it was built in', () => {
		const request = new Request(`${ORIGIN}${BUILT}`, toOwnFiles('dpl_new'));

		expect(request.headers.get(DEPLOYMENT_HEADER)).toBe('dpl_new');
	});

	it('asks for its own files plainly off Vercel', () => {
		expect(new Request(`${ORIGIN}${BUILT}`, toOwnFiles('')).headers.has(DEPLOYMENT_HEADER)).toBe(
			false
		);
	});

	it('asks the newest version for a page, never the browser’s cache, keeping the rest of the request', () => {
		const page = new Request(`${ORIGIN}/projects?screen=workspace`, {
			headers: { accept: 'text/html' },
			redirect: 'manual'
		});
		const sent = toNewestPage(page, 'dpl_new');

		expect(sent.url).toBe(page.url);
		expect(sent.headers.get(DEPLOYMENT_HEADER)).toBe('');
		expect(sent.headers.get('accept')).toBe('text/html');
		expect(sent.cache).toBe('no-store');
		expect(sent.redirect).toBe('manual');
	});

	it('only skips the browser’s cache for a page off Vercel', () => {
		const sent = toNewestPage(new Request(`${ORIGIN}/`), '');

		expect(sent.headers.has(DEPLOYMENT_HEADER)).toBe(false);
		expect(sent.cache).toBe('no-store');
	});
});

describe('what the service worker stores', () => {
	it('is this version’s built files, the Needs Internet screen and the named static files only', () => {
		expect(toFiles(BUILT_LIST)).toEqual({
			needed: [BUILT, '/_app/immutable/assets/app.def456.css', OFFLINE_PATH],
			wanted: KEPT_STATIC
		});
		expect([...KEPT].sort()).toEqual(
			[BUILT, '/_app/immutable/assets/app.def456.css', ...KEPT_STATIC].sort()
		);
		expect(KEPT.has(OFFLINE_PATH)).toBe(false);
	});

	it('leaves the PDF reader’s files out, to keep each the first time a PDF needs it', () => {
		expect([...LASTING].sort()).toEqual([...READER].sort());
		for (const path of READER) expect(KEPT.has(path)).toBe(false);
	});

	it('knows every file the PDF reader reads', () => {
		// pdf.constants.ts lists the decoders, fonts and character maps; pdf.utils.ts brings in the worker.
		const names = [...Object.values(LIBRARY_FILES), 'pdf.worker.min.mjs'].map((address) =>
			address.slice(address.lastIndexOf('/') + 1).replace(/(\.[^.]+)$/, '.Hash12$1')
		);
		const built = names.map((name) => ({ path: `_app/immutable/assets/${name}` }));

		expect(names.length).toBeGreaterThan(50);
		expect(toLasting(built).size).toBe(names.length);
		expect(toFiles(built).needed).toEqual([OFFLINE_PATH]);
	});

	it('copies every built file an older version holds, asking the network for none of them', async () => {
		const files = toFiles(BUILT_LIST);
		const shelf = shelve((path) => new Response(path), files.needed);

		await fill(shelf, files);

		expect(shelf.kept.sort()).toEqual([...files.needed, ...KEPT_STATIC].sort());
		expect(shelf.asked.filter((path) => path.startsWith('/_app/'))).toEqual([]);
	});

	it('asks the network once for each built file no older version holds', async () => {
		const files = toFiles(BUILT_LIST);
		const shelf = shelve((path) => new Response(path), [BUILT]);

		await fill(shelf, files);

		expect(shelf.asked.filter((path) => path.startsWith('/_app/'))).toEqual([
			'/_app/immutable/assets/app.def456.css'
		]);
	});

	it('always asks for the Needs Internet screen and the named static files, whose names never change', async () => {
		const files = toFiles(BUILT_LIST);
		const shelf = shelve((path) => new Response(path), [OFFLINE_PATH, ...KEPT_STATIC]);

		await fill(shelf, files);

		expect(shelf.asked).toContain(OFFLINE_PATH);
		for (const path of KEPT_STATIC) expect(shelf.asked).toContain(path);
	});

	it('installs when a named static file is missing, keeping the rest', async () => {
		const shelf = shelve((path) => (path === KEPT_STATIC[0] ? MISSING : new Response(path)));

		await fill(shelf, toFiles([{ path: BUILT.slice(1) }]));

		expect(shelf.kept.sort()).toEqual([BUILT, OFFLINE_PATH, ...KEPT_STATIC.slice(1)].sort());
	});

	it('never keeps the page a missing file’s address was sent on to', async () => {
		// A server may send an address it has no file for on to its login page.
		const login = Object.defineProperty(new Response('<h1>Sign In</h1>'), 'redirected', {
			value: true
		});
		const shelf = shelve((path) => (path === KEPT_STATIC[0] ? login : new Response(path)));

		await fill(shelf, toFiles([]));

		expect(shelf.kept.sort()).toEqual([OFFLINE_PATH, ...KEPT_STATIC.slice(1)].sort());
	});

	it('installs when a named static file cannot be asked for at all', async () => {
		const shelf = shelve((path) => {
			if (path === KEPT_STATIC[0]) throw NO_SIGNAL;
			return new Response(path);
		});

		await fill(shelf, toFiles([]));

		expect(shelf.kept).not.toContain(KEPT_STATIC[0]);
		expect(shelf.kept).toContain(OFFLINE_PATH);
	});

	it('does not install when a built file or the Needs Internet screen cannot be stored', async () => {
		const built = [{ path: BUILT.slice(1) }];
		const noFile = shelve((path) => (path === BUILT ? MISSING : new Response(path)));
		const noScreen = shelve((path) => (path === OFFLINE_PATH ? MISSING : new Response(path)));

		await expect(fill(noFile, toFiles(built))).rejects.toThrow(BUILT);
		await expect(fill(noScreen, toFiles(built))).rejects.toThrow(OFFLINE_PATH);
	});
});

describe('a version’s name', () => {
	it('is the same for the same built files, and another when any file changes', () => {
		const changed = BUILT_LIST.map(({ path }) => ({ path: path.replace('abc123', 'abc124') }));

		expect(toVersion([...BUILT_LIST])).toBe(toVersion(BUILT_LIST));
		expect(toVersion(changed)).not.toBe(toVersion(BUILT_LIST));
		expect(toVersion(BUILT_LIST.slice(1))).not.toBe(toVersion(BUILT_LIST));
		expect(toVersion(BUILT_LIST)).not.toContain('undefined');
	});
});

describe('old versions’ stored files', () => {
	it('are the app’s other stores, never the current one or a store that is not the app’s', () => {
		const names = ['trident-files-1', 'trident-files-2', 'trident-files-3', 'someone-elses'];

		expect(toOld(names, '3')).toEqual(['trident-files-1', 'trident-files-2']);
		expect(toOld(['trident-files-3'], '3')).toEqual([]);
	});

	it('never include the PDF reader’s lasting store', () => {
		expect(toOld(['trident-files-1', LASTING_STORE], '2')).toEqual(['trident-files-1']);
	});

	it('include the one store every version shared before #571', () => {
		expect(toOld(['trident-files-undefined'], toVersion(BUILT_LIST))).toEqual([
			'trident-files-undefined'
		]);
	});

	it('leave in the lasting store only the PDF reader files this version reads', () => {
		const gone = '/_app/immutable/assets/UniJIS-UCS2-H.Old999.bcmap';

		expect(toStale([MAP, gone], LASTING)).toEqual([gone]);
		expect(toStale([...READER], LASTING)).toEqual([]);
	});
});

describe('a waiting version', () => {
	it('takes over an open app on the update note’s message', () => {
		expect(isTakeOver(TAKE_OVER)).toBe(true);
	});

	it.each([undefined, null, '', 'skip-waiting', { type: TAKE_OVER }, [TAKE_OVER], 1, true])(
		'keeps waiting on any other message: %j',
		(message) => {
			expect(isTakeOver(message)).toBe(false);
		}
	);
});
