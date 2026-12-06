import { describe, expect, test } from 'vite-plus/test';
import type { ComponentInfoType } from '@layerd/tools/files.component';
import { toComponents, toDemos, toDocs, toEntries, toLabel, toPieces } from './catalog';

describe('toEntries', () => {
	test('groups the html files of a folder into one entry per topic: Main, Next, then the letters', () => {
		const entries = toEntries({
			'/src/lib/prototypes/+html/menus/b.html': '/assets/b.html',
			'/src/lib/prototypes/+html/menus/main.html': '/assets/main.html',
			'/src/lib/prototypes/+html/menus/a.html': '/assets/a.html',
			'/src/lib/prototypes/+html/menus/next.html': '/assets/next.html',
			'/src/lib/prototypes/+html/kit/main.html': '/assets/kit.html'
		});

		expect(entries.map((entry) => entry.slug)).toEqual(['kit', 'menus']);
		expect(entries[1]).toMatchObject({
			kind: 'prototype',
			label: 'Menus',
			href: '/prototype/menus'
		});
		expect(entries[1].options.map((option) => option.label)).toEqual(['Main', 'Next', 'A', 'B']);
		expect(entries[1].options[0]).toEqual({
			slug: 'main',
			label: 'Main',
			url: '/assets/main.html'
		});
	});

	test('a prototype is versioned Main, Next, A, B, C… and A1, A2…, so any other name stops the build', () => {
		expect(() =>
			toEntries({ '/src/lib/prototypes/+html/workflow/v3.html': '/x.html' })
		).not.toThrow();
		expect(() => toEntries({ '/src/lib/prototypes/+html/workflow/ab.html': '/x.html' })).toThrow(
			'main.html, next.html, one letter'
		);
		const [menus] = toEntries({
			'/src/lib/prototypes/+html/menus/a2.html': '/a2.html',
			'/src/lib/prototypes/+html/menus/a.html': '/a.html',
			'/src/lib/prototypes/+html/menus/a1.html': '/a1.html'
		});
		expect(menus.options.map((option) => option.label)).toEqual(['A', 'A1', 'A2']);
	});

	test('a file on its own is a topic with one option, and topics may sit in folders', () => {
		const entries = toEntries({
			'/src/lib/prototypes/+html/loose.html': '/x.html',
			'/src/lib/prototypes/+html/report/cover/main.html': '/y.html',
			'/src/lib/prototypes/+html/report/cover/a.html': '/z.html'
		});

		expect(entries).toMatchObject([
			{
				slug: 'loose',
				path: ['loose'],
				href: '/prototype/loose',
				options: [{ slug: 'main', url: '/x.html' }]
			},
			{
				slug: 'report/cover',
				label: 'Report: Cover',
				path: ['report', 'cover'],
				href: '/prototype/report/cover',
				options: [{ slug: 'main' }, { slug: 'a' }]
			}
		]);
	});

	test('skips names an address cannot carry: only lowercase words joined by hyphens', () => {
		const found = {
			'/src/lib/prototypes/+html/menus/v1.2.html': '/x.html',
			'/src/lib/prototypes/+html/menus/Big Menu.html': '/y.html',
			'/src/lib/prototypes/+html/Old Stuff/main.html': '/z.html'
		};
		expect(toEntries(found)).toEqual([]);
	});
});

describe('toComponents', () => {
	const button: ComponentInfoType = {
		slug: 'atoms/button',
		name: 'Button',
		file: 'components/atoms/button/button.svelte',
		tags: [],
		layout: 'horizontal',
		takes: { label: true, children: true },
		props: [],
		stories: [
			{ slug: 'main', label: 'Main' },
			{ slug: 'color', label: 'Color', prop: 'color' }
		]
	};

	test('lists a library component in the folders the library keeps it in, one option per story', () => {
		const entry = toComponents([button]).find((each) => each.slug === 'atoms/button')!;

		expect(entry).toMatchObject({
			kind: 'component',
			slug: 'atoms/button',
			label: 'Button',
			path: ['atoms', 'button'],
			href: '/component/atoms/button'
		});
		expect(entry.options).toEqual([
			{
				slug: 'main',
				label: 'Main',
				url: '/render#c=atoms/button&story=main'
			},
			{
				slug: 'color',
				label: 'Color',
				url: '/render#c=atoms/button&story=color'
			}
		]);
	});
	test('each first folder is a page too: every component in it at once', () => {
		const [tier] = toComponents([button, { ...button, slug: 'atoms/chip', name: 'Chip' }]);

		expect(tier).toEqual({
			kind: 'component',
			slug: 'atoms',
			label: 'Atoms',
			path: ['atoms'],
			href: '/component/atoms',
			options: [{ slug: 'main', label: 'All', url: '/render#all=atoms' }]
		});
	});
});

describe('toDemos', () => {
	test('lists the demo routes, each shown in Play at its own address and framed with ?frame=on', () => {
		const entries = toDemos([
			'/src/routes/(app)/demos/forms/+page.svelte',
			'/src/routes/(app)/demos/rails-debug/+page.svelte',
			'/src/routes/(app)/demos/mq/ssr/+page.svelte',
			'/src/routes/(app)/+page.svelte',
			'/src/routes/(app)/prototype/[...name]/+page.svelte'
		]);

		expect(entries.map((entry) => entry.slug)).toEqual(['forms', 'mq/ssr', 'rails-debug']);
		expect(entries[2]).toMatchObject({
			kind: 'demo',
			label: 'Rails Debug',
			path: ['rails-debug'],
			href: '/demos/rails-debug',
			options: [{ slug: 'main', label: 'Main', url: '/demos/rails-debug?frame=on' }]
		});
		expect(entries[1]).toMatchObject({ label: 'MQ: SSR', path: ['mq', 'ssr'] });
	});
});

describe('toPieces', () => {
	const piece = (slug: string) => ({ slug }) as ComponentInfoType;

	test("a Svelte prototype's folder is one entry: its own name is Main, a letter after it an idea", () => {
		const entries = toPieces([
			piece('prototypes/organisms/app-bar/app-bar-b'),
			piece('prototypes/organisms/app-bar'),
			piece('prototypes/organisms/app-bar/app-bar-group'),
			piece('prototypes/organisms/app-bar/app-bar-a'),
			piece('prototypes/organisms/app-bar/app-bar-a1')
		]);

		expect(entries).toHaveLength(1);
		expect(entries[0]).toMatchObject({
			kind: 'prototype',
			slug: 'app-bar',
			label: 'App Bar',
			href: '/prototype/app-bar'
		});
		expect(entries[0].options).toEqual([
			{ slug: 'main', label: 'Main', url: '/render#c=prototypes/organisms/app-bar' },
			{ slug: 'a', label: 'A', url: '/render#c=prototypes/organisms/app-bar/app-bar-a' },
			{ slug: 'a1', label: 'A1', url: '/render#c=prototypes/organisms/app-bar/app-bar-a1' },
			{ slug: 'b', label: 'B', url: '/render#c=prototypes/organisms/app-bar/app-bar-b' }
		]);
	});
});

describe('toDocs', () => {
	test('lists the pages that explain play in the order they are read, Welcome as the first page', () => {
		const entries = toDocs([
			'/src/routes/(app)/docs/typography/+page.svelte',
			'/src/routes/(app)/docs/about/+page.svelte',
			'/src/routes/(app)/docs/welcome/+page.svelte',
			'/src/routes/(app)/docs/colors/+page.svelte',
			'/src/routes/render/+page.svelte'
		]);

		expect(entries.map((entry) => entry.slug)).toEqual([
			'welcome',
			'colors',
			'typography',
			'about'
		]);
		expect(entries[0]).toMatchObject({ kind: 'docs', label: 'Welcome', href: '/' });
		expect(entries[1]).toMatchObject({
			href: '/docs/colors',
			options: [{ slug: 'main', url: '/docs/colors?frame=on' }]
		});
	});
});

describe('toLabel', () => {
	test('reads a slug as words, keeping short names in capitals', () => {
		expect(toLabel('side-menu')).toBe('Side Menu');
		expect(toLabel('crud-vanilla')).toBe('CRUD Vanilla');
	});
});
