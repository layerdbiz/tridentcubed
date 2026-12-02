// A signature's Fixed picture on the go address (#604), to anyone: an icon or logo a reader's mail app loads signed
// out, kept a year. The answer is #lib/server/go.ts's `answerFixed`; no database, no session.
import { answerFixed } from '#lib/server/go.js';
import { getServer } from '#lib/server/server.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) =>
	answerFixed((await getServer()).store, params.file);
