// A person's signature on the go address (#605, #624), to anyone: its photo (`signature.png`) and banner
// (`banner.png`) as its live record shows them now, and its banner's link (`banner`), at addresses with their clean
// name in them that never change, so a new photo or banner shows in emails already sent. An earlier name answers
// too. The answer is #lib/app/server/go.ts's `answerLive`: the live record read with no one signed in, no session.
// `/team` and `/team/<name>` stay the app's own, behind sign-in (guard.ts).
import { answerLive } from '#lib/app/server/go.js';
import { getServer } from '#lib/app/server/server.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) =>
	answerLive(await getServer(), 'team', params.name, params.file);
