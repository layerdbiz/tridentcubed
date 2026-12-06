// The sign-in guard (#181, #182), run by the server hook on every request: a signed-out visitor opening an app address
// goes to the login page, which keeps the address in `next` so signing in lands there. Server routes under /api
// answer 401 instead. A signed-in Guest is kept on Waiting for access, and their server-route requests answer 403.
// Remote functions (/_app/remote) stay open because each one checks the User itself (apps/app/AGENTS.md "Data"),
// and the claims helper shows a Guest nothing anyway; the login page and Better Auth's routes stay open to let
// someone sign in and out. Better Auth's organization routes are closed to everyone: memberships change only through
// the sign-in rule and the app's one permission check.

import {
	KEPT_STATIC,
	MANIFEST_PATH,
	OFFLINE_PATH,
	WORKER_PATH
} from '#lib/app/install/install.constants.js';
import { HISTORY_PATH } from '#lib/app/releases/releases.constants.js';
import {
	EMAIL_PICTURES,
	LIVE_FILES,
	LIVE_TEAM,
	SIGNATURE_LOGO,
	SIGNATURE_PICTURES
} from '#lib/app/signature/signature.constants.js';

export type AccessType = 'signed-out' | 'guest' | 'staff';

export type GuardType =
	| { kind: 'redirect'; location: string }
	| { kind: 'refuse'; status: 401 | 403 | 404; message: string };

// The local folder's file links are signed and short-lived, as Supabase Storage's are, so they answer by their
// signature alone (#187). The app's own file addresses (/files/<id>) answer like server routes: a refusal, never a
// page.
// A signature's pictures and its banner's link (#354, #604, #624) are loaded by every reader's mail app, signed out:
// everything under these, the email icons and every group's signature under `/email/` included.
const SIGNATURE_PATHS = [EMAIL_PICTURES, SIGNATURE_PICTURES];
// A person's three files under their name, `/team/<name>/signature.png`, `banner.png` and `banner`, and nothing else
// under `/team`, which is the app's Team list and each member's own screens, behind sign-in.
const TEAM_FILES = new RegExp(
	`^${LIVE_TEAM}[a-z0-9-]+/(?:${Object.values(LIVE_FILES).join('|').replaceAll('.', '\\.')})$`
);
const OPEN = ['/login', '/api/auth/', '/_app/', '/local-files/'];

// Whether a path is a signature's on the go address: under one of its folders, one of a person's three files, or
// the logo it shows, one file of the shared static folder that every app serves.
function isSignaturePath(path: string) {
	return (
		SIGNATURE_PATHS.some((open) => isUnder(path, open)) ||
		TEAM_FILES.test(path) ||
		path === SIGNATURE_LOGO
	);
}
// What a browser asks for to install the app, with no session (#199): the manifest, the service worker, and what the
// service worker keeps on the device (the Needs Internet screen, the icons and the logo). A signed-out visitor can
// install too. Each is one address, nothing under it. The icons and the service worker are files, which a host
// serves before this guard is asked; naming them here keeps them open wherever the app runs, and a missing one
// answers "not found", never the login page.
const INSTALL = [MANIFEST_PATH, OFFLINE_PATH, WORKER_PATH, ...KEPT_STATIC];
// What's New's history (#399), a file written at build time from the public repository's commits: an open app asks
// for it without its cookies, to reach the newest version.
const PUBLIC = [HISTORY_PATH];
const SERVED = ['/api/', '/files/'];
const CLOSED = '/api/auth/organization/';
const WAITING = '/waiting';
// Where the look prototype lived until the app took its place (#180). Its bookmarks and links lead to the app
// (Justin, 2026-11-17: the old address gave "Whoops" once the app was live).
const OLD_PROTOTYPE = '/prototype';

function isUnder(path: string, prefix: string) {
	return path === prefix || path.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`);
}

/** Better Auth's organization routes, closed before Better Auth can answer them. */
export function isClosed(url: URL) {
	return url.pathname.startsWith(CLOSED);
}

/**
 * The go host guard (#604), asked before anything else: a request on the go address's host (`goOrigin`) reaches only a
 * signature's pictures and links, and anything else there is "Not found", so nothing else of the app answers on it.
 * Every other host, and every host while the go address is not set, goes on as before.
 */
export function toGoGuard(url: URL, goOrigin: string | undefined): GuardType | undefined {
	if (!goOrigin || url.host !== new URL(goOrigin).host) return undefined;
	if (isSignaturePath(url.pathname)) return undefined;
	return { kind: 'refuse', status: 404, message: 'Not found.' };
}

export function toGuard(url: URL, access: AccessType): GuardType | undefined {
	const path = url.pathname;
	if (isClosed(url)) return { kind: 'refuse', status: 404, message: 'Not found.' };
	if (isUnder(path, OLD_PROTOTYPE)) return { kind: 'redirect', location: '/' };
	if (OPEN.some((open) => isUnder(path, open)) || isSignaturePath(path)) return undefined;
	if (INSTALL.includes(path) || PUBLIC.includes(path)) return undefined;

	if (access === 'staff') {
		return isUnder(path, WAITING) ? { kind: 'redirect', location: '/' } : undefined;
	}
	if (access === 'guest') {
		if (isUnder(path, WAITING)) return undefined;
		if (SERVED.some((served) => path.startsWith(served))) {
			return { kind: 'refuse', status: 403, message: 'You are waiting for access.' };
		}
		return { kind: 'redirect', location: WAITING };
	}

	if (SERVED.some((served) => path.startsWith(served))) {
		return { kind: 'refuse', status: 401, message: 'Sign in first.' };
	}
	const next = isUnder(path, WAITING) ? '/' : `${path}${url.search}`;
	return {
		kind: 'redirect',
		location: next === '/' ? '/login' : `/login?next=${encodeURIComponent(next)}`
	};
}

// Only an address of this app, never another site or the login page itself; anything else lands on the app.
export function toNext(next: string | null | undefined) {
	if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/';
	if (next === '/login' || next.startsWith('/login?') || next.startsWith('/login/')) return '/';
	if (isUnder(next.split(/[?#]/)[0], OLD_PROTOTYPE)) return '/';
	return next;
}
