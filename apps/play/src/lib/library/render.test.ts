import { describe, expect, it } from 'vite-plus/test';
import type { ComponentInfoType } from './library';
import {
	fromRenderHash,
	toCardUrl,
	toDrawn,
	toPropValue,
	toRenderExtra,
	toStartProps
} from './render';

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
		{ name: 'count', control: 'number', category: 'Props' },
		{ name: 'disabled', control: 'switch', category: 'States' }
	],
	stories: [
		{ slug: 'main', label: 'Main' },
		{ slug: 'color', label: 'Color', prop: 'color' },
		{ slug: 'looks', label: 'Looks', values: ['primary', 'ghost'] },
		{ slug: 'off', label: 'Off', props: { primary: true, disabled: true } }
	]
};

describe('the frame address', () => {
	it('carries the panel’s props and the background, and reads them back', () => {
		const hash = `#c=atoms/button&story=color${toRenderExtra({ label: 'Save & go', lg: true }, 'grid')}`;

		expect(fromRenderHash(hash)).toEqual({
			slug: 'atoms/button',
			all: '',
			story: 'color',
			props: { label: 'Save & go', lg: true },
			background: 'grid',
			isCard: false
		});
	});

	it('draws Main as it comes when the address says nothing more, or is cut short', () => {
		expect(fromRenderHash('#c=atoms/button')).toEqual({
			slug: 'atoms/button',
			all: '',
			story: 'main',
			props: {},
			background: 'none',
			isCard: false
		});
		expect(fromRenderHash('#c=atoms/button&p=%7B%22label').props).toEqual({});
		expect(fromRenderHash('#all=atoms&bg=grid')).toMatchObject({
			slug: '',
			all: 'atoms',
			background: 'grid'
		});
	});

	it('reads the small frame a page of every component draws each one in', () => {
		const card = toCardUrl('atoms/button', 'checker');
		expect(card).toBe('/render#c=atoms/button&story=main&bg=checker&card=1');
		expect(fromRenderHash(card.slice(card.indexOf('#')))).toMatchObject({
			slug: 'atoms/button',
			story: 'main',
			background: 'checker',
			isCard: true
		});
	});
});

describe('toStartProps', () => {
	it('gives a component its own name as its words, when it takes words', () => {
		expect(toStartProps(BUTTON)).toEqual({ label: 'Button' });
		expect(toStartProps({ ...BUTTON, takes: { label: false, children: false } })).toEqual({});
	});
});

describe('toDrawn', () => {
	const props = { label: 'Save' };

	it('draws Main once, with the panel’s props', () => {
		expect(toDrawn(BUTTON, 'main', props)).toEqual([{ caption: '', props }]);
		expect(toDrawn(BUTTON, 'nope', props)).toEqual([{ caption: '', props }]);
	});

	it('draws a prop’s story once for each value it may take', () => {
		expect(toDrawn(BUTTON, 'color', props)).toEqual([
			{ caption: 'base', props: { label: 'Save', color: 'base' } },
			{ caption: 'primary', props: { label: 'Save', color: 'primary' } }
		]);
	});

	it('draws a noted story’s switches one by one, or all it sets at once', () => {
		expect(toDrawn(BUTTON, 'looks', props)).toEqual([
			{ caption: 'primary', props: { label: 'Save', primary: true } },
			{ caption: 'ghost', props: { label: 'Save', ghost: true } }
		]);
		expect(toDrawn(BUTTON, 'off', props)).toEqual([
			{ caption: '', props: { label: 'Save', primary: true, disabled: true } }
		]);
	});
});

describe('toPropValue', () => {
	const [label, , count, disabled] = BUTTON.props;

	it('keeps a switch as on or off', () => {
		expect(toPropValue(disabled, true)).toBe(true);
		expect(toPropValue(disabled, false)).toBe(false);
	});

	it('lets emptied text and numbers fall back to the component’s own', () => {
		expect(toPropValue(label, '')).toBeUndefined();
		expect(toPropValue(label, 'Save')).toBe('Save');
		expect(toPropValue(count, '')).toBeUndefined();
		expect(toPropValue(count, '12')).toBe(12);
		expect(toPropValue(count, 'twelve')).toBeUndefined();
	});
});
