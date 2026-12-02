// The Campaigns list in an Email Signature's Banners (#606), an Admin's: for now it ends with "Everyone else", the
// company banner. A tap opens its window, where the Admin picks one of the banners offered and its link, each with
// its help ?, and Save hands the change to the signature's state, closing once it is kept.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vite-plus/test';
import { toState } from '../../test-state.svelte';
import SignatureCampaigns from './signature-campaigns.svelte';
import type { SignatureState } from './signature.state.svelte';
import type { CampaignPartsType } from './signature.types';
import { type RowsState, withRows } from '#lib';

const MAP = {
	source: 'drive:1Map',
	label: 'Trident cubed map',
	preview: 'https://pictures.example/map.png',
	link: 'https://tridentcubed.com'
};
const SHOW = {
	source: 'drive:1Show',
	label: 'Breakbulk 2026',
	preview: 'https://pictures.example/show.png',
	link: 'https://show.example'
};
const CAMPAIGNS: CampaignPartsType = {
	company: { ...MAP, original: 'https://pictures.example/map-big.png' },
	banners: [MAP, SHOW]
};
const HELP: Record<string, string> = {
	'campaign.banner': 'The banner picture.',
	'campaign.link': 'Where a tap goes.'
};

function draw(isKept = true) {
	const saveCampaign = vi.fn(async () => {
		if (!isKept) signature.problem = 'That banner could not be read. Try another one.';
		return isKept;
	});
	const signature = toState({
		campaigns: CAMPAIGNS,
		busy: '',
		uploading: '',
		problem: '',
		saveCampaign,
		uploadCampaign: vi.fn()
	});
	const rows = { helpOf: (key: string) => HELP[key] ?? '' } as unknown as RowsState;
	render(
		withRows(SignatureCampaigns, () => rows),
		{ props: { signature: signature as unknown as SignatureState } }
	);
	return { saveCampaign };
}

async function open() {
	await fireEvent.click(screen.getByRole('button', { name: /Everyone else/ }));
	return screen.getByRole('dialog', { name: 'Company Banner' });
}

describe('the Campaigns list', () => {
	it('ends with Everyone else, showing the company banner and its name', () => {
		draw();
		const row = screen.getByRole('button', { name: /Everyone else/ });

		expect(row.textContent).toContain('Trident cubed map');
		expect(row.querySelector('img')?.getAttribute('src')).toBe(MAP.preview);
		expect(screen.queryByRole('dialog')).toBeNull();
	});

	it('opens the company banner’s window on a tap, with its banner and link, each with its help ?', async () => {
		draw();
		const dialog = await open();

		expect(within(dialog).getByRole('button', { name: 'Banner' }).textContent).toContain(
			'Trident cubed map'
		);
		expect((within(dialog).getByLabelText('Link') as HTMLInputElement).value).toBe(
			'https://tridentcubed.com'
		);
		expect(within(dialog).getByRole('button', { name: 'What goes in Banner?' })).toBeTruthy();
		expect(within(dialog).getByRole('button', { name: 'What goes in Link?' })).toBeTruthy();
	});

	it('saves the banner picked, with that banner’s own link, and closes once it is kept', async () => {
		const { saveCampaign } = draw();
		const dialog = await open();

		await fireEvent.click(within(dialog).getByRole('button', { name: 'Banner' }));
		await fireEvent.click(screen.getByRole('option', { name: /Breakbulk 2026/ }));
		expect((within(dialog).getByLabelText('Link') as HTMLInputElement).value).toBe(
			'https://show.example'
		);
		await fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

		expect(saveCampaign).toHaveBeenCalledWith({
			kind: 'default',
			banner: 'drive:1Show',
			link: 'https://show.example'
		});
		await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
	});

	it('sends a link typed without its https, which the server completes', async () => {
		const { saveCampaign } = draw();
		const dialog = await open();

		await fireEvent.input(within(dialog).getByLabelText('Link'), {
			target: { value: ' show.example/expo ' }
		});
		await fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

		expect(saveCampaign).toHaveBeenCalledWith({
			kind: 'default',
			banner: 'drive:1Map',
			link: 'show.example/expo'
		});
	});

	it('stays open and says why when the change is not kept', async () => {
		draw(false);
		const dialog = await open();

		await fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

		await waitFor(() =>
			expect(within(dialog).getByRole('alert').textContent).toContain('could not be read')
		);
		expect(screen.getByRole('dialog', { name: 'Company Banner' })).toBeTruthy();
	});
});
