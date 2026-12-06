import { resolve } from 'node:path';
import { describe, expect, test } from 'vite-plus/test';
import { isAppCode, toReaches } from './reach.ts';

describe('toReaches', () => {
	test('finds a class aimed at what sits inside a piece', () => {
		expect(toReaches('class="min-w-0 [&_.btn-label]:truncate [&>.accordion-head]:p-0"')).toEqual([
			'[&_.btn-label]',
			'[&>.accordion-head]'
		]);
	});

	test('finds a class that answers to an inner piece', () => {
		expect(toReaches("'[.accordion-head:hover_&]:opacity-100'")).toEqual(['[.accordion-head:hover_&]']);
	});

	test('finds a class that sets a theme variable', () => {
		expect(toReaches('class="[--theme-button-p:7px_1px_6px] [--radius-button:10px]"')).toEqual([
			'[--theme-button-p:7px_1px_6px]',
			'[--radius-button:10px]'
		]);
	});

	test('lets props, placing classes and plain variants through', () => {
		expect(
			toReaches(
				'<Button xxs base lite class="min-w-0 shrink-0 hover:text-primary [&::-webkit-scrollbar]:hidden" style="flex-basis: 20%" />'
			)
		).toEqual([]);
	});
});

describe('isAppCode', () => {
	const root = resolve(import.meta.dirname, '../../../..');
	test('reads app code, not tests, demos or hand-written prototypes', () => {
		expect(isAppCode(resolve(root, 'apps/play/src/lib/app/menu/menu-sidebar.svelte'))).toBe(true);
		expect(isAppCode(resolve(root, 'apps/app/src/lib/look/look.state.svelte.ts'))).toBe(true);
		expect(isAppCode(resolve(root, 'apps/app/src/lib/rows/rows.utils.test.ts'))).toBe(false);
		expect(isAppCode(resolve(root, 'apps/play/src/routes/(app)/demos/grid/+page.svelte'))).toBe(false);
		expect(isAppCode(resolve(root, 'packages/ui/src/lib/components/atoms/button/button.svelte'))).toBe(false);
	});
});
