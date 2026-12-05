// Everything the shell lists, found from the files at build time (#342, #584). Vite copies each prototype's HTML file
// into the build untouched and hands back its address; the docs and playground pages are read from their route
// files' names alone; and the components are the UI library's own, read from its source when play is built
// (`__LIBRARY__`, written in by `vite.config.ts` with `lib/render/render.library.ts`), so a new library component is listed
// with nothing added here.
import type { ComponentInfoType } from '../render/render.library';
import {
	toComponents,
	toDocs,
	toEntries,
	toPlayground,
	type EntryType,
	type KindType
} from './catalog';

const prototypeFiles = import.meta.glob('/src/prototypes/**/*.html', {
	query: '?url',
	import: 'default',
	eager: true
}) as Record<string, string>;

const docsPages = import.meta.glob('/src/routes/(bare)/pages/*/+page.svelte');

const playgroundPages = import.meta.glob([
	'/src/routes/(play)/**/+page.svelte',
	'/src/routes/(mq)/**/+page.svelte'
]);

/** Every component in the UI library: its props, notes and stories. */
export const library: ComponentInfoType[] = __LIBRARY__;

export const docs = toDocs(Object.keys(docsPages));
export const prototypes = toEntries(prototypeFiles);
export const components = toComponents(library);
export const playground = toPlayground(Object.keys(playgroundPages));

export const SECTIONS: { kind: KindType; label: string; entries: EntryType[] }[] = [
	{ kind: 'docs', label: 'Docs', entries: docs },
	{ kind: 'prototype', label: 'Prototypes', entries: prototypes },
	{ kind: 'component', label: 'Components', entries: components },
	{ kind: 'playground', label: 'Playground', entries: playground }
];

export function findEntry(kind: KindType, slug: string): EntryType | undefined {
	return SECTIONS.find((section) => section.kind === kind)?.entries.find(
		(entry) => entry.slug === slug
	);
}

export function findComponent(slug: string): ComponentInfoType | undefined {
	return library.find((component) => component.slug === slug);
}
