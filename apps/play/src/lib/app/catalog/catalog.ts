// What play.tridentcubed.com shows (#342, #584, #668). Four kinds, each found from the files alone, so adding one is
// adding a file and the menu follows the folders:
//   DOCS        the pages that explain play and the library's look, `src/routes/(app)/docs/<name>`;
//   PROTOTYPE   an idea with its versions: a lettered copy of a real piece in `src/lib/prototypes/` (Justin,
//               2026-12-05: `app-bar.svelte` is Main, `app-bar-a.svelte` idea A), or a hand-written HTML file in
//               `src/lib/prototypes/+html/<topic>/<version>.html` until it becomes Svelte;
//   COMPONENT   every component in the UI library, read from the library itself (`@layerd/tools`);
//   DEMO        Justin's own test pages, `src/routes/(app)/demos/<name>`, each a real route he may do anything in.
// Each opens in the same shell, at an address that says the view and version in words (Justin, 2026-12-05):
// `/prototype/workflow?view=standalone&version=next` is Workflow's Next alone, the link to send a client. A docs page
// or a demo is Play's page and the page it frames at once: its frame loads the same address with `?frame=on`, which
// draws only the page (`(app)/+layout.svelte`).
//
// A prototype's files are its versions, the way the branches work (Justin, 2026-12-01): Main is the one agreed on,
// Next the agreed change being made, and A, B, C… ideas to try that may not be wanted; A1, A2… are versions of idea A,
// each trying a change to it (Justin, 2026-12-05), whatever part of it they change. An idea becomes Next, and Next
// becomes Main, only on his word; a Svelte idea that wins replaces the real piece it copies.
import type { ComponentInfoType } from '@layerd/tools/files.component';

/** The four kinds the menu lists, and an address typed into the menu's box (`menu.address.ts`). */
export type KindType = 'docs' | 'prototype' | 'component' | 'demo' | 'address';

/** One thing an entry can show: a prototype's version, a component's story, or the page itself. */
export type OptionType = {
	slug: string;
	label: string;
	/** The address the shell's frames load. */
	url: string;
};

export type EntryType = {
	kind: KindType;
	/** Its folders from the section's root, joined by slashes: `kit`, `report/cover`, `atoms/button`. */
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
const PROTOTYPE = /^\/src\/lib\/prototypes\/\+html\/((?:[a-z0-9-]+\/)*)([a-z0-9-]+)\.html$/;

/** A prototype's versions, in the order they are listed; any letter after these. */
const VERSIONS = ['main', 'next'];
/** Main, Next, an idea's letter, or a letter and a number: a version of that idea (Justin, 2026-12-05: A1, A2). */
const VERSION = /^(main|next|[a-z][0-9]*)$/;

const DEMO_PAGE = /^\/src\/routes\/\(app\)\/demos\/(.+)\/\+page\.svelte$/;
const DOCS_PAGE = /^\/src\/routes\/\(app\)\/docs\/([a-z0-9-]+)\/\+page\.svelte$/;

/** The word on a page's address that draws only the page, with nothing of Play around it: its frame's address. */
export const FRAME = 'frame=on';

/** The docs in the order they are read; any other page after these, by name. */
const DOCS_ORDER = ['welcome', 'colors', 'typography'];

/** Words kept in capitals when a slug is read out. */
const SHORT_NAMES = new Set(['mq', 'ssr', 'crud', 'ui', 'pdf', 'ai']);

/** The prototype files a glob found (path to served address), as one entry per topic folder. */
export function toEntries(found: Record<string, string>): EntryType[] {
	const byTopic = new Map<string, EntryType>();

	for (const [path, url] of Object.entries(found)) {
		const match = PROTOTYPE.exec(path);
		if (!match) continue;

		// A file in a folder is one of that folder's versions; a file on its own is a topic with only Main.
		const [, folders, file] = match;
		const slug = folders ? folders.slice(0, -1) : file;
		const option = folders ? file : 'main';
		if (!VERSION.test(option))
			throw new Error(
				`${path}: a prototype's files are its versions, main.html, next.html, one letter (a.html, b.html…) or a letter and a number (a1.html); see apps/play/AGENTS.md`
			);
		const parts = slug.split('/');
		const entry = byTopic.get(slug) ?? {
			kind: 'prototype',
			slug,
			label: parts.map(toLabel).join(': '),
			path: parts,
			href: `/prototype/${slug}`,
			options: []
		};
		entry.options.push({ slug: option, label: toLabel(option), url });
		byTopic.set(slug, entry);
	}

	const entries = [...byTopic.values()].toSorted((a, b) => a.slug.localeCompare(b.slug));
	for (const entry of entries) entry.options.sort(byVersion);
	return entries;
}

/**
 * The Svelte prototypes (#668): each folder of `lib/prototypes/components/<tier>/<name>/` is one entry named for the
 * real piece it copies, `<name>.svelte` its Main and `<name>-<letter>.svelte` its ideas. Any other file there
 * (`app-bar-group.svelte`) is a part a version uses, not a version. Each is drawn by `/render`, like a library piece.
 */
export function toPieces(pieces: ComponentInfoType[]): EntryType[] {
	const byName = new Map<string, EntryType>();

	for (const piece of pieces) {
		const [, , name, file = name] = piece.slug.split('/');
		const version = file === name ? 'main' : file.slice(name.length + 1);
		if (!file.startsWith(name) || !VERSION.test(version)) continue;
		const entry = byName.get(name) ?? {
			kind: 'prototype',
			slug: name,
			label: toLabel(name),
			path: [name],
			href: `/prototype/${name}`,
			options: []
		};
		entry.options.push({ slug: version, label: toLabel(version), url: `/render#c=${piece.slug}` });
		byName.set(name, entry);
	}

	const entries = [...byName.values()];
	for (const entry of entries) entry.options.sort(byVersion);
	return entries;
}

/**
 * The library's components, each in the folders the library keeps it in (`atoms/button`), with one option per story:
 * Main, then one for each prop that takes a short list of values. The frame that draws one is `/render`, told which
 * component and story in its address. Each first folder (Atoms, Molecules, Organisms) is a page too: every component
 * in it, drawn at once.
 */
export function toComponents(library: ComponentInfoType[]): EntryType[] {
	const tiers = [...new Set(library.map((component) => component.slug.split('/')[0]))];
	const all: EntryType[] = tiers.map((tier) => {
		const url = `/render#all=${tier}`;
		return {
			kind: 'component',
			slug: tier,
			label: toLabel(tier),
			path: [tier],
			href: `/component/${tier}`,
			options: [{ slug: 'main', label: 'All', url }]
		};
	});

	const each: EntryType[] = library.map((component) => {
		const path = component.slug.split('/');
		return {
			kind: 'component',
			slug: component.slug,
			label: toLabel(path.at(-1) ?? component.slug),
			path,
			href: `/component/${component.slug}`,
			options: component.stories.map((story) => {
				return {
					slug: story.slug,
					label: story.label,
					url: `/render#c=${component.slug}&story=${story.slug}`
				};
			})
		};
	});

	return [...all, ...each];
}

/** Justin's own test pages, from the route files under `demos/`, each with one option: the page itself. */
export function toDemos(routeFiles: string[]): EntryType[] {
	const entries: EntryType[] = [];

	for (const file of routeFiles) {
		const match = DEMO_PAGE.exec(file);
		if (!match || match[1].includes('[')) continue;

		const slug = match[1];
		const path = slug.split('/');
		entries.push({
			kind: 'demo',
			slug,
			label: path.map(toLabel).join(': '),
			path,
			href: `/demos/${slug}`,
			options: [{ slug: 'main', label: 'Main', url: `/demos/${slug}?${FRAME}` }]
		});
	}

	return entries.toSorted((a, b) => a.slug.localeCompare(b.slug));
}

/** The pages that explain play, from their route files. Welcome is play's first page, at `/`. */
export function toDocs(routeFiles: string[]): EntryType[] {
	const entries: EntryType[] = [];

	for (const file of routeFiles) {
		const match = DOCS_PAGE.exec(file);
		if (!match) continue;

		const slug = match[1];
		entries.push({
			kind: 'docs',
			slug,
			label: toLabel(slug),
			path: [slug],
			href: slug === 'welcome' ? '/' : `/docs/${slug}`,
			options: [{ slug: 'main', label: 'Main', url: `/docs/${slug}?${FRAME}` }]
		});
	}

	return entries.toSorted(
		(a, b) => toRank(a.slug) - toRank(b.slug) || a.slug.localeCompare(b.slug)
	);
}

function toRank(slug: string): number {
	const rank = DOCS_ORDER.indexOf(slug);
	return rank === -1 ? DOCS_ORDER.length : rank;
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

/** Main, then Next, then the rest by name: a prototype's ideas A, B, C…. */
function byVersion(a: OptionType, b: OptionType): number {
	const [first, second] = [a, b].map((option) => {
		const index = VERSIONS.indexOf(option.slug);
		return index === -1 ? VERSIONS.length : index;
	});
	return first - second || a.slug.localeCompare(b.slug);
}
