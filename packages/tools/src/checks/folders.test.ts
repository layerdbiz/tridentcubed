import { describe, expect, test } from 'vite-plus/test';
import { isPrototypeImport, toFolderProblem } from './folders.ts';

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

	// A split lib (#668; Justin, 2026-12-05): lib/app, lib/components and lib/prototypes, nothing else.
	test('in a split lib, lets the three folders and their barrels through', () => {
		expect(toFolderProblem('app/index.ts', true)).toBeUndefined();
		expect(toFolderProblem('app/board/board.svelte', true)).toBeUndefined();
		expect(toFolderProblem('components/organisms/app-bar/app-bar-group.svelte', true)).toBeUndefined();
		expect(toFolderProblem('prototypes/components/organisms/app-bar/app-bar-a.svelte', true)).toBeUndefined();
		expect(toFolderProblem('prototypes/pages/permissions/permissions-b.svelte', true)).toBeUndefined();
		expect(toFolderProblem('prototypes/+html/workflow/main.html', true)).toBeUndefined();
	});

	test('in a split lib, stops anything else', () => {
		expect(toFolderProblem('board/board.svelte', true)).toMatch(/lib\/app\/<place>/);
		expect(toFolderProblem('app/board.svelte', true)).toMatch(/loose in lib\/app/);
		expect(toFolderProblem('app/shell/board.svelte', true)).toMatch(/shell-board\.svelte/);
		expect(toFolderProblem('prototypes/components/organisms/app-bar/bar-a.svelte', true)).toMatch(/letter/);
		expect(toFolderProblem('prototypes/app-bar/app-bar-a.svelte', true)).toMatch(/components, pages or \+html/);
	});
});

describe('isPrototypeImport', () => {
	test('finds a prototype brought in through the barrel or by its path', () => {
		expect(isPrototypeImport("import { AppBarA } from '#lib/prototypes';")).toBe(true);
		expect(isPrototypeImport("import Bar from '../../prototypes/components/organisms/app-bar/app-bar.svelte';")).toBe(true);
		expect(isPrototypeImport("import Bar from '$lib/prototypes/components/x.svelte';")).toBe(true);
		expect(isPrototypeImport("import Bar from '/src/lib/prototypes/components/x.svelte';")).toBe(true);
	});

	test('leaves the real pieces and a glob that only lists the prototypes alone', () => {
		expect(isPrototypeImport("import { AppBar } from '#lib/components';")).toBe(false);
		expect(isPrototypeImport("const files = import.meta.glob('/src/lib/prototypes/components/**/*.svelte');")).toBe(false);
	});
});
