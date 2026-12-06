// The go address's answers (#603, #624): what a pasted signature loads from go.tridentcubed.com, to anyone, signed
// out, every time an email is opened. Cloudflare sits in front of it, so each answer says how long Cloudflare and a
// mail app may keep it; the go host guard (`toGoGuard`, guard.ts) keeps every other path of the app off that host.
// With no go address set, the same paths answer on the app's own address.
//
// A Live picture (#605) is a signature's photo or banner at an address with its clean name in it, which never
// changes (#624: `/team/chris-fox/signature.png`, `/team/chris-fox/banner.png`; a group's under
// `/email/groups/<name>/`, opened by its own ticket): the live record found by that name, now or before, read with no
// one signed in (live.ts), says which made PNG it shows now, and `/team/chris-fox/banner` sends a reader on to the
// link of the banner showing now. A mail app keeps a Live picture an hour and Cloudflare a day, never past the next
// switch (`toLiveCaching`); a changed record resets Cloudflare's copy under every name (purge.ts). The link is kept
// by nobody.
//
// A signature's email icons and BBB logo are the shared static folder's own files (`emails/`), those only, answered byte for byte
// at `/email/<file>` and kept a day by a mail app and by Cloudflare: a new build is what changes them. They are
// brought in as plain files, with no query, so SvelteKit's image tool leaves them as they are, and read with
// SvelteKit's `read`, which works the same in dev and on Vercel. The logo is the static folder's file at its own
// address, which every app serves.
//
// A Banner library banner (#625) is its made PNG at `/email/banners/<folder>/<file>`, found by that folder and file name
// with no one signed in (banner.ts). A library file is never replaced (a new version is a new file), so a mail app and a
// browser keep it a day and Cloudflare a year.
//
// Emails sent before the go address keep `/signature/<hash>.png` (#354), the made PNG by its own name, which answers
// on the go host too and is kept as it always was (`answerSignature`).
//
// Every picture is one answer (`toPicture`) and every miss one "Not found" (`toNotFound`), kept by nobody: with
// Cloudflare in front, a "Not found" that was kept would hide a picture made a moment later.
import { json } from '@sveltejs/kit';
import {
	BANNER_HOME,
	LIVE_FILES,
	SIGNATURE_FOLDER,
	SIGNATURE_PICTURE_FILE
} from '#lib/app/signature/signature.constants.js';
import {
	type LiveOwnerType,
	toLiveBanner,
	toLiveCaching,
	toLiveSwitch
} from '#lib/app/signature/signature.live.js';
import { readBanner } from './banner';
import type { ClaimsType } from './db/claims';
import { readLive } from './live';
import type { FileStoreType } from './store';

/** What a go answer reads from: the database through the claims helper, and the file store; either may be missing. */
export type GoServerType = { claims?: ClaimsType; store?: FileStoreType };

/** How a file brought into the code is read: SvelteKit's `read` from `$app/server`, which the route hands on. */
export type GoReadType = (asset: string) => Response;

// As the address before the go address was always kept: by Vercel too, for the emails that still ask it there.
const KEPT_AS_SENT = { 'cache-control': 'public, max-age=31536000, s-maxage=31536000, immutable' };
// A file a new build changes: a day by a mail app and by Cloudflare, and by Vercel until the next build.
const KEPT_A_DAY = {
	'cache-control': 'public, max-age=86400',
	'cloudflare-cdn-cache-control': 'public, max-age=86400'
};

// A library banner, never replaced: a day by a mail app and a browser, a year by Cloudflare. Vercel keeps its day
// too, which hides nothing, since the file at an address never changes.
const KEPT_FOR_GOOD = {
	'cache-control': 'public, max-age=86400',
	'cloudflare-cdn-cache-control': 'public, max-age=31536000'
};

// The shared static folder's email icons and BBB logo, by file name: each the address the build gave it, which
// `read` turns back into its bytes.
const EMAIL_FILES = new Map(
	Object.entries(
		import.meta.glob<string>('@layerd/ui/static/emails/{icon-*,bbb-logo}.png', {
			eager: true,
			import: 'default'
		})
	).map(([path, asset]) => [path.slice(path.lastIndexOf('/') + 1), asset])
);

/** "Not found", kept by nobody, so a picture made later is never hidden behind it. */
function toNotFound() {
	return json({ message: 'Not found.' }, { status: 404, headers: { 'cache-control': 'no-store' } });
}

/** A picture's answer, to anyone, with the headers that say how long it is kept. */
function toPicture(
	bytes: Uint8Array<ArrayBuffer>,
	kept: Record<string, string>,
	type = 'image/png'
) {
	return new Response(bytes, {
		headers: { 'content-type': type, ...kept, 'access-control-allow-origin': '*' }
	});
}

// A made picture's bytes, from the file store's signatures folder; none when it is not there.
async function readMade(store: FileStoreType | undefined, file: string) {
	return store?.read(`${SIGNATURE_FOLDER}/${file}`).catch(() => undefined);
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
 * An email picture's answer (`/email/icon-phone.png`): the shared static folder's email icon or BBB logo of that name in
 * `emails/`, byte for byte, kept a day; "Not found" for any other name.
 */
export async function answerEmail(file: string, read: GoReadType) {
	const asset = EMAIL_FILES.get(file);
	if (!asset) return toNotFound();
	const response = read(asset);
	const bytes = new Uint8Array(await response.arrayBuffer());
	return toPicture(bytes, KEPT_A_DAY, response.headers.get('content-type') ?? 'image/png');
}

/**
 * A Banner library banner's answer (`/email/banners/campaign/2026-06-16_breakbulk-europe.png`, #625): the made PNG of
 * the library banner in that folder under that file name, kept a day by a mail app and a year by Cloudflare; "Not
 * found" for anything else.
 */
export async function answerBanner(server: GoServerType, folder: string, file: string) {
	const banner = server.claims && (await readBanner(server.claims, folder, file));
	const bytes = banner && (await readMade(server.store, banner.made));
	return bytes ? toPicture(bytes, KEPT_FOR_GOOD) : toNotFound();
}

// A link as a `location` header takes it: a web, mail or phone link, as a signature's links are kept
// (`toSignatureLink`); the website for anything else.
function toLocation(link: string | undefined) {
	if (!link || !URL.canParse(link)) return BANNER_HOME;
	const url = new URL(link);
	return /^(https?|mailto|tel):$/.test(url.protocol) ? url.href : BANNER_HOME;
}

/**
 * A signature's answer under its name, a person's (`team`) or a group's (`mailbox`), for one of its three files at
 * `now`: its photo (`signature.png`) or banner (`banner.png`), the made PNG its live record shows, kept no longer than
 * to the next switch; or its banner's link (`banner`), a redirect kept by nobody to the link of the banner showing
 * (the website with no link, or no banner). "Not found" for a name no record has, now or before, any other file, and
 * a picture with nothing to show.
 */
export async function answerLive(
	server: GoServerType,
	kind: LiveOwnerType['kind'],
	name: string,
	file: string,
	now = new Date()
) {
	const part = Object.entries(LIVE_FILES).find(([, each]) => each === file)?.[0];
	if (!part || !server.claims) return toNotFound();
	const record = await readLive(server.claims, kind, name);
	if (!record) return toNotFound();
	if (part === 'link') {
		return new Response(null, {
			status: 302,
			headers: {
				location: toLocation(toLiveBanner(record, now)?.link),
				'cache-control': 'no-store'
			}
		});
	}
	const made = part === 'photo' ? record.photo : toLiveBanner(record, now)?.file;
	const bytes = made && (await readMade(server.store, made));
	if (!bytes) return toNotFound();
	// Only the banner switches by itself: a Campaign never changes a photo.
	const switchAt = part === 'banner' ? toLiveSwitch(record, now) : undefined;
	return toPicture(bytes, toLiveCaching(now, switchAt));
}
