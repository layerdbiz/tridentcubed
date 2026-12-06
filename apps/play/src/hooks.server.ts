// What play's server does with every request it runs. A passed-through page (#653) whose script asks play's root for
// something (oneezy.com's own scripts and styles, Justin, 2026-12-05) is sent to its site's place on play
// (`toThroughFallback`): a passed-through page never asks for anything of play's own.
import type { Handle } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { toThroughFallback } from '#lib/app/site/site.through.js';

export const handle: Handle = async ({ event, resolve }) => {
	// Pages written out at build time have no asker, and no search to read.
	if (building) return resolve(event);
	const to = toThroughFallback(
		event.url.pathname + event.url.search,
		event.request.headers.get('referer'),
		event.url.origin
	);
	if (!to) return resolve(event);
	return new Response(null, {
		status: 307,
		headers: { location: to, 'cache-control': 'no-store' }
	});
};
