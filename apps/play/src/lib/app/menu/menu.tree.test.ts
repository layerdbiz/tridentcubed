import { describe, expect, test } from 'vite-plus/test';
import type { EntryType, KindType } from '../catalog/catalog';
import { toFound, toLink, toRows, toTrail, toTree } from './menu.tree';

function entry(
	path: string[],
	options: string[] = ['main'],
	kind: KindType = 'prototype'
): EntryType {
	const slug = path.join('/');
	return {
		kind,
		slug,
		label: slug,
		path,
		href: `/${kind}/${slug}`,
		options: options.map((option) => ({
			slug: option,
			label: option.toUpperCase(),
			url: `/${option}.html`
		}))
	};
}

describe('toLink', () => {
	test('one option of a shell page in a view, said in words', () => {
		expect(toLink('/prototype/menus', 'a', 'page')).toBe('/prototype/menus?view=page&version=a');
		expect(toLink('/prototype/menus', 'a', 'screens')).toBe(
			'/prototype/menus?view=screens&version=a'
		);
		expect(toLink('/site?url=x', 'main', 'standalone')).toBe(
			'/site?url=x&view=standalone&version=main'
		);
	});
});

describe('toTree', () => {
	test('follows the folders: every topic is a folder listing its files, Main first', () => {
		const tree = toTree([
			entry(['menus'], ['main', 'grid']),
			entry(['report', 'cover']),
			entry(['kit'])
		]);

		expect(tree.map((node) => node.label)).toEqual(['Kit', 'Menus', 'Report']);
		expect(tree[1]).toMatchObject({
			key: 'prototype:menus',
			isPage: false,
			files: [
				{ label: 'MAIN', page: '/prototype/menus', option: 'main' },
				{ label: 'GRID', page: '/prototype/menus', option: 'grid' }
			]
		});
		expect(tree[0].files).toHaveLength(1);
		expect(tree[2]).toMatchObject({ files: [], main: null });
		expect(tree[2].children).toMatchObject([{ label: 'Cover', key: 'prototype:report/cover' }]);
	});

	test('every file has three ways in: the page, the screens, and standalone', () => {
		const [kit] = toTree([entry(['kit'])]);
		expect(kit.files[0]).toMatchObject({
			href: '/prototype/kit?view=page&version=main',
			devices: '/prototype/kit?view=screens&version=main',
			alone: '/prototype/kit?view=standalone&version=main'
		});
	});

	test("a press on a folder's name opens its Main", () => {
		const [menus] = toTree([entry(['menus'], ['main', 'a'])]);
		expect(menus.main).toBe(menus.files[0]);
		expect(menus.main?.option).toBe('main');
	});

	test('a page with pages under it is a folder that opens too', () => {
		const tree = toTree([entry(['demo', 'rails']), entry(['demo'])]);
		expect(tree).toMatchObject([
			{ label: 'Demo', main: { page: '/prototype/demo' }, children: [{ label: 'Rails' }] }
		]);
	});

	test('the docs are plain rows in the order they are read', () => {
		const tree = toTree([
			entry(['welcome'], ['main'], 'docs'),
			entry(['colors'], ['main'], 'docs')
		]);
		expect(tree.map((node) => node.label)).toEqual(['Welcome', 'Colors']);
		expect(tree.every((node) => node.isPage)).toBe(true);
	});
});

describe('toFound', () => {
	const tree = toTree([
		entry(['menus'], ['main', 'grid']),
		entry(['report', 'cover']),
		entry(['kit'])
	]);

	test('keeps the folders on the way to what matches', () => {
		expect(toFound(tree, 'cov')).toMatchObject([
			{ label: 'Report', children: [{ label: 'Cover' }] }
		]);
		expect(toFound(tree, 'grid')).toMatchObject([{ label: 'Menus', files: [{ label: 'GRID' }] }]);
	});

	test('a folder found by one of its files still opens its Main from its name', () => {
		const [menus] = toFound(tree, 'grid');
		expect(menus.files).toHaveLength(1);
		expect(menus.main?.option).toBe('main');
	});

	test('a matching folder keeps everything in it; no words keep everything', () => {
		expect(toFound(tree, 'menu')[0].files).toHaveLength(2);
		expect(toFound(tree, '  ')).toBe(tree);
	});
});

describe('toTrail', () => {
	test('names the folders on the way down to a shell page, outermost first', () => {
		const tree = toTree([entry(['report', 'cover']), entry(['kit'])]);
		expect(toTrail(tree, '/prototype/report/cover')).toEqual([
			'prototype:report',
			'prototype:report/cover'
		]);
		expect(toTrail(tree, '/prototype/kit')).toEqual(['prototype:kit']);
		expect(toTrail(tree, '/nowhere')).toEqual([]);
	});
});

describe('a folder that holds folders', () => {
	const tree = toTree([
		entry(['atoms']),
		entry(['atoms', 'button'], ['main', 'color']),
		entry(['atoms', 'forms', 'input']),
		entry(['atoms', 'forms', 'radio'])
	]);
	const [atoms] = tree;

	test('says how many pages lie under it, in every folder below', () => {
		expect(atoms.count).toBe(3);
		expect(atoms.children.map((child) => [child.label, child.count])).toEqual([
			['Button', 0],
			['Forms', 2]
		]);
	});

	test('lists no row for its one page: its name opens it', () => {
		expect(toRows(atoms)).toEqual([]);
		expect(toRows(atoms.children[0]).map((file) => file.option)).toEqual(['main', 'color']);
	});
});
