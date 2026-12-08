import { resolve } from 'node:path';
import { createAppConfig } from '@layerd/config-vite';
import { readFiles } from '@layerd/tools/files';

// The UI library's own components, read when play is built (#584): they become the Components section with nothing
// copied or written by hand. Play's Svelte prototypes are read the same way (#668), each given its place under
// `prototypes/` so it never meets the library piece or the real one it copies. A dev server reads them once, as it
// starts.
const TIERS = ['atoms', 'molecules', 'organisms'];

const library = await readFiles(
	resolve(import.meta.dirname, '../../packages/ui/src/lib/components'),
	{
		folders: TIERS,
		type: 'svelte',
		as: 'component',
		with: ['../base/component.svelte.ts']
	}
);
const prototypes = (
	await readFiles(resolve(import.meta.dirname, 'src/lib/prototypes/components'), {
		folders: TIERS,
		type: 'svelte',
		as: 'component',
		// A prototype builds on the same base component, so it gets the same words and look in its Props and Story.
		with: ['../../../../../../packages/ui/src/lib/base/component.svelte.ts']
	})
).map((piece) => ({
	...piece,
	slug: `prototypes/${piece.slug}`,
	file: `prototypes/${piece.file}`
}));

export default createAppConfig({
	root: import.meta.dirname,
	define: { __LIBRARY__: JSON.stringify(library), __PROTOTYPES__: JSON.stringify(prototypes) },
	test: { include: ['src/**/*.test.ts'] }
});
