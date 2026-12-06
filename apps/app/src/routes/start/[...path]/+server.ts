// The starting files (spec #179 "Files"; #183): the pictures the starting rows point at (customer icons and logos;
// #185 adds the team's photos), shipped with the app in `src/lib/app/start` and named by a stable address, `/start/...`,
// that rows keep. The address sends the browser on to the file as the build named it. Signed-in Users only, like
// every address of the app but the login page.
import { error } from '@sveltejs/kit';
import { toStartFile } from '#lib/app/start/files.server.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => {
	const url = toStartFile(params.path);
	if (!url) error(404, 'No such file.');
	// The build writes a small file into the code itself, as a data URL, which a browser does not follow a redirect
	// to: that one is served from here.
	if (url.startsWith('data:')) {
		const response = await fetch(url);
		return new Response(response.body, {
			headers: {
				'content-type': response.headers.get('content-type') ?? 'application/octet-stream',
				'cache-control': 'private, max-age=3600'
			}
		});
	}
	return new Response(null, {
		status: 302,
		headers: { location: url, 'cache-control': 'private, max-age=3600' }
	});
};
