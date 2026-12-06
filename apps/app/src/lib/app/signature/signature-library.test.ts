// The Banner library in an Email Signature's Banners (#625), an Admin's: each folder in order, each banner in it with
// its small picture, its file name and its link, and Add banner, which opens the window a banner is added in.
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vite-plus/test';
import { toState } from '../../../test-state.svelte';
import SignatureLibrary from './signature-library.svelte';
import type { SignatureState } from './signature.state.svelte';
import type { LibraryBannerType } from './signature.types';
import { type RowsState, withRows } from '#lib/app';

function banner(parts: Partial<LibraryBannerType>): LibraryBannerType {
	return {
		id: 'a',
		folder: 'campaign',
		name: 'Harbor Expo',
		date: '2027-03-10',
		version: 1,
		file: '2027-03-10_harbor-expo.png',
		link: 'https://harbor.example',
		source: 'upload:aaaaaaaaaaaaaaaaaaaaaaaa.png',
		...parts
	};
}

const LIBRARY = [
	banner({ id: 'b', file: '2027-05-01_port-day.png', link: 'https://port.example' }),
	banner({ id: 'a' }),
	banner({
		id: 'c',
		folder: 'yearly',
		name: 'Christmas',
		date: '12-25',
		file: '12-25_christmas.png',
		link: 'https://christmas.example'
	})
];

function draw(library: LibraryBannerType[] = LIBRARY) {
	const signature = toState({ library, uploading: '', problem: '', addBanner: vi.fn() });
	const rows = { helpOf: () => 'Help.' } as unknown as RowsState;
	render(
		withRows(SignatureLibrary, () => rows),
		{
			props: { signature: signature as unknown as SignatureState, class: 'mt-4' }
		}
	);
}

describe('the Banner library list', () => {
	it('shows each folder in order, each banner by its file name with its small picture and its link', () => {
		draw();
		const section = screen.getByRole('region', { name: 'Banner library' });
		const folders = within(section).getAllByRole('list');

		expect(folders.map((each) => each.getAttribute('aria-label'))).toEqual([
			'Banner',
			'Campaign',
			'Yearly'
		]);
		expect(within(folders[0]).queryAllByRole('listitem')).toHaveLength(0);
		const campaign = within(folders[1]).getAllByRole('listitem');
		expect(campaign.map((each) => each.textContent)).toEqual([
			expect.stringContaining('2027-03-10_harbor-expo.png'),
			expect.stringContaining('2027-05-01_port-day.png')
		]);
		expect(campaign[0].textContent).toContain('https://harbor.example');
		expect(campaign[0].querySelector('img')?.getAttribute('src')).toBe(
			'/email/banners/campaign/2027-03-10_harbor-expo.png'
		);
		expect(within(folders[2]).getByRole('listitem').textContent).toContain('12-25_christmas.png');
		expect(section.classList.contains('mt-4')).toBe(true);
	});

	it('says a folder is empty, and opens the window that adds a banner on Add banner', async () => {
		draw([]);

		expect(screen.getAllByText('No banners yet.')).toHaveLength(3);
		expect(screen.queryByRole('dialog')).toBeNull();
		await fireEvent.click(screen.getByRole('button', { name: 'Add banner' }));
		expect(screen.getByRole('dialog', { name: 'Add a Banner' })).toBeTruthy();
	});
});
