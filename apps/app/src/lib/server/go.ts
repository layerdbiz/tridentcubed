// The go address's answers (#603): what a pasted signature loads from go.tridentcubed.com, to anyone, signed out, every
// time an email is opened. Cloudflare sits in front of it, so each answer says how long Cloudflare and a mail app may
// keep it; the go host guard (`toGoGuard`, guard.ts) keeps every other path of the app off that host. With no go
// address set, the same paths answer on the app's own address.
//
// A Fixed picture (#604) is one of the PNGs the server made into the file store's signatures folder
// (`toMadePicture`, picture.ts), answered at `/fixed/<name>.<hash>.png`: the name is only for people reading the
// address, the hash is the made file. A changed picture is a new file under a new address, so each is kept a year and
// never asked again. No `s-maxage`: Cloudflare keeps it, and Vercel then keeps nothing it would count.
//
// A Live picture (#605) is a signature's photo or banner at an address that never changes
// (`/live/<signature>/photo.png`, `/live/<signature>/banner.png`): its live record, read with no one signed in
// (live.ts), says which made PNG it shows now, and `/visit/<signature>` sends a reader on to the link of the banner
// showing now. A mail app keeps a Live picture an hour and Cloudflare a day, never past the next switch
// (`toLiveCaching`); a changed record resets Cloudflare's copy (purge.ts). The link is kept by nobody.
//
// Emails sent before the go address keep `/signature/<hash>.png` (#354), the same made PNG by its own name, which
// answers on the go host too and is kept as it always was (`answerSignature`).
//
// Every picture is one answer (`toPicture`) and every miss one "Not found" (`toNotFound`), kept by nobody: with
// Cloudflare in front, a "Not found" that was kept would hide a picture made a moment later.
import { json } from '@sveltejs/kit';
import {
	FIXED_PICTURE_FILE,
	LIVE_PICTURE_FILE,
	SIGNATURE_FOLDER,
	SIGNATURE_PICTURE_FILE,
	BANNER_HOME
} from '#lib/signature/signature.constants.js';
import { toLiveBanner, toLiveCaching, toLiveSwitch } from '#lib/signature/signature.live.js';
import type { ClaimsType } from './db/claims';
import { readLive } from './live';
import type { FileStoreType } from './store';

/** What a go answer reads from: the database through the claims helper, and the file store; either may be missing. */
export type GoServerType = { claims?: ClaimsType; store?: FileStoreType };

const KEPT_FOR_GOOD = { 'cache-control': 'public, max-age=31536000, immutable' };
// As the address before the go address was always kept: by Vercel too, for the emails that still ask it there.
const KEPT_AS_SENT = { 'cache-control': 'public, max-age=31536000, s-maxage=31536000, immutable' };

/** "Not found", kept by nobody, so a picture made later is never hidden behind it. */
function toNotFound() {
	return json({ message: 'Not found.' }, { status: 404, headers: { 'cache-control': 'no-store' } });
}

/** A made PNG's answer, to anyone, with the headers that say how long it is kept. */
function toPicture(bytes: Uint8Array<ArrayBuffer>, kept: Record<string, string>) {
	return new Response(bytes, {
		headers: { 'content-type': 'image/png', ...kept, 'access-control-allow-origin': '*' }
	});
}

// A made picture's bytes, from the file store's signatures folder; none when it is not there.
async function readMade(store: FileStoreType | undefined, file: string) {
	return store?.read(`${SIGNATURE_FOLDER}/${file}`).catch(() => undefined);
}

/** A Fixed picture's answer: the made PNG its address names, else "Not found". */
export async function answerFixed(store: FileStoreType | undefined, file: string) {
	const made = file.match(FIXED_PICTURE_FILE)?.[1];
	const bytes = made && (await readMade(store, made));
	return bytes ? toPicture(bytes, KEPT_FOR_GOOD) : toNotFound();
}

/**
 * A signature picture's answer at the address emails already sent keep (`/signature/<hash>.png`): the made PNG of
 * that name, kept a year as before, else "Not found".
 */
export async function answerSignature(store: FileStoreType | undefined, file: string) {
	const bytes = SIGNATURE_PICTURE_FILE.test(file) && (await readMade(store, file));
	return bytes ? toPicture(bytes, KEPT_AS_SENT) : toNotFound();
}

/**
 * A Live picture's answer: the made PNG its signature's photo or banner shows at `now`, kept no longer than to the
 * next switch. "Not found" for a signature that is not there, any other file name, and a banner address with nothing
 * to show.
 */
export async function answerLive(server: GoServerType, id: string, file: string, now = new Date()) {
	const kind = file.match(LIVE_PICTURE_FILE)?.[1];
	if (!kind || !server.claims || !server.store) return toNotFound();
	const record = await readLive(server.claims, id);
	if (!record) return toNotFound();
	const made = kind === 'photo' ? record.photo : toLiveBanner(record, now)?.file;
	const bytes = made && (await readMade(server.store, made));
	if (!bytes) return toNotFound();
	// Only the banner switches by itself: a Campaign never changes a photo.
	const switchAt = kind === 'banner' ? toLiveSwitch(record, now) : undefined;
	return toPicture(bytes, toLiveCaching(now, switchAt));
}

// A link as a `location` header takes it: a web, mail or phone link, as a signature's links are kept
// (`toSignatureLink`); the website for anything else.
function toLocation(link: string | undefined) {
	if (!link || !URL.canParse(link)) return BANNER_HOME;
	const url = new URL(link);
	return /^(https?|mailto|tel):$/.test(url.protocol) ? url.href : BANNER_HOME;
}

/**
 * A banner's link: sends a reader on to the link of the banner its signature shows at `now` (the website with no
 * link, or no banner), kept by nobody so the link always follows the banner. "Not found" for a signature that is not
 * there.
 */
export async function answerVisit(server: GoServerType, id: string, now = new Date()) {
	const record = server.claims && (await readLive(server.claims, id));
	if (!record) return toNotFound();
	return new Response(null, {
		status: 302,
		headers: { location: toLocation(toLiveBanner(record, now)?.link), 'cache-control': 'no-store' }
	});
}
