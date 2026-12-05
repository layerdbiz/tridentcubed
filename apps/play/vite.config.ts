import { globSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createAppConfig } from '@layerd/config-vite';
import { toLibrary } from './src/lib/render/render.library.ts';

// The UI library's own source, read when play is built (#584): its components become the Components section with
// nothing copied or written by hand. A dev server reads it once, as it starts.
const UI = resolve(import.meta.dirname, '../../packages/ui/src/lib');
const TIERS = 'components/{atoms,molecules,organisms}';

function read(patterns: string[]): Record<string, string> {
	const found: Record<string, string> = {};
	for (const file of globSync(patterns, { cwd: UI }).toSorted())
		found[file.replaceAll('\\', '/')] = readFileSync(resolve(UI, file), 'utf8');
	return found;
}

const library = toLibrary(
	read([`${TIERS}/**/*.svelte`]),
	read(['base/component.svelte.ts', `${TIERS}/**/*.ts`])
);

export default createAppConfig({
	root: import.meta.dirname,
	define: { __LIBRARY__: JSON.stringify(library) },
	test: { include: ['src/**/*.test.ts'] }
});
