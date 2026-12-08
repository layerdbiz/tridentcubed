import { describe, expect, it } from 'vite-plus/test';
import type { ComponentInfoType } from '@layerd/tools/files.component';
import { toRows } from './story';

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
		{ name: 'size', control: 'choice', options: ['sm', 'lg'], category: 'Layout' },
		{ name: 'disabled', control: 'switch', category: 'States' },
		{ name: 'variant', control: 'choice', options: ['text', 'icon'], category: 'Styles' },
		{ name: 'count', control: 'number', category: 'Props' }
	],
	stories: [
		{ slug: 'main', label: 'Main' },
		{ slug: 'color', label: 'Color', prop: 'color' },
		{ slug: 'looks', label: 'Looks', values: ['primary', 'ghost'] },
		{ slug: 'off', label: 'Off', props: { primary: true, disabled: true } }
	]
};

describe('toRows: as it is used', () => {
	it('draws the component once when no props are asked for', () => {
		expect(toRows(BUTTON, {})).toEqual([{ title: '', drawn: [{ caption: '', props: {} }] }]);
	});

	it('draws it once when it is not known, whatever is asked', () => {
		expect(toRows(undefined, { base: ['size'] })).toEqual([
			{ title: '', drawn: [{ caption: '', props: {} }] }
		]);
	});
});

describe('toRows: a row for each prop', () => {
	it('draws every value of the base props named, a row each', () => {
		expect(toRows(BUTTON, { base: ['size', 'color'] })).toEqual([
			{
				title: 'size',
				drawn: [
					{ caption: 'sm', props: { size: 'sm' } },
					{ caption: 'lg', props: { size: 'lg' } }
				]
			},
			{
				title: 'color',
				drawn: [
					{ caption: 'base', props: { color: 'base' } },
					{ caption: 'primary', props: { color: 'primary' } }
				]
			}
		]);
	});

	it('takes base props only from base and the component’s own only from props', () => {
		expect(toRows(BUTTON, { base: ['variant'], props: ['color'] })).toEqual([
			{ title: '', drawn: [{ caption: '', props: {} }] }
		]);
		expect(toRows(BUTTON, { props: ['variant'] }).map((row) => row.title)).toEqual(['variant']);
	});

	it('draws a switch off and on, and skips what has no short list', () => {
		expect(toRows(BUTTON, { base: ['disabled', 'label'] })).toEqual([
			{
				title: 'disabled',
				drawn: [
					{ caption: 'disabled off', props: { disabled: false } },
					{ caption: 'disabled on', props: { disabled: true } }
				]
			}
		]);
	});

	it('takes every choice when asked with no names', () => {
		expect(toRows(BUTTON, { base: true }).map((row) => row.title)).toEqual(['color', 'size']);
		expect(toRows(BUTTON, { props: true }).map((row) => row.title)).toEqual(['variant']);
	});
});

describe('toRows: every combination', () => {
	it('draws each value of the last prop for every pick of the others, a row each', () => {
		expect(toRows(BUTTON, { base: ['size', 'color'], combine: true })).toEqual([
			{
				title: 'sm',
				drawn: [
					{ caption: 'sm · base', props: { size: 'sm', color: 'base' } },
					{ caption: 'sm · primary', props: { size: 'sm', color: 'primary' } }
				]
			},
			{
				title: 'lg',
				drawn: [
					{ caption: 'lg · base', props: { size: 'lg', color: 'base' } },
					{ caption: 'lg · primary', props: { size: 'lg', color: 'primary' } }
				]
			}
		]);
	});

	it('mixes base and own props, and is plain rows with one prop', () => {
		const rows = toRows(BUTTON, { base: ['size'], props: ['variant'], combine: true });
		expect(rows.map((row) => row.drawn.map((item) => item.caption))).toEqual([
			['sm · text', 'sm · icon'],
			['lg · text', 'lg · icon']
		]);
		expect(toRows(BUTTON, { base: ['size'], combine: true })).toEqual(
			toRows(BUTTON, { base: ['size'] })
		);
	});
});

describe('toRows: a menu story', () => {
	it('draws Main once, and once for a story it does not have', () => {
		expect(toRows(BUTTON, { story: 'main' })[0].drawn).toEqual([{ caption: '', props: {} }]);
		expect(toRows(BUTTON, { story: 'nope' })[0].drawn).toEqual([{ caption: '', props: {} }]);
	});

	it('draws a prop’s story once for each value it may take', () => {
		expect(toRows(BUTTON, { story: 'color' })).toEqual([
			{
				title: 'Color',
				drawn: [
					{ caption: 'base', props: { color: 'base' } },
					{ caption: 'primary', props: { color: 'primary' } }
				]
			}
		]);
	});

	it('draws a noted story’s switches one by one, or all it sets at once', () => {
		expect(toRows(BUTTON, { story: 'looks' })[0].drawn).toEqual([
			{ caption: 'primary', props: { primary: true } },
			{ caption: 'ghost', props: { ghost: true } }
		]);
		expect(toRows(BUTTON, { story: 'off' })[0].drawn).toEqual([
			{ caption: '', props: { primary: true, disabled: true } }
		]);
	});
});
