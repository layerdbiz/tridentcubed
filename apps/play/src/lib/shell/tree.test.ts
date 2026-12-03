import { describe, expect, test } from 'vite-plus/test';
import type { EntryType, KindType } from './catalog';
import { toFound, toLink, toTrail, toTree } from './tree';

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
			url: `/${option}.html`,
			page: option === 'main' ? `/${slug}` : `/${slug}/${option}`
		}))
	};
}

describe('toLink', () => {
	test('one option of a shell page, in the normal view or on the devices', () => {
		expect(toLink('/prototype/menus', 'a', 'none')).toBe('/prototype/menus#v=a&s=none');
		expect(toLink('/prototype/menus', 'a', 'on')).toBe('/prototype/menus#v=a&s=on');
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

	test('every file has three ways in: the normal view, the devices, and the page alone', () => {
		const [kit] = toTree([entry(['kit'])]);
		expect(kit.files[0]).toMatchObject({
			href: '/prototype/kit#v=main&s=none',
			devices: '/prototype/kit#v=main&s=on'
		});
		expect(kit.files[0].alone).not.toContain('#');
		expect(kit.files[0].alone).not.toBe('');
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
