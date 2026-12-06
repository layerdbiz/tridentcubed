// The app's two states are made once, by this layout (#460, #497): the rows state (the copy of the rows, who is signed
// in and the sync loop) and the look state (where the User is). Every piece inside reads them (`getRows()`,
// `getLook()`); none makes its own, or two screens would edit two copies and only one would be saved. This reads the
// app's source for any other place that makes or sets one.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vite-plus/test';

const SOURCE = join(import.meta.dirname, '../..');
const LAYOUT = 'routes/(app)/+layout.svelte';
// Where each state and its test helper (`withRows`, `withLook`) are written.
const HOMES = ['lib/app/rows/rows.state.svelte.ts', 'lib/app/look/look.state.svelte.ts'];
const MAKES = ['new RowsState(', 'setRows(', 'new LookState(', 'setLook(', 'new SyncLoop('];

function listSourceFiles(folder: string): string[] {
	return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
		const path = join(folder, entry.name);
		if (entry.isDirectory()) return listSourceFiles(path);
		const isSource = /\.(ts|js|svelte)$/.test(entry.name) && !entry.name.endsWith('.test.ts');
		return isSource ? [path] : [];
	});
}

// The code of a file without its comments, which may name a state's maker in passing.
function toCode(text: string) {
	return text
		.replace(/\/\*[\s\S]*?\*\//g, '')
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/^\s*\/\/.*$/gm, '');
}

function makersIn(text: string) {
	const code = toCode(text);
	return MAKES.filter((make) => code.includes(make));
}

describe('the app’s layout', () => {
	it('makes the rows state and the look state, and hands the look state the rows', () => {
		const layout = readFileSync(join(SOURCE, LAYOUT), 'utf8');

		expect(makersIn(layout)).toEqual(['new RowsState(', 'setRows(', 'new LookState(', 'setLook(']);
		expect(toCode(layout)).toContain('new LookState(rows)');
	});

	it('hands the rows state the screen’s two answers: what to tell the User, and a project that left', () => {
		const layout = toCode(readFileSync(join(SOURCE, LAYOUT), 'utf8'));

		expect(layout).toContain('say: (message) => look.say(message)');
		expect(layout).toContain('onlose: (projects) => look.lose(projects)');
	});

	it('is the only place that makes one: every other piece reads them', () => {
		const others = listSourceFiles(SOURCE)
			.map((path) => ({
				file: relative(SOURCE, path).replaceAll('\\', '/'),
				makes: makersIn(readFileSync(path, 'utf8'))
			}))
			.filter(({ file, makes }) => makes.length > 0 && file !== LAYOUT && !HOMES.includes(file));

		expect(others).toEqual([]);
	});
});
