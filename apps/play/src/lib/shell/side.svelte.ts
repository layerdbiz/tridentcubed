// Whether the shell's sidebar shows (#342). On a desktop it sits beside the page and can be put away (kept in this
// browser); on a phone it pops up over the page and shuts again when an entry is picked.
import { MediaQuery } from 'svelte/reactivity';

const KEEP_KEY = 'play:side-hidden';

/** Whether a press in the menu opens a page on the screens, or filling the page (Justin, 2026-12-02). */
const SCREENS_KEY = 'play:v4:open';

const wide = new MediaQuery('min-width: 900px');
const side = $state({ isOpen: false, isHidden: readHidden(), opensScreens: readOpens() });

export function isWide(): boolean {
	return wide.current;
}

/** Shown beside the page (desktop) or over it (phone). */
export function isSideShown(): boolean {
	return wide.current ? !side.isHidden : side.isOpen;
}

export function toggleSide() {
	if (wide.current) {
		side.isHidden = !side.isHidden;
		keep(side.isHidden);
	} else {
		side.isOpen = !side.isOpen;
	}
}

export function shutSide() {
	side.isOpen = false;
}

/** A press in the menu opens the page on the screens last shown, not filling the page. */
export function opensScreens(): boolean {
	return side.opensScreens;
}

export function setOpensScreens(isOn: boolean) {
	side.opensScreens = isOn;
	try {
		localStorage.setItem(SCREENS_KEY, isOn ? 'screens' : 'page');
	} catch {
		// A private window keeps nothing; the choice still holds for this visit.
	}
}

function readOpens(): boolean {
	try {
		return localStorage.getItem(SCREENS_KEY) === 'screens';
	} catch {
		return false;
	}
}

function readHidden(): boolean {
	try {
		return localStorage.getItem(KEEP_KEY) === 'yes';
	} catch {
		return false;
	}
}

function keep(isHidden: boolean) {
	try {
		localStorage.setItem(KEEP_KEY, isHidden ? 'yes' : 'no');
	} catch {
		// A private window keeps nothing; the sidebar still works.
	}
}
