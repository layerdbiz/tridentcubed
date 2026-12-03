import { describe, expect, test } from 'vite-plus/test';
import type { ComponentInfoType } from '../render/render.library';
import { toComponents, toDocs, toEntries, toLabel, toPages, toPlayground } from './catalog';

describe('toEntries', () => {
	test('groups the html files of a folder into one entry per topic: Main, Next, then the letters', () => {
		const entries = toEntries({
			'/src/prototypes/menus/b.html': '/assets/b.html',
			'/src/prototypes/menus/main.html': '/assets/main.html',
			'/src/prototypes/menus/a.html': '/assets/a.html',
			'/src/prototypes/menus/next.html': '/assets/next.html',
			'/src/prototypes/kit/main.html': '/assets/kit.html'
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
			url: '/assets/main.html',
			page: '/menus'
		});
	});

	test('each file has a short address of its own: the topic for Main, then the version', () => {
		const [entry] = toEntries({
			'/src/prototypes/workflow/main.html': '/x.html',
			'/src/prototypes/workflow/next.html': '/y.html',
			'/src/prototypes/workflow/a.html': '/z.html'
		});

		expect(entry.options.map((option) => option.page)).toEqual([
			'/workflow',
			'/workflow/next',
			'/workflow/a'
		]);
	});

	test('a prototype is versioned Main, Next and A, B, C…, so any other name stops the build', () => {
		expect(() => toEntries({ '/src/prototypes/workflow/v3.html': '/x.html' })).toThrow(
			'main.html, next.html or one letter'
		);
	});

	test('a file on its own is a topic with one option, and topics may sit in folders', () => {
		const entries = toEntries({
			'/src/prototypes/loose.html': '/x.html',
			'/src/prototypes/report/cover/main.html': '/y.html',
			'/src/prototypes/report/cover/a.html': '/z.html'
		});

		expect(entries).toMatchObject([
			{
				slug: 'loose',
				path: ['loose'],
				href: '/prototype/loose',
				options: [{ slug: 'main', url: '/x.html', page: '/loose' }]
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
			'/src/prototypes/menus/v1.2.html': '/x.html',
			'/src/prototypes/menus/Big Menu.html': '/y.html',
			'/src/prototypes/Old Stuff/main.html': '/z.html'
		};
		expect(toEntries(found)).toEqual([]);
	});
});

describe('toPages', () => {
	const files = {
		'/src/prototypes/workflow/main.html': '<p>workflow</p>',
		'/src/prototypes/workflow/a.html': '<p>idea a</p>',
		'/src/prototypes/report/cover/main.html': '<p>cover</p>'
	};

	test('puts every prototype file at its short address', () => {
		expect(Object.fromEntries(toPages(files, ['prototype']))).toEqual({
			'/workflow': '<p>workflow</p>',
			'/workflow/a': '<p>idea a</p>',
			'/report/cover': '<p>cover</p>'
		});
	});

	test('stops the build when two files want one address', () => {
		expect(() =>
			toPages(
				{
					'/src/prototypes/button/a.html': '<p>a</p>',
					'/src/prototypes/button/a/main.html': '<p>b</p>'
				},
				[]
			)
		).toThrow('Two files want /button/a');
	});

	test("stops the build when an address starts like one of play's own pages", () => {
		expect(() => toPages(files, ['demo', 'workflow'])).toThrow('/workflow');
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
				url: '/render#c=atoms/button&story=main',
				page: '/render#c=atoms/button&story=main'
			},
			{
				slug: 'color',
				label: 'Color',
				url: '/render#c=atoms/button&story=color',
				page: '/render#c=atoms/button&story=color'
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
			options: [{ slug: 'main', label: 'All', url: '/render#all=atoms', page: '/render#all=atoms' }]
		});
	});
});

describe('toPlayground', () => {
	test('lists the play pages that were there before, each opened through the shell', () => {
		const entries = toPlayground([
			'/src/routes/(play)/forms/+page.svelte',
			'/src/routes/(play)/demo/rails-debug/+page.svelte',
			'/src/routes/(mq)/ssr/+page.svelte',
			'/src/routes/(shell)/+page.svelte',
			'/src/routes/(shell)/prototype/[name]/+page.svelte'
		]);

		expect(entries.map((entry) => entry.slug)).toEqual(['demo/rails-debug', 'forms', 'ssr']);
		expect(entries[0]).toMatchObject({
			kind: 'playground',
			label: 'Demo: Rails Debug',
			path: ['demo', 'rails-debug'],
			href: '/playground/demo/rails-debug',
			options: [
				{ slug: 'main', label: 'Main', url: '/demo/rails-debug', page: '/demo/rails-debug' }
			]
		});
		expect(entries[2]).toMatchObject({ label: 'MQ SSR', path: ['mq', 'ssr'] });
	});
});

describe('toDocs', () => {
	test('lists the pages that explain play in the order they are read, Welcome as the first page', () => {
		const entries = toDocs([
			'/src/routes/(bare)/pages/typography/+page.svelte',
			'/src/routes/(bare)/pages/about/+page.svelte',
			'/src/routes/(bare)/pages/welcome/+page.svelte',
			'/src/routes/(bare)/pages/colors/+page.svelte',
			'/src/routes/(bare)/render/+page.svelte'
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
			options: [{ slug: 'main', url: '/pages/colors', page: '/pages/colors' }]
		});
	});
});

describe('toLabel', () => {
	test('reads a slug as words, keeping short names in capitals', () => {
		expect(toLabel('side-menu')).toBe('Side Menu');
		expect(toLabel('crud-vanilla')).toBe('CRUD Vanilla');
	});
});
