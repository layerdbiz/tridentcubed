import { resolve } from 'node:path';
import { describe, expect, test } from 'vite-plus/test';
import { readFiles } from './files.ts';

// The UI library itself, read as Play's build reads it.
const COMPONENTS = resolve(import.meta.dirname, '../../ui/src/lib/components');
const TIERS = ['atoms', 'molecules', 'organisms'];

describe('readFiles', () => {
	test('hands back the text of each file of the type asked for, by its path from root', async () => {
		const texts = await readFiles(COMPONENTS, { folders: ['atoms'], type: 'svelte', as: 'text' });

		expect(texts['atoms/button/button.svelte']).toContain('ButtonProps');
		expect(Object.keys(texts).every((path) => path.endsWith('.svelte'))).toBe(true);
	});

	test('hands back a component per file, its base props followed through the files read with it', async () => {
		const components = await readFiles(COMPONENTS, {
			folders: TIERS,
			type: 'svelte',
			as: 'component',
			with: ['../base/component.svelte.ts']
		});
		const button = components.find((component) => component.slug === 'atoms/button');

		expect(button).toMatchObject({ name: 'Button', file: 'components/atoms/button/button.svelte' });
		// `color` comes from the base component's props, which the Button extends.
		expect(button?.props.map((prop) => prop.name)).toEqual(expect.arrayContaining(['label', 'color', 'direction']));
		expect(components.some((component) => component.slug.startsWith('molecules/'))).toBe(true);
	});
});
