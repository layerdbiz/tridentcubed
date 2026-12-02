// A signature's banner link on the go address (#605), to anyone: sends a reader on to the link of the banner that
// signature shows now, so the link always follows the banner. The answer is #lib/server/go.ts's `answerVisit`.
import { answerVisit } from '#lib/server/go.js';
import { getServer } from '#lib/server/server.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => answerVisit(await getServer(), params.id);
