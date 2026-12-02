// A signature's Live picture on the go address (#605), to anyone: its photo (`photo.png`) or banner (`banner.png`) as
// its live record shows it now, at an address that never changes, so a new photo or banner shows in emails already
// sent. The answer is #lib/server/go.ts's `answerLive`: the live record read with no one signed in, no session.
import { answerLive } from '#lib/server/go.js';
import { getServer } from '#lib/server/server.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) =>
	answerLive(await getServer(), params.id, params.file);
