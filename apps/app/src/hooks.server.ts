// Every request (#181, #182): Better Auth's own routes (/api/auth/*) are answered by Better Auth; every other request
// finds its session into `event.locals` (renewing it once a day of use) and who its User is (`locals.actor`: their
// organization, role and Super admin flag, or a Guest with none), then passes the sign-in guard. A staff User's use of
// the app stamps their Team record as seen (#185), at most once a minute, with the device the request came from (#331).
// Every page keeps the browser on the version that served it (#401, lib/app/server/pin.ts), and its first-frame cover
// shows the Spinner's own picture (#486, app.html). Before all of it, a request on the go address's host reaches only
// a signature's pictures and links (#604, `toGoGuard`).
import { building } from '$app/env';
import { json } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { sequence } from '@sveltejs/kit/hooks';
import { svelteKitHandler } from 'better-auth/svelte-kit';
import spinner from '#lib/components/atoms/spinner/spinner.gif';
import { DEVICE_COOKIE } from '#lib/app/presence/presence.constants.js';
import { toDevice } from '#lib/app/presence/presence.utils.js';
import { findActor, stampSeen } from '#lib/app/server/access.js';
import { type AccessType, isClosed, toGoGuard, toGuard } from '#lib/app/server/guard.js';
import { toPinnedPage } from '#lib/app/server/pin.js';
import { getServer } from '#lib/app/server/server.js';
import { DEPLOYMENT_ID } from '#lib/app/update/update.constants.js';

const handleSession: Handle = async ({ event, resolve }) => {
	if (building) return resolve(event);
	if (isClosed(event.url)) return json({ message: 'Not found.' }, { status: 404 });
	const { auth, claims } = await getServer();
	if (!auth || !claims) return resolve(event);

	const found = await auth.api.getSession({ headers: event.request.headers });
	if (found) {
		event.locals.user = found.user;
		event.locals.session = found.session;
		event.locals.actor = await findActor(claims, found.user, found.session.activeOrganizationId);
		const device = toDevice(
			event.request.headers.get('user-agent') ?? '',
			event.cookies.get(DEVICE_COOKIE)
		);
		await stampSeen(claims, event.locals.actor, { device }).catch(() => undefined);
	}
	return svelteKitHandler({ event, resolve, auth, building });
};

function toAccess(locals: App.Locals): AccessType {
	if (!locals.user) return 'signed-out';
	return locals.actor?.organizationId ? 'staff' : 'guest';
}

const handleGuard: Handle = async ({ event, resolve }) => {
	if (building) return resolve(event);
	const guard = toGuard(event.url, toAccess(event.locals));
	if (guard?.kind === 'refuse') return json({ message: guard.message }, { status: guard.status });
	if (guard?.kind === 'redirect') {
		return new Response(null, { status: 303, headers: { location: guard.location } });
	}
	return resolve(event);
};

// Nothing but a signature's pictures and links on the go host, and never kept, so a path opened later is not hidden.
const handleGo: Handle = async ({ event, resolve }) => {
	if (building) return resolve(event);
	const { settings } = await getServer();
	const guard = toGoGuard(event.url, settings.go?.origin);
	if (guard?.kind === 'refuse') {
		return json(
			{ message: guard.message },
			{ status: guard.status, headers: { 'cache-control': 'no-store' } }
		);
	}
	return resolve(event);
};

const handlePin: Handle = async ({ event, resolve }) => {
	const response = await resolve(event);
	return building ? response : toPinnedPage(response, DEPLOYMENT_ID);
};

// The cover app.html shows before the app's code has loaded turns the Spinner's picture, at the address the build
// gave it, so the cover and the Loading screen show one picture turning in step.
const handleSpinner: Handle = ({ event, resolve }) =>
	resolve(event, { transformPageChunk: ({ html }) => html.replace('%app.spinner%', spinner) });

export const handle: Handle = sequence(
	handleGo,
	handleSpinner,
	handlePin,
	handleSession,
	handleGuard
);
