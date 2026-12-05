// The shell's menu (#342, #584) as a tree of the folders and files on play, built from what was found, so a new folder
// or file shows in the menu with nothing else to change. Everything is a folder (Justin, 2026-12-02): a topic is a
// folder holding its files, Main at least, and a press on its name opens Main. Each file has two ways in: the normal
// view, where it fills the page, and the same file on the devices.
import { toLabel, type EntryType } from '../catalog/catalog';

export type TreeFileType = {
	key: string;
	label: string;
	/** The shell page that shows it, and which of its options this file is. */
	page: string;
	option: string;
	/** Opens it in the normal view: the page fills the screen. */
	href: string;
	/** Opens it on the devices. */
	devices: string;
	/** The same thing on a page of its own, with nothing of play around it. */
	alone: string;
};

export type TreeType = {
	key: string;
	label: string;
	/** A topic's files, Main first; empty for a folder that only holds other folders. */
	files: TreeFileType[];
	/** The file a press on the folder's name opens: its first, Main. A search may hide it from `files`. */
	main: TreeFileType | null;
	children: TreeType[];
	/** How many pages lie under it, in every folder below: the number beside a folder that holds folders. */
	count: number;
	/** A page with nothing to choose between (the docs): listed as one row, not as a folder. */
	isPage: boolean;
};

/** The address that opens one option of a shell page: `s=none` is the normal view, `s=on` the devices. */
export function toLink(page: string, option: string, screens: 'none' | 'on'): string {
	return `${page}#v=${option}&s=${screens}`;
}

export function toTree(entries: EntryType[]): TreeType[] {
	const root: TreeType = {
		key: '',
		label: '',
		files: [],
		main: null,
		children: [],
		count: 0,
		isPage: false
	};

	for (const entry of entries) {
		let node = root;
		for (const [index, part] of entry.path.entries()) {
			const key = `${entry.kind}:${entry.path.slice(0, index + 1).join('/')}`;
			let child = node.children.find((each) => each.key === key);
			if (!child) {
				child = {
					key,
					label: toLabel(part),
					files: [],
					main: null,
					children: [],
					count: 0,
					isPage: false
				};
				node.children.push(child);
			}
			node = child;
		}
		node.isPage = entry.kind === 'docs';
		node.files = entry.options.map((option) => ({
			key: `${entry.href}#${option.slug}`,
			label: option.label,
			page: entry.href,
			option: option.slug,
			href: toLink(entry.href, option.slug, 'none'),
			devices: toLink(entry.href, option.slug, 'on'),
			alone: option.page
		}));
		node.main = node.files[0] ?? null;
	}

	// The docs keep the order they are read in; everything else is by name.
	if (!entries.every((entry) => entry.kind === 'docs')) sort(root);
	count(root);
	return root.children;
}

/** The tree with only what `query` names: a folder that matches keeps everything in it. */
export function toFound(tree: TreeType[], query: string): TreeType[] {
	const words = query.trim().toLowerCase();
	if (!words) return tree;

	const found: TreeType[] = [];
	for (const node of tree) {
		if (node.label.toLowerCase().includes(words)) {
			found.push(node);
			continue;
		}
		const files = node.isPage
			? []
			: node.files.filter((file) => file.label.toLowerCase().includes(words));
		const children = toFound(node.children, words);
		if (files.length || children.length) found.push({ ...node, files, children });
	}
	return found;
}

/** The folders on the way down to a shell page, so the menu can open them: the keys of each, outermost first. */
export function toTrail(tree: TreeType[], page: string): string[] {
	for (const node of tree) {
		if (node.main?.page === page) return [node.key];
		const below = toTrail(node.children, page);
		if (below.length) return [node.key, ...below];
	}
	return [];
}

/** Counts the pages under each folder, itself left out, and returns how many it found with it. */
function count(node: TreeType): number {
	node.count = 0;
	for (const child of node.children) node.count += count(child);
	return node.count + (node.main ? 1 : 0);
}

/**
 * The files a folder lists under its name. One that holds other folders and has a single page of its own (Atoms,
 * which shows every atom) lists none: a press on its name already opens that page.
 */
export function toRows(node: TreeType): TreeFileType[] {
	return node.children.length && node.files.length === 1 ? [] : node.files;
}

function sort(node: TreeType) {
	node.children.sort((a, b) => a.label.localeCompare(b.label));
	for (const child of node.children) sort(child);
}
