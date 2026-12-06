// A page on another site, passed through play so play can measure it (#653, `lib/site/site.through.ts`). Run on the
// server for each request, never written out at build time. A page is sent only into a frame of play's own: opened
// any other way, as a link in a message would be, it goes to the site itself, so play's address never stands in for
// another site.
import {
	fromThrough,
	isMedia,
	toThrough,
	toThroughCss,
	toThroughHtml
} from '#lib/app/site/site.through.js';
import type { RequestHandler } from './$types';

export const prerender = false;
// `/through/site.com/` and `/through/site.com` are different places: a page finds its own files from the slash.
export const trailingSlash = 'ignore';

/** What is passed on from the viewer's request; never their cookies or where they came from. */
const ASKED = ['accept', 'accept-language', 'user-agent'];

export const GET: RequestHandler = async ({ url, request }) => {
	const site = fromThrough(url.pathname);
	if (!site) return new Response('Not a page play can pass through.', { status: 400 });
	site.search = url.search;
	if (url.pathname === `/through/${site.hostname}`) return moved(`${url.pathname}/${url.search}`);
	if (isMedia(site.pathname)) return moved(site.href);

	const headers = new Headers();
	for (const name of ASKED) {
		const value = request.headers.get(name);
		if (value) headers.set(name, value);
	}
	let answer: Response;
	try {
		answer = await fetch(site, { headers, redirect: 'manual' });
	} catch {
		return new Response(`Play could not reach ${site.hostname}.`, { status: 502 });
	}

	const location = answer.headers.get('location');
	if (answer.status >= 300 && answer.status < 400 && location) {
		const next = new URL(location, site);
		return moved(toThrough(next.href) ?? next.href);
	}

	const type = answer.headers.get('content-type') ?? '';
	const cache = answer.headers.get('cache-control');
	if (type.includes('text/html')) {
		// A page opened outside a frame (a shared link) goes to the site itself.
		if (request.headers.get('sec-fetch-dest') !== 'iframe') return moved(site.href);
		return new Response(toThroughHtml(await answer.text(), site.hostname), {
			status: answer.status,
			headers: {
				'content-type': type,
				'cache-control': 'no-store',
				'content-security-policy': "frame-ancestors 'self'",
				vary: 'sec-fetch-dest'
			}
		});
	}
	const sent = new Headers({ 'content-type': type });
	if (cache) sent.set('cache-control', cache);
	if (type.includes('text/css'))
		return new Response(toThroughCss(await answer.text(), site.hostname), {
			status: answer.status,
			headers: sent
		});
	return new Response(answer.body, { status: answer.status, headers: sent });
};

function moved(to: string): Response {
	return new Response(null, {
		status: 302,
		headers: { location: to, 'cache-control': 'no-store' }
	});
}
