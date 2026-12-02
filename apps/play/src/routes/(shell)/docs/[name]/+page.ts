import { error } from '@sveltejs/kit';
import { docs, findEntry } from '#lib';
import type { EntryGenerator, PageLoad } from './$types';

// Welcome is play's first page, at `/`; the other docs open here.
export const entries: EntryGenerator = () =>
	docs.filter((entry) => entry.href !== '/').map((entry) => ({ name: entry.slug }));

export const load: PageLoad = ({ params }) => {
	const entry = findEntry('docs', params.name);
	if (!entry) error(404, 'No page here');
	return { entry };
};
