// The service worker's rule (#201), kept apart from the worker so it can be tested: what it stores when it
// installs, what it does with a request, what it removes when a new version takes over, and the one message that
// lets it take over an open app (#202). It keeps files, never data: remote functions, server routes, file
// addresses and anything that is not a plain read are left alone.
//
// Each file downloaded once (#571, Justin, 2026-12-01: "we should not be re-downloading everything"). A built file's
// name changes whenever the file does, so an install copies every built file an older version already holds and asks
// the network only for the new names. The PDF reader's files (53 of them, 4.1 MB) are left out of the install: only a
// PDF needs them, so each is kept the first time a page asks for it, in a store no update empties.
//
// Which version answers (#401). Vercel keeps an open app on the deployment it started with, by a cookie (Skew
// Protection). A browser whose cookie names an older deployment reaches that one with every request Vercel does not
// count as a page load: the new version's files came back "not found", so it never installed, and Reload brought
// the old app back every time. So a request from here names its deployment: an install asks for its files from the
// deployment it was built in, and a page load asks the newest one.
import { KEPT_STATIC, MANIFEST_PATH, OFFLINE_PATH } from '#lib/app/install/install.constants.js';
import { DEPLOYMENT_HEADER, TAKE_OVER } from '#lib/app/update/update.constants.js';

/** What the rule reads of a request; a real `Request` fits. */
export type AskedType = Pick<Request, 'method' | 'mode' | 'url'>;

export type DeviceType = {
	/** The app's own address. */
	origin: string;
	/** The paths answered from the device (`toKept`). */
	kept: ReadonlySet<string>;
	/** The paths kept the first time they are asked for, in the lasting store (`toLasting`). */
	lasting: ReadonlySet<string>;
	/** Reads a stored answer by its path. */
	read: (path: string) => Promise<Response | undefined>;
	/** Reads an answer from the lasting store by its path. */
	readLasting: (path: string) => Promise<Response | undefined>;
	/** Puts an answer in the lasting store. */
	keepLasting: (path: string, response: Response) => Promise<unknown>;
	/** Sends the request on to the network as it came. */
	ask: () => Promise<Response>;
	/** Asks the newest version for the page (`toNewestPage`). */
	askPage: () => Promise<Response>;
};

export type FilesType = {
	/** Stored together or not at all: without them the app or the Needs Internet screen would not open. */
	needed: string[];
	/** Stored one by one: a missing one is skipped. */
	wanted: string[];
};

/** A built file as SvelteKit lists it (`immutable` of `$app/manifest`): a path with no leading slash. */
type BuiltType = { path: string };

/** Where the install step gets a file and where it puts it. */
export type ShelfType = {
	/** What an older version holds under that path, if anything. */
	find: (path: string) => Promise<Response | undefined>;
	/** Asks the network. */
	get: (path: string) => Promise<Response>;
	put: (path: string, response: Response) => Promise<unknown>;
};

const STORE_PREFIX = 'trident-files-';

/** The store holding the PDF reader's files, which no update empties: its name does not start with the prefix. */
export const LASTING_STORE = 'trident-lasting';

// Where the build puts its files, each named for what it holds: a file there never changes under its name.
const BUILT_PREFIX = '/_app/immutable/';

// The PDF reader's files, by pdfjs-dist's names (lib/app/pdf/pdf.constants.ts and the worker pdf.utils.ts brings in):
// the character maps and the fonts by their kind, the decoders and the worker by name. The build adds a hash before
// the extension.
const READER_KINDS = ['.bcmap', '.pfb'];
const READER_NAMES = [
	'LiberationSans-',
	'jbig2.',
	'openjpeg.',
	'qcms_bg.',
	'quickjs-eval.',
	'pdf.worker.'
];

// Addresses a browser can open like a page that are not pages: remote functions and the built files (/_app),
// server routes (/api, the manifest), file addresses (/files, /local-files) and the starting files (/start).
const NOT_PAGES = ['/_app/', '/api/', '/files/', '/local-files/', '/start/'];

function isPage(path: string) {
	return path !== MANIFEST_PATH && !NOT_PAGES.some((prefix) => path.startsWith(prefix));
}

function isReader(path: string) {
	const name = path.slice(path.lastIndexOf('/') + 1);
	return (
		READER_KINDS.some((kind) => name.endsWith(kind)) ||
		READER_NAMES.some((start) => name.startsWith(start))
	);
}

function toPaths(built: BuiltType[]) {
	return built.map(({ path }) => `/${path}`);
}

// This version's built files the install stores: all but the PDF reader's.
function toInstalled(built: BuiltType[]) {
	return toPaths(built).filter((path) => !isReader(path));
}

/**
 * This build's version, made from its built files' names (#571). A built file's name changes with the file, so the
 * same files give the same version and any change gives another. SvelteKit's own `version` (`$app/env`) reads the
 * page's payload, which a service worker never gets: in a worker it was `undefined` (kit 3.4.1), so every version
 * shared one store, `trident-files-undefined`, and no old file was ever removed.
 */
export function toVersion(built: BuiltType[]) {
	let hash = 5381;
	for (const path of toPaths(built)) {
		for (let at = 0; at < path.length; at += 1) hash = Math.imul(hash, 33) ^ path.charCodeAt(at);
	}
	return `${built.length}-${(hash >>> 0).toString(36)}`;
}

/** The name of the store holding one version's files. */
export function toStoreName(version: string) {
	return `${STORE_PREFIX}${version}`;
}

/**
 * What the install step stores: this version's built files but the PDF reader's, the Needs Internet screen and the
 * named static files.
 */
export function toFiles(built: BuiltType[]): FilesType {
	return { needed: [...toInstalled(built), OFFLINE_PATH], wanted: KEPT_STATIC };
}

/** The paths answered from the device: this version's built files but the PDF reader's, and the named static files. */
export function toKept(built: BuiltType[]): ReadonlySet<string> {
	return new Set([...toInstalled(built), ...KEPT_STATIC]);
}

/** The PDF reader's files, kept in the lasting store the first time a page asks for each. */
export function toLasting(built: BuiltType[]): ReadonlySet<string> {
	return new Set(toPaths(built).filter(isReader));
}

/** What the lasting store holds that this version no longer reads, removed when it takes over. */
export function toStale(paths: string[], lasting: ReadonlySet<string>) {
	return paths.filter((path) => !lasting.has(path));
}

// Only a file is kept, never what the server sent instead. A server may send an address it has no file for on to
// another page (a sign-in guard does, to its login page): that page must never be kept under the file's name.
function isFile(response: Response) {
	return response.ok && !response.redirected;
}

// A built file an older version holds is the same file: it is copied, not asked for again. The Needs Internet screen
// and the named static files keep their names when they change, so they are always asked for.
async function keep(path: string, { find, get, put }: ShelfType) {
	const held = path.startsWith(BUILT_PREFIX) ? await find(path) : undefined;
	const response = held ?? (await get(path));
	if (!isFile(response)) throw new Error(`Could not store ${path}`);
	await put(path, response);
}

/**
 * Fills a store. Without a built file or the Needs Internet screen the install fails; a named static file that is
 * missing is skipped, so one missing icon never stops an install.
 */
export async function fill(shelf: ShelfType, { needed, wanted }: FilesType) {
	await Promise.all(needed.map((path) => keep(path, shelf)));
	await Promise.all(wanted.map((path) => keep(path, shelf).catch(() => undefined)));
}

/** The stores of other versions, removed when this version takes over. */
export function toOld(names: string[], version: string) {
	const current = toStoreName(version);
	return names.filter((name) => name.startsWith(STORE_PREFIX) && name !== current);
}

/** Whether a message asks a waiting version to take over the open app: What's New's, sent on the User's tap. */
export function isTakeOver(message: unknown) {
	return message === TAKE_OVER;
}

/**
 * How the install step asks for its files: from the deployment this version was built in (`deployment`), so a
 * browser kept on an older one still gets them. Off Vercel (no deployment) it asks plainly.
 */
export function toOwnFiles(deployment: string): RequestInit {
	return deployment ? { headers: { [DEPLOYMENT_HEADER]: deployment } } : {};
}

/**
 * How a page load is sent on: to the newest version, whichever one the browser is kept on, and never answered from
 * the browser's own cache, so the page always comes with the cookie that keeps the browser on the version that
 * served it. Off Vercel (no deployment) only the cache is skipped.
 */
export function toNewestPage(request: Request, deployment: string): Request {
	if (!deployment) return new Request(request, { cache: 'no-store' });
	const headers = new Headers(request.headers);
	headers.set(DEPLOYMENT_HEADER, '');
	return new Request(request, { headers, cache: 'no-store' });
}

async function fromDevice(path: string, { read, ask }: DeviceType) {
	return (await read(path)) ?? ask();
}

// A device with no room to keep one still gets its answer.
async function fromLasting(path: string, { readLasting, keepLasting, ask }: DeviceType) {
	const kept = await readLasting(path);
	if (kept) return kept;
	const response = await ask();
	if (isFile(response)) await keepLasting(path, response.clone()).catch(() => undefined);
	return response;
}

async function fromNetwork({ askPage, read }: DeviceType) {
	try {
		return await askPage();
	} catch (error) {
		const screen = await read(OFFLINE_PATH);
		if (screen) return screen;
		throw error;
	}
}

/**
 * Where a request's answer comes from. A kept file comes from the device; a PDF reader's file comes from the lasting
 * store, or from the network and is kept there; a page load goes to the newest version and gets the Needs Internet
 * screen only when the network fails. `undefined` leaves the request alone: the browser sends it as if there were no
 * service worker, and so does a page load of an address that is not a page (a sign-in callback, a download).
 */
export function answer(asked: AskedType, device: DeviceType): Promise<Response> | undefined {
	if (asked.method !== 'GET') return undefined;
	const url = new URL(asked.url);
	if (url.origin !== device.origin) return undefined;
	if (device.kept.has(url.pathname)) return fromDevice(url.pathname, device);
	if (device.lasting.has(url.pathname)) return fromLasting(url.pathname, device);
	if (asked.mode !== 'navigate' || !isPage(url.pathname)) return undefined;
	return fromNetwork(device);
}
