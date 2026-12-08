import { describe, expect, test } from 'vite-plus/test';
import type { ComponentInfoType } from '@layerd/tools/files.component';
import { createSettings } from '../controls/controls.settings';
import { toDrawable, toDrawingFrames, toDrawingRows } from './screens.drawings';

const BUTTON: ComponentInfoType = {
	slug: 'atoms/button',
	name: 'Button',
	file: 'components/atoms/button/button.svelte',
	tags: [],
	layout: 'horizontal',
	takes: { label: true, children: true },
	props: [
		{ name: 'label', control: 'text', category: 'Content' },
		{ name: 'color', control: 'choice', options: ['base', 'primary'], category: 'Styles' },
		{ name: 'appearance', control: 'choice', options: ['heavy', 'lite'], category: 'Styles' },
		{ name: 'size', control: 'choice', options: ['sm', 'lg'], category: 'Layout' },
		{ name: 'variant', control: 'choice', options: ['text', 'icon'], category: 'Styles' }
	],
	stories: [
		{ slug: 'main', label: 'Main' },
		{ slug: 'color', label: 'Color', prop: 'color' },
		{ slug: 'appearance', label: 'Appearance', prop: 'appearance' },
		{ slug: 'size', label: 'Size', prop: 'size' },
		{ slug: 'variant', label: 'Variant', prop: 'variant' }
	]
};

const STORIES = BUTTON.stories.map((story) => ({
	slug: story.slug,
	label: story.label,
	url: `/render#c=atoms/button&story=${story.slug}`
}));

function find(slug: string) {
	return slug === 'atoms/button' || slug === 'prototypes/atoms/button/button-d'
		? BUTTON
		: undefined;
}

function toWith(url: string): unknown {
	return JSON.parse(decodeURIComponent(url.split('&with=')[1]));
}

describe('toDrawable', () => {
	test('reads the component and story a version or story draws', () => {
		expect(toDrawable('/render#c=atoms/button&story=size')).toEqual({
			slug: 'atoms/button',
			story: 'size'
		});
		expect(toDrawable('/render#c=prototypes/atoms/button/button-d')).toEqual({
			slug: 'prototypes/atoms/button/button-d',
			story: ''
		});
	});

	test('is nothing for a page, a site or a page of every component', () => {
		expect(toDrawable('/prototype/kit')).toBeNull();
		expect(toDrawable('/render#all=atoms')).toBeNull();
	});
});

describe('toDrawingRows', () => {
	test('cuts a story into its values, and a version into every value of each choice', () => {
		expect(toDrawingRows(BUTTON, 'size', false)[0].drawn.map((item) => item.caption)).toEqual([
			'sm',
			'lg'
		]);
		expect(toDrawingRows(BUTTON, '', false).map((row) => row.title)).toEqual([
			'color',
			'appearance',
			'size',
			'variant'
		]);
	});

	test('with every combination, the look becomes a row for each appearance in every colour', () => {
		const rows = toDrawingRows(BUTTON, '', true);
		expect(rows.map((row) => row.title)).toEqual(['heavy', 'lite', 'size', 'variant']);
		expect(rows[0].drawn.map((item) => item.props)).toEqual([
			{ appearance: 'heavy', color: 'base' },
			{ appearance: 'heavy', color: 'primary' }
		]);
	});
});

describe('toDrawingFrames', () => {
	test('one bare frame for each value of each story picked, in each theme, each drawing its own props', () => {
		const settings = { ...createSettings(STORIES, 'component'), views: ['size'] };
		const frames = toDrawingFrames(settings, STORIES, find, 'light', '/component/atoms/button');
		expect(frames.map((frame) => [frame.label, frame.name])).toEqual([
			['Size · Light', 'sm'],
			['lg', ''],
			['Size · Dark', 'sm'],
			['lg', '']
		]);
		expect(frames.every((frame) => frame.kind === 'bare' && frame.screen === null)).toBe(true);
		expect(frames[0].url.startsWith('/render#c=atoms/button&story=main&with=')).toBe(true);
		expect(toWith(frames[1].url)).toEqual({ size: 'lg' });
		expect(frames[2].theme).toBe('dark');
		expect(new Set(frames.map((frame) => frame.key)).size).toBe(4);
	});

	test('draws the combined look once, however many look stories are picked', () => {
		const settings = {
			...createSettings(STORIES, 'component'),
			mode: 'light' as const,
			views: ['color', 'appearance'],
			isCombined: true
		};
		const frames = toDrawingFrames(settings, STORIES, find, 'light');
		expect(frames.map((frame) => [frame.label, frame.name])).toEqual([
			['heavy', 'heavy · base'],
			['heavy · primary', ''],
			['lite', 'lite · base'],
			['lite · primary', '']
		]);
	});

	test('draws nothing for a version that is not a component', () => {
		const pages = [{ slug: 'main', label: 'Main', url: '/prototype/kit' }];
		expect(toDrawingFrames(createSettings(pages, 'prototype'), pages, find, 'light')).toEqual([]);
	});
});
