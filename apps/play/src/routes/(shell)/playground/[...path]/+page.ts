import { error } from '@sveltejs/kit';
import { findEntry, playground } from '#lib';
import type { EntryGenerator, PageLoad } from './$types';

export const entries: EntryGenerator = () => playground.map((entry) => ({ path: entry.slug }));

export const load: PageLoad = ({ params }) => {
	const entry = findEntry('playground', params.path);
	if (!entry) error(404, 'No playground page here');
	return { entry };
};
