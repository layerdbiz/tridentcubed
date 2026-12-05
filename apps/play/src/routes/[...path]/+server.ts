// Every prototype file on a page of its own, full screen, at a short address (Justin, 2026-12-01): /workflow is
// Workflow's Main, /workflow/next its Next, /workflow/a its idea A. The file is sent exactly as it is, built once
// into a plain page with no menu and no buttons: the link to send a client, which the Controls' Copy client link
// copies.
import { error } from '@sveltejs/kit';
import { playground, toPages } from '#lib';
import type { EntryGenerator, RequestHandler } from './$types';

const files = import.meta.glob('/src/prototypes/**/*.html', {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>;

/** The first folders of play's own pages: a short address starting with one would be hidden by that page. */
const TAKEN = [
	'prototype',
	'component',
	'playground',
	'library',
	'docs',
	'pages',
	'render',
	...playground.map((entry) => entry.options[0].page.split('/')[1])
];

const pages = toPages(files, TAKEN);

export const prerender = true;

export const entries: EntryGenerator = () =>
	[...pages.keys()].map((address) => ({ path: address.slice(1) }));

export const GET: RequestHandler = ({ params }) => {
	const page = pages.get(`/${params.path}`);
	if (page === undefined) error(404, 'No prototype here');
	return new Response(page, { headers: { 'content-type': 'text/html; charset=utf-8' } });
};
