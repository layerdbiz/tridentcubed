import { error } from '@sveltejs/kit';
import { components, findEntry } from '#lib/app';
import type { EntryGenerator, PageLoad } from './$types';

// One page per component in the UI library, named by the folders the library keeps it in.
export const entries: EntryGenerator = () => components.map((entry) => ({ name: entry.slug }));

export const load: PageLoad = ({ params }) => {
	const entry = findEntry('component', params.name);
	if (!entry) error(404, 'No component here');
	return { entry };
};
