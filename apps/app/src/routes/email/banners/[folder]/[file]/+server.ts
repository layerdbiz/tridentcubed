// A Banner library banner on the go address (#625), to anyone: `/email/banners/<folder>/<file>`, the made PNG of the
// library banner in that folder under that file name, kept a day by a mail app and a year by Cloudflare, since a
// library file is never replaced. The answer is #lib/app/server/go.ts's `answerBanner`: the banner read with no one signed
// in, no session. `/email/` is open to anyone, on the go host too (guard.ts).
import { answerBanner } from '#lib/app/server/go.js';
import { getServer } from '#lib/app/server/server.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) =>
	answerBanner(await getServer(), params.folder, params.file);
