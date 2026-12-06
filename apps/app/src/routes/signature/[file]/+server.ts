// A signature's picture (#354), to anyone: a reader's mail app loads it signed out, for as long as the email is read.
// Each is a PNG the server made once into the file store (#lib/app/server/picture.ts), named by what it was made from,
// so this only hands it on: no session, and nothing else in the store answers here. Its name never changes, so
// browsers and Vercel keep it for a year. Signatures copied since the go address use clean names (#603, #624);
// this address stays for emails already sent. The answer is #lib/app/server/go.ts's `answerSignature`, whose "Not found"
// is kept by nobody.
import { answerSignature } from '#lib/app/server/go.js';
import { getServer } from '#lib/app/server/server.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) =>
	answerSignature((await getServer()).store, params.file);
