// The app's service worker (#201, ADR 0007): SvelteKit's own, bundled and registered in production builds only. It
// keeps this version's built files, the Needs Internet screen and the named static files on the device, so the
// app opens fast and shows its own screen with no signal. It never keeps the whole static folder (every app
// serves the same one, the Website's videos and photos included) and it never answers data. What it does with a
// request is in service-worker.utils.ts: a kept file comes from the device, a page load comes from the newest
// version or gets the Needs Internet screen when it cannot be reached, the rest is left alone. It never calls
// `skipWaiting()` on install: a new version waits until the app is closed, or until the User taps What's New's button
// (#202, #396), whose message is the only thing that lets it take over an open app.
//
// Which version answers (#401): the install asks for its files from the deployment it was built in, and a page load
// asks the newest one, whatever Vercel's version cookie says. Navigation preload is turned off: the page is asked
// for here, and the browser's own request would only ask a second time.
//
// Each file downloaded once (#571): the install copies every built file an older version's store holds, and the PDF
// reader's files live in the lasting store, kept the first time a PDF needs each and left there by every update.
import { immutable } from '$app/manifest';
import { self } from '$app/service-worker';
import { DEPLOYMENT_ID } from '#lib/app/update/update.constants.js';
import {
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
	toStoreName,
	toVersion
} from './service-worker.utils';

const VERSION = toVersion(immutable);
const STORE = toStoreName(VERSION);
const KEPT = toKept(immutable);
const LASTING = toLasting(immutable);
// Turned on by the versions before #401; not in every browser.
const PRELOAD = self.registration.navigationPreload as NavigationPreloadManager | undefined;

async function install() {
	const cache = await caches.open(STORE);
	await fill(
		{
			// Any store: a built file's name is its content, so whichever version holds it holds the same file.
			find: (path) => caches.match(path, { ignoreVary: true }),
			get: (path) => fetch(path, toOwnFiles(DEPLOYMENT_ID)),
			put: (path, response) => cache.put(path, response)
		},
		toFiles(immutable)
	);
}

async function removeOld() {
	const old = toOld(await caches.keys(), VERSION);
	await Promise.all(old.map((name) => caches.delete(name)));
	const lasting = await caches.open(LASTING_STORE);
	const held = (await lasting.keys()).map(({ url }) => new URL(url).pathname);
	await Promise.all(toStale(held, LASTING).map((path) => lasting.delete(path)));
}

async function read(path: string) {
	const cache = await caches.open(STORE);
	return cache.match(path, { ignoreVary: true });
}

async function readLasting(path: string) {
	const cache = await caches.open(LASTING_STORE);
	return cache.match(path, { ignoreVary: true });
}

async function keepLasting(path: string, response: Response) {
	const cache = await caches.open(LASTING_STORE);
	await cache.put(path, response);
}

self.addEventListener('install', (event) => event.waitUntil(install()));

self.addEventListener('activate', (event) =>
	event.waitUntil(Promise.all([removeOld(), PRELOAD?.disable()]))
);

self.addEventListener('message', (event) => {
	if (isTakeOver(event.data)) event.waitUntil(self.skipWaiting());
});

self.addEventListener('fetch', (event) => {
	const answered = answer(event.request, {
		origin: self.location.origin,
		kept: KEPT,
		lasting: LASTING,
		read,
		readLasting,
		keepLasting,
		ask: () => fetch(event.request),
		askPage: () => fetch(toNewestPage(event.request, DEPLOYMENT_ID))
	});
	if (answered) event.respondWith(answered);
});
