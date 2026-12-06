// A signature's email icons and BBB logo on the go address (#624), to anyone: the shared static folder's own
// `emails/` pictures, byte for byte, at `/email/<file>`, kept a day; the folder itself is left as it is. The answer is
// #lib/app/server/go.ts's `answerEmail`, reading the file with SvelteKit's `read`; no database, no session.
import { read } from '$app/server';
import { answerEmail } from '#lib/app/server/go.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params }) => answerEmail(params.file, read);
