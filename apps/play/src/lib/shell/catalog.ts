// What play.tridentcubed.com shows (#342). Three kinds, each found from the files alone, so adding one is adding a
// file and the menu follows the folders: a PROTOTYPE is a big app section with several options,
// `src/prototypes/<topic>/<option>.html`; a COMPONENT is one piece with its variants,
// `src/components/<name>/<variant>.html`; the LIBRARY is the play app's own Svelte pages from before the shell
// (`src/routes/(play)` and `(mq)`). Topics may sit in folders of their own (`src/prototypes/report/cover/main.html`),
// and a file on its own (`src/prototypes/menus.html`) is a topic with one option. Each opens in the same shell, and
// each file also opens on its own at a short address (`/workflow`, `/workflow/next`, `/button/pill`).
//
// A prototype's files are its versions, the way the branches work (Justin, 2026-12-01): `main.html` is the one agreed
// on, `next.html` the agreed change being made, and `a.html`, `b.html`, `c.html`… ideas to try that may not be wanted.
// An idea becomes Next, and Next becomes Main, only on his word. A component's files are its variants, named freely.

export type KindType = 'prototype' | 'component' | 'library';

/** One HTML file: a prototype's version or a component's variant. */
export type OptionType = {
	slug: string;
	label: string;
	/** What the glob gave for the file: where the build put it, for the shell's devices. */
	url: string;
	/** The file on a page of its own, full screen: `/workflow`, `/workflow/next`, `/button/pill`. */
	page: string;
};

export type EntryType = {
	kind: KindType;
	/** Its folders from the section's root, joined by slashes: `kit`, `report/cover`. */
	slug: string;
	label: string;
	/** Where the menu lists it: its folders, outermost first. */
	path: string[];
	/** The shell page that shows it. */
	href: string;
	options: OptionType[];
};

// Folder and file names are lowercase words joined by hyphens (the repo's naming rule), which is also what lets an
// address carry them; any other name is not listed.
const FOLDER: Record<'prototype' | 'component', RegExp> = {
	prototype: /^\/src\/prototypes\/((?:[a-z0-9-]+\/)*)([a-z0-9-]+)\.html$/,
	component: /^\/src\/components\/((?:[a-z0-9-]+\/)*)([a-z0-9-]+)\.html$/
};

/** A prototype's versions, in the order they are listed; any letter after these. */
const VERSIONS = ['main', 'next'];
const VERSION = /^(main|next|[a-z])$/;

const LIBRARY_PAGE = /^\/src\/routes\/\((play|mq)\)\/(.+)\/\+page\.svelte$/;

/** Words kept in capitals when a slug is read out. */
const SHORT_NAMES = new Set(['mq', 'ssr', 'crud', 'ui', 'pdf', 'ai']);

/** The files a folder glob found (path to served address), as one entry per topic folder. */
export function toEntries(
	found: Record<string, string>,
	kind: 'prototype' | 'component'
): EntryType[] {
	const byTopic = new Map<string, EntryType>();

	for (const [path, url] of Object.entries(found)) {
		const match = FOLDER[kind].exec(path);
		if (!match) continue;

		// A file in a folder is one of that folder's options; a file on its own is a topic with one option, Main.
		const [, folders, file] = match;
		const slug = folders ? folders.slice(0, -1) : file;
		const option = folders ? file : 'main';
		if (kind === 'prototype' && !VERSION.test(option))
			throw new Error(
				`${path}: a prototype's files are its versions, main.html, next.html or one letter (a.html, b.html…); see apps/play/AGENTS.md`
			);
		const parts = slug.split('/');
		const entry = byTopic.get(slug) ?? {
			kind,
			slug,
			label: parts.map(toLabel).join(': '),
			path: parts,
			href: `/${kind}/${slug}`,
			options: []
		};
		entry.options.push({ slug: option, label: toLabel(option), url, page: toPage(slug, option) });
		byTopic.set(slug, entry);
	}

	const entries = [...byTopic.values()].toSorted((a, b) => a.slug.localeCompare(b.slug));
	for (const entry of entries) entry.options.sort(byVersion);
	return entries;
}

/**
 * Every prototype and component file at its short address, for the page that sends each one as it is. `files` is the
 * glob of both folders, each file's text by its path. Two files may not share an address, and none may start with a
 * folder that one of play's own pages starts with (`taken`), or that page would hide it: either stops the build.
 */
export function toPages(files: Record<string, string>, taken: string[]): Map<string, string> {
	const pages = new Map<string, string>();

	for (const kind of ['prototype', 'component'] as const) {
		for (const entry of toEntries(files, kind)) {
			for (const option of entry.options) {
				if (taken.includes(option.page.split('/')[1]))
					throw new Error(`${option.page} starts like one of play's own pages; rename the ${kind}`);
				if (pages.has(option.page)) throw new Error(`Two files want ${option.page}; rename one`);
				pages.set(option.page, option.url);
			}
		}
	}

	return pages;
}

/** The short address of a topic's file: the topic itself for Main, the topic and the file's name otherwise. */
function toPage(slug: string, option: string): string {
	return option === 'main' ? `/${slug}` : `/${slug}/${option}`;
}

/** The play app's own pages, from the route files, each with one option: the page itself. */
export function toLibrary(routeFiles: string[]): EntryType[] {
	const entries: EntryType[] = [];

	for (const file of routeFiles) {
		const match = LIBRARY_PAGE.exec(file);
		if (!match || match[2].includes('[')) continue;

		const [, group, slug] = match;
		const words = slug.split('/').map(toLabel);
		const label = group === 'mq' ? `MQ ${words.join(' ')}` : words.join(': ');
		entries.push({
			kind: 'library',
			slug,
			label,
			path: group === 'mq' ? ['mq', ...slug.split('/')] : slug.split('/'),
			href: `/library/${slug}`,
			options: [{ slug: 'main', label: 'Main', url: `/${slug}`, page: `/${slug}` }]
		});
	}

	return entries.toSorted((a, b) => a.slug.localeCompare(b.slug));
}

/** `side-menu` reads Side Menu, `crud-vanilla` reads CRUD Vanilla. */
export function toLabel(slug: string): string {
	return slug
		.split('-')
		.map((word) =>
			SHORT_NAMES.has(word) ? word.toUpperCase() : word.charAt(0).toUpperCase() + word.slice(1)
		)
		.join(' ');
}

/** Main, then Next, then the rest by name: a prototype's ideas A, B, C…, or a component's variants. */
function byVersion(a: OptionType, b: OptionType): number {
	const [first, second] = [a, b].map((option) => {
		const index = VERSIONS.indexOf(option.slug);
		return index === -1 ? VERSIONS.length : index;
	});
	return first - second || a.slug.localeCompare(b.slug);
}
