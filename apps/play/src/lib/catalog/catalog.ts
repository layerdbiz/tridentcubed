// What play.tridentcubed.com shows (#342, #584). Four kinds, each found from the files alone, so adding one is adding
// a file and the menu follows the folders:
//   DOCS        the pages that explain play and the library's look, `src/routes/(bare)/pages/<name>`;
//   PROTOTYPE   a big app section with its versions, `src/prototypes/<topic>/<version>.html`, written by hand;
//   COMPONENT   every component in the UI library, read from the library itself (`lib/render/render.library.ts`);
//   PLAYGROUND  Justin's own test pages, the play app's Svelte pages (`src/routes/(play)` and `(mq)`).
// Each opens in the same shell, and each prototype file also opens on its own at a short address (`/workflow`,
// `/workflow/next`), the link to send a client.
//
// A prototype's files are its versions, the way the branches work (Justin, 2026-12-01): `main.html` is the one agreed
// on, `next.html` the agreed change being made, and `a.html`, `b.html`, `c.html`… ideas to try that may not be wanted.
// An idea becomes Next, and Next becomes Main, only on his word.
import type { ComponentInfoType } from '../render/render.library';

/** The four kinds the menu lists, and an address typed into the menu's box (`menu.address.ts`). */
export type KindType = 'docs' | 'prototype' | 'component' | 'playground' | 'address';

/** One thing an entry can show: a prototype's version, a component's story, or the page itself. */
export type OptionType = {
	slug: string;
	label: string;
	/** The address the shell's frames load. */
	url: string;
	/** The same thing on a page of its own, with nothing of play around it: the link to send. */
	page: string;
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
const PROTOTYPE = /^\/src\/prototypes\/((?:[a-z0-9-]+\/)*)([a-z0-9-]+)\.html$/;

/** A prototype's versions, in the order they are listed; any letter after these. */
const VERSIONS = ['main', 'next'];
const VERSION = /^(main|next|[a-z])$/;

const PLAYGROUND_PAGE = /^\/src\/routes\/\((play|mq)\)\/(.+)\/\+page\.svelte$/;
const DOCS_PAGE = /^\/src\/routes\/\(bare\)\/pages\/([a-z0-9-]+)\/\+page\.svelte$/;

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
				`${path}: a prototype's files are its versions, main.html, next.html or one letter (a.html, b.html…); see apps/play/AGENTS.md`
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
		entry.options.push({ slug: option, label: toLabel(option), url, page: toPage(slug, option) });
		byTopic.set(slug, entry);
	}

	const entries = [...byTopic.values()].toSorted((a, b) => a.slug.localeCompare(b.slug));
	for (const entry of entries) entry.options.sort(byVersion);
	return entries;
}

/**
 * Every prototype file at its short address, for the page that sends each one as it is. `files` is each file's text
 * by its path. Two files may not share an address, and none may start with a folder that one of play's own pages
 * starts with (`taken`), or that page would hide it: either stops the build.
 */
export function toPages(files: Record<string, string>, taken: string[]): Map<string, string> {
	const pages = new Map<string, string>();

	for (const entry of toEntries(files)) {
		for (const option of entry.options) {
			if (taken.includes(option.page.split('/')[1]))
				throw new Error(`${option.page} starts like one of play's own pages; rename the prototype`);
			if (pages.has(option.page)) throw new Error(`Two files want ${option.page}; rename one`);
			pages.set(option.page, option.url);
		}
	}

	return pages;
}

/** The short address of a topic's file: the topic itself for Main, the topic and the file's name otherwise. */
function toPage(slug: string, option: string): string {
	return option === 'main' ? `/${slug}` : `/${slug}/${option}`;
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
			options: [{ slug: 'main', label: 'All', url, page: url }]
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
				const url = `/render#c=${component.slug}&story=${story.slug}`;
				return { slug: story.slug, label: story.label, url, page: url };
			})
		};
	});

	return [...all, ...each];
}

/** Justin's own test pages, from the route files, each with one option: the page itself. */
export function toPlayground(routeFiles: string[]): EntryType[] {
	const entries: EntryType[] = [];

	for (const file of routeFiles) {
		const match = PLAYGROUND_PAGE.exec(file);
		if (!match || match[2].includes('[')) continue;

		const [, group, slug] = match;
		const words = slug.split('/').map(toLabel);
		const label = group === 'mq' ? `MQ ${words.join(' ')}` : words.join(': ');
		entries.push({
			kind: 'playground',
			slug,
			label,
			path: group === 'mq' ? ['mq', ...slug.split('/')] : slug.split('/'),
			href: `/playground/${slug}`,
			options: [{ slug: 'main', label: 'Main', url: `/${slug}`, page: `/${slug}` }]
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
			options: [{ slug: 'main', label: 'Main', url: `/pages/${slug}`, page: `/pages/${slug}` }]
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
