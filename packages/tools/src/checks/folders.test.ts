import { describe, expect, test } from 'vite-plus/test';
import { toFolderProblem } from './folders.ts';

describe('toFolderProblem', () => {
	test('lets a piece named for its place through', () => {
		expect(toFolderProblem('shell/shell-app.svelte')).toBeUndefined();
		expect(toFolderProblem('shell/shell.svelte')).toBeUndefined();
		expect(toFolderProblem('menu/menu.tree.svelte')).toBeUndefined();
		expect(toFolderProblem('report/pages/report-cover.svelte')).toBeUndefined();
	});

	test('stops a piece in a place folder with a bare name', () => {
		expect(toFolderProblem('shell/board.svelte')).toMatch(/shell-board\.svelte/);
		expect(toFolderProblem('releases/whats-new.svelte')).toMatch(/releases-whats-new\.svelte/);
		// A name that only begins with the place's letters is not named for it.
		expect(toFolderProblem('menu/menubar.svelte')).toBeDefined();
	});

	test('stops a piece loose in lib', () => {
		expect(toFolderProblem('HomePage.svelte')).toMatch(/loose/);
		expect(toFolderProblem('utils.ts')).toMatch(/loose/);
	});

	test('lets the generated barrel and any non-Svelte file in a place through', () => {
		expect(toFolderProblem('index.ts')).toBeUndefined();
		expect(toFolderProblem('server/db/schema.ts')).toBeUndefined();
	});

	test('lets a component in its tier and own folder through', () => {
		expect(toFolderProblem('components/atoms/list/list.svelte')).toBeUndefined();
		expect(toFolderProblem('components/molecules/nav/nav-item.svelte')).toBeUndefined();
		expect(toFolderProblem('components/molecules/loading-screen/loading-screen.svelte')).toBeUndefined();
	});

	test('stops a component outside a tier, outside its own folder or named for another', () => {
		expect(toFolderProblem('components/example.svelte')).toMatch(/atoms\|molecules\|organisms/);
		expect(toFolderProblem('components/nav/nav.svelte')).toMatch(/atoms\|molecules\|organisms/);
		expect(toFolderProblem('components/atoms/list.svelte')).toBeDefined();
		expect(toFolderProblem('components/atoms/list/row.svelte')).toBeDefined();
	});
});
