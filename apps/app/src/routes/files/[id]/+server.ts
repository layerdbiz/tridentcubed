// The app's address of a file (spec #179 "Files"; #187): what rows keep and screens show, `/files/<id>`. It checks
// the session (the guard refuses a signed-out visitor and a Guest before this runs) and that the file is the
// member's organization's, then answers it (#481): a picture or a PDF (#573) itself, which the member's device keeps
// for good, or anything else sent on to a short-lived signed link. A guessed or foreign address gets nothing.
import { error } from '@sveltejs/kit';
import { answerFile } from '#lib/app/server/files.js';
import { getServer } from '#lib/app/server/server.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, locals }) => {
	if (!locals.actor?.organizationId) error(401, 'Sign in first.');
	const { claims, store } = await getServer();
	if (!claims || !store) error(404, 'No such file.');
	const answer = await answerFile(claims, locals.actor, store, params.id);
	if (!answer) error(404, 'No such file.');
	return answer;
};
