// The name in a signature's go addresses (#624; Justin, 2026-12-03): `/team/chris-fox/signature.png`. A person's is
// their Team record's name, a group's its short name, in kebab-case, the rule a record's own address follows
// (CODING_STANDARDS.md, "Every screen is its own route"). It is made once and kept on the signature's live record
// (lib/app/server/live.ts). When the words it was made from change, a new name is made and every earlier one is kept, so
// emails already sent keep their pictures. The go address has no organization in it, so a name is one signature's
// across the whole table: one another signature holds, now or before, gets `-2`, then `-3`, and is never given away.
import type { LiveNamesType } from './signature.types';

/** The longest a name is, in marks: long enough for any name, short enough for an address. */
const LONGEST = 60;

/** What a signature is named when its words leave nothing to name it by. */
const UNNAMED = 'signature';

/**
 * Words as a name in an address: lowercase, accents and apostrophes dropped, any other run of marks that is not a
 * letter or digit one dash, none at either end (`Justin O'Neill` is `justin-oneill`); `signature` when nothing is
 * left.
 */
export function toSignatureName(words: string) {
	const name = words
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.replace(/['’]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.slice(0, LONGEST)
		.replace(/^-+|-+$/g, '');
	return name || UNNAMED;
}

// Whether a name was made from these words: the name itself, or with the number a taken one got (`chris-fox-2`).
function isNameOf(name: string, base: string) {
	return name === base || new RegExp(`^${base}-\\d+$`).test(name);
}

/**
 * The names a signature keeps after a write, from its words (a Team record's name, a group's short name): the ones it
 * has while its words still give its name, else a new one, the first of `chris-fox`, `chris-fox-2`, `chris-fox-3`...
 * that is its own or that no other signature holds (`taken`, now or before), with the one it had kept as an earlier
 * name.
 */
export function toSignatureNames(
	kept: LiveNamesType,
	words: string,
	taken: ReadonlySet<string>
): LiveNamesType {
	const base = toSignatureName(words);
	if (kept.name && isNameOf(kept.name, base)) return kept;
	const own = new Set([kept.name, ...kept.earlierNames]);
	let name = base;
	for (let number = 2; taken.has(name) && !own.has(name); number += 1) name = `${base}-${number}`;
	const earlier = kept.name ? [...kept.earlierNames, kept.name] : kept.earlierNames;
	return { name, earlierNames: earlier.filter((each) => each !== name) };
}
