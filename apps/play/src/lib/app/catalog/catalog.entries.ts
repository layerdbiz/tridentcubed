// Everything the shell lists, found from the files at build time (#342, #584, #668). Vite copies each HTML
// prototype into the build untouched and hands back its address; the docs and demo pages are read from their route
// files' names alone; and the components are the UI library's own, as the Svelte prototypes are Play's, both read
// from their files when play is built (`__LIBRARY__` and `__PROTOTYPES__`, written in by `vite.config.ts` with
// `@layerd/tools`), so a new one is listed with nothing added here.
import type { ComponentInfoType } from '@layerd/tools/files.component';
import {
	FRAME,
	toComponents,
	toDemos,
	toDocs,
	toEntries,
	toPieces,
	type EntryType,
	type KindType
} from './catalog';

const prototypeFiles = import.meta.glob('/src/lib/prototypes/+html/**/*.html', {
	query: '?url',
	import: 'default',
	eager: true
}) as Record<string, string>;

const docsPages = import.meta.glob('/src/routes/\\(app\\)/docs/*/+page.svelte');

const demoPages = import.meta.glob('/src/routes/\\(app\\)/demos/**/+page.svelte');

/** Every component in the UI library: its props, notes and stories. */
export const library: ComponentInfoType[] = __LIBRARY__;
/** Every Svelte file in Play's `lib/prototypes`, read the same way, its place starting `prototypes/`. */
export const pieces: ComponentInfoType[] = __PROTOTYPES__;

export const docs = toDocs(Object.keys(docsPages));
export const prototypes = [...toPieces(pieces), ...toEntries(prototypeFiles)].toSorted((a, b) =>
	a.slug.localeCompare(b.slug)
);
export const components = toComponents(library);
export const demos = toDemos(Object.keys(demoPages));

export const SECTIONS: { kind: KindType; label: string; entries: EntryType[] }[] = [
	{ kind: 'docs', label: 'Docs', entries: docs },
	{ kind: 'prototype', label: 'Prototypes', entries: prototypes },
	{ kind: 'component', label: 'Components', entries: components },
	{ kind: 'demo', label: 'Demos', entries: demos }
];

export function findEntry(kind: KindType, slug: string): EntryType | undefined {
	return SECTIONS.find((section) => section.kind === kind)?.entries.find(
		(entry) => entry.slug === slug
	);
}

/**
 * The docs page or demo at an address, which the (app) layout shows in Play around its own frame: by Play's address
 * for it (`/docs/colors`, `/demos/grid`), or the address its frame loads without `?frame=on` (`/docs/welcome`).
 */
export function findFramed(path: string): EntryType | undefined {
	const at = path.length > 1 ? path.replace(/\/$/, '') : path;
	return [...docs, ...demos].find(
		(entry) => entry.href === at || entry.options[0]?.url === `${at}?${FRAME}`
	);
}

/** A library component, or a Svelte prototype by its place starting `prototypes/`. */
export function findComponent(slug: string): ComponentInfoType | undefined {
	return (
		library.find((component) => component.slug === slug) ??
		pieces.find((piece) => piece.slug === slug)
	);
}
