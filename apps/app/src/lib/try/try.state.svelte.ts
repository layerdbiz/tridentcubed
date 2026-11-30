// The versions Justin is trying side by side in the real app (#554, 2026-11-30: "some sort of drop down that's fixed
// at the very top center of the page ... so I could see each effect and pick which one I like"). Each version is in
// the code, and the Try menu (try-menu.svelte) switches between them on next.app. Once he picks, the picked one stays
// as the only one, and this file and the menu go.
//
// - `uncover`: what the map does when the list panel is dragged down past the part the map was fitted to, which used
//   to show a grey area past the bottom edge of the world (map-world.svelte). A: the map keeps itself full, moving
//   down or in just enough as the panel uncovers the edge. B: the map always fills the whole screen, under the panel
//   too. C: the map is stretched to fill while the panel moves, and eases back once it stops.
// - `fade`: how what the panel holds fades out over its last 120 px down (page-split.svelte): all of it at once, or a
//   soft edge that sweeps down through it.
//
// Each device keeps its picks. dev and main show no menu and run the first of each, the ones recommended.
import { BUILD_BRANCH } from '#lib/releases/releases.constants.js';

export type TryUncoverType = 'follow' | 'fill' | 'stretch';
export type TryFadeType = 'plain' | 'mask';
export type TryChoicesType = { uncover: TryUncoverType; fade: TryFadeType };

/** Each version and how the menu names it, the recommended one first. */
export const TRY_UNCOVERS: { id: TryUncoverType; label: string; note: string }[] = [
	{
		id: 'follow',
		label: 'A. Map keeps itself full',
		note: 'Moves down just enough as the panel goes down'
	},
	{
		id: 'fill',
		label: 'B. Map fills the whole screen',
		note: 'Never moves, but pins can sit lower'
	},
	{ id: 'stretch', label: 'C. Map stretches', note: 'Grows while you drag, eases back after' }
];
export const TRY_FADES: { id: TryFadeType; label: string; note: string }[] = [
	{ id: 'plain', label: 'Plain fade', note: 'Everything fades at once' },
	{ id: 'mask', label: 'Gradient mask fade', note: 'A soft edge sweeps down through it' }
];

const KEY = 'trident.try';
type StoreType = Pick<Storage, 'getItem' | 'setItem'>;
const DEFAULTS: TryChoicesType = { uncover: 'follow', fade: 'plain' };

/** Whether this build offers the menu: next and a local run do, dev and main never. */
export const IS_TRYING = BUILD_BRANCH !== 'dev' && BUILD_BRANCH !== 'main';

const choices = $state<TryChoicesType>(readTryChoices());

// The device's storage, which a private window may refuse.
function deviceStore(): StoreType | undefined {
	try {
		return localStorage;
	} catch {
		return undefined;
	}
}

/** What this device picked last, or the recommended ones. */
export function readTryChoices(store: StoreType | undefined = deviceStore()): TryChoicesType {
	if (!IS_TRYING) return { ...DEFAULTS };
	try {
		const kept = JSON.parse(store?.getItem(KEY) ?? '{}') as Partial<TryChoicesType>;
		return {
			uncover: TRY_UNCOVERS.some((each) => each.id === kept.uncover)
				? kept.uncover!
				: DEFAULTS.uncover,
			fade: TRY_FADES.some((each) => each.id === kept.fade) ? kept.fade! : DEFAULTS.fade
		};
	} catch {
		return { ...DEFAULTS };
	}
}

/** The versions on screen now; reading them inside an effect or a template follows the menu. */
export function getTryChoices(): Readonly<TryChoicesType> {
	return choices;
}

/** Switches to a version, and keeps the pick on this device. */
export function pickTryChoice<K extends keyof TryChoicesType>(
	key: K,
	value: TryChoicesType[K],
	store: StoreType | undefined = deviceStore()
) {
	choices[key] = value;
	try {
		store?.setItem(KEY, JSON.stringify(choices));
	} catch {
		// A private window keeps nothing: the pick holds until the page is closed.
	}
}
