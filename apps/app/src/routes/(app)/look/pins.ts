// Pins (#346; Justin, 2026-11-25): a project or a record pinned from its ⋮ menu shows in the menu's Pinned list, at
// the top above Recents. Each person has their own pins, newest on top, and the same ⋮ menu unpins it. The screens
// name a record by its name, but a pin keeps its id, so a renamed record stays pinned; a pin whose project or record
// went to the Trash is left out of the list (and comes back with it). Pinned on two devices before either heard of the
// other, a thing has two pins: the list shows it once, and Unpin takes both away.
import { agoOf, type DatasetType, type RecentType } from '#lib/look/look.data.js';
import type { LookState } from '#lib/look/look.state.svelte.js';

/** One pin as the screens hold it: its own id, what it points at, and when it was pinned. */
export type MenuPinType = { id: string; page: DatasetType; recordId: string; at: string };

type NamedType = { id?: string; name: string };

// The projects or records on a page, outside the Trash, each with its id and the name the screens use.
function liveOf(look: LookState, page: DatasetType): NamedType[] {
	if (page === 'projects')
		return look.projects.map((project) => ({ id: project.id, name: project.title }));
	if (page === 'customers') return look.added;
	if (page === 'team') return look.members;
	if (page === 'transport') return look.transports;
	return look.facilities;
}

/** The id of what `key` names on its page: a project's own id, or a record's name; none while it is not saved. */
export function recordIdOf(look: LookState, page: DatasetType, key: string) {
	if (page === 'projects') return key;
	return liveOf(look, page).find((record) => record.name === key)?.id;
}

// Every pin of what `key` names: one, or more when two devices pinned it at once.
function pinsOf(look: LookState, page: DatasetType, key: string) {
	const recordId = recordIdOf(look, page, key);
	return recordId ? look.pins.filter((pin) => pin.page === page && pin.recordId === recordId) : [];
}

/** Whether what `key` names (a project's id, or a record's name) is pinned. */
export function isPinned(look: LookState, page: DatasetType, key: string) {
	return pinsOf(look, page, key).length > 0;
}

/** Whether what `key` names can be pinned: it is saved, so it has an id. */
export function isPinnable(look: LookState, page: DatasetType, key: string) {
	return Boolean(recordIdOf(look, page, key));
}

/** Pins what `key` names at the top of the list, or unpins it when it is pinned already. */
export function togglePin(look: LookState, page: DatasetType, key: string, at = new Date()) {
	const pinned = pinsOf(look, page, key);
	if (pinned.length > 0) {
		look.pins = look.pins.filter((pin) => !pinned.includes(pin));
		return;
	}
	const recordId = recordIdOf(look, page, key);
	if (!recordId) return;
	look.pins = [{ id: crypto.randomUUID(), page, recordId, at: at.toISOString() }, ...look.pins];
}

/** The menu's Pinned list: newest pin first, each as the Recents list draws a row, what is in the Trash left out. */
export function pinnedOf(look: LookState): RecentType[] {
	const items: RecentType[] = [];
	const shown = new Set<string>();
	for (const pin of look.pins.toSorted((a, b) => b.at.localeCompare(a.at))) {
		const record = liveOf(look, pin.page).find((one) => one.id === pin.recordId);
		const key = `${pin.page}/${pin.recordId}`;
		if (!record || shown.has(key)) continue;
		shown.add(key);
		items.push({
			page: pin.page,
			// A record's name is its key on the screens, kept as it is; only a project, found by its id, may say Untitled.
			name: pin.page === 'projects' ? record.name.trim() || 'Untitled project' : record.name,
			note: `Pinned · ${agoOf(pin.at)}`,
			...(pin.page === 'projects' ? { id: pin.recordId } : {})
		});
	}
	return items;
}
