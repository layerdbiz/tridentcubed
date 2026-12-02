// The go address's answers (#603): what a pasted signature loads from go.tridentcubed.com, to anyone, signed out, every
// time an email is opened. Cloudflare sits in front of it, so each answer says how long Cloudflare and a mail app may
// keep it; the go host guard (`toGoGuard`, guard.ts) keeps every other path of the app off that host. With no go
// address set, the same paths answer on the app's own address.
//
// A Fixed picture (#604) is one of the PNGs the server made into the file store's signatures folder
// (`toMadePicture`, signature.ts), answered at `/fixed/<name>.<hash>.png`: the name is only for people reading the
// address, the hash is the made file. A changed picture is a new file under a new address, so each is kept a year and
// never asked again. No `s-maxage`: Cloudflare keeps it, and Vercel then keeps nothing it would count.
import { json } from '@sveltejs/kit';
import { FIXED_PICTURE_FILE, SIGNATURE_FOLDER } from '#lib/signature/signature.constants.js';
import type { FileStoreType } from './store';

const KEPT_FOR_GOOD = 'public, max-age=31536000, immutable';

/** "Not found", kept by nobody, so a picture made later is never hidden behind it. */
function toNotFound() {
	return json({ message: 'Not found.' }, { status: 404, headers: { 'cache-control': 'no-store' } });
}

/** A Fixed picture's answer: the made PNG its address names, else "Not found". */
export async function answerFixed(store: FileStoreType | undefined, file: string) {
	const made = file.match(FIXED_PICTURE_FILE)?.[1];
	if (!made || !store) return toNotFound();
	const bytes = await store.read(`${SIGNATURE_FOLDER}/${made}`).catch(() => undefined);
	if (!bytes) return toNotFound();
	return new Response(bytes, {
		headers: {
			'content-type': 'image/png',
			'cache-control': KEPT_FOR_GOOD,
			'access-control-allow-origin': '*'
		}
	});
}
