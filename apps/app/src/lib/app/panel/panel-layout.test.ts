// A stage's layout controls (#594), shared by the edit panel and the photo editor's Layout tool: each pick is the
// stage's own and saved at once; the Ratio shows only under Fit; on the editor's black they are the same controls.
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vite-plus/test';
import { type GroupType, withRows, type RowsState } from '#lib/app';
import { toState } from '../../../test-state.svelte';
import PanelLayout from './panel-layout.svelte';

function show(invert = false) {
	const group = toState({
		id: 'g',
		title: 'Preloading',
		description: '',
		layout: 4,
		isEnabled: true,
		photos: []
	} as GroupType);
	const onsave = vi.fn();
	const rows = { helpOf: (key: string) => `Help for ${key}.` } as unknown as RowsState;
	render(
		withRows(PanelLayout, () => rows),
		{ props: { group, onsave, invert } }
	);
	return { group, onsave };
}

describe('a stage’s layout controls', () => {
	it('save each pick to the stage at once', async () => {
		const { group, onsave } = show();
		const perPage = screen.getByRole('radiogroup', { name: 'Per page' });
		await fireEvent.click(within(perPage).getByRole('radio', { name: '6' }));
		await fireEvent.click(screen.getByRole('radio', { name: 'Vertical' }));

		expect(group).toMatchObject({ layout: 6, direction: 'vertical', isAuto: false });
		expect(onsave).toHaveBeenCalledTimes(2);
	});

	it('show the Ratio only under Fit', async () => {
		const { group } = show();
		expect(screen.queryByRole('radiogroup', { name: 'Ratio' })).toBeNull();

		await fireEvent.click(screen.getByRole('radio', { name: 'Fit' }));
		await fireEvent.click(screen.getByRole('radio', { name: '1:1' }));
		expect(group).toMatchObject({ fit: 'fit', ratio: '1:1' });
	});

	it('are the same controls on the photo editor’s black', () => {
		show(true);

		expect(document.querySelector('[data-panel-layout="dark"]')).not.toBeNull();
		expect(screen.getByRole('radiogroup', { name: 'Per page' })).toBeTruthy();
		expect(screen.getByRole('button', { name: 'What goes in Per page?' })).toBeTruthy();
	});
});
