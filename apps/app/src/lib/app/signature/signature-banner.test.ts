// The window an Admin adds a banner to the Banner library in (#625): its picture, Folder, Name, Date, Version and Link,
// each input with its help ?, the file name the app builds shown as it is typed, what is missing said before anything
// is sent, and the server's refusal said in the window, which closes once the banner is kept.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vite-plus/test';
import { toState } from '../../../test-state.svelte';
import SignatureBanner from './signature-banner.svelte';
import type { SignatureState } from './signature.state.svelte';
import type { LibraryBannerType } from './signature.types';
import { type RowsState, withRows } from '#lib/app';

const HELP: Record<string, string> = {
	'library.folder': 'Where it is kept.',
	'library.name': 'What it is about.',
	'library.date': 'The day of its event.',
	'library.version': 'Its version.',
	'library.link': 'Where a tap goes.'
};

const TAKEN: LibraryBannerType = {
	id: 'a',
	folder: 'campaign',
	name: 'Harbor Expo',
	date: '2027-03-10',
	version: 1,
	file: '2027-03-10_harbor-expo.png',
	link: 'https://harbor.example',
	source: 'upload:aaaaaaaaaaaaaaaaaaaaaaaa.png'
};

function draw(reason = '') {
	const addBanner = vi.fn(async () => reason);
	const onclose = vi.fn();
	const signature = toState({ library: [TAKEN], uploading: '', problem: '', addBanner });
	const rows = { helpOf: (key: string) => HELP[key] ?? '' } as unknown as RowsState;
	render(
		withRows(SignatureBanner, () => rows),
		{
			props: { signature: signature as unknown as SignatureState, onclose }
		}
	);
	return { addBanner, onclose, dialog: screen.getByRole('dialog', { name: 'Add a Banner' }) };
}

const PICTURE = new File([new Uint8Array([1, 2, 3])], 'expo.png', { type: 'image/png' });

async function type(dialog: HTMLElement, field: string, value: string) {
	await fireEvent.input(within(dialog).getByLabelText(field), { target: { value } });
}

async function pick(dialog: HTMLElement, field: string, option: RegExp) {
	await fireEvent.click(within(dialog).getByRole('button', { name: field }));
	await fireEvent.click(screen.getByRole('option', { name: option }));
}

async function fill(dialog: HTMLElement) {
	await fireEvent.change(within(dialog).getByLabelText('Banner picture'), {
		target: { files: [PICTURE] }
	});
	await type(dialog, 'Name', 'Breakbulk Europe');
	await type(dialog, 'Date', '2026-06-16');
	await type(dialog, 'Link', 'europe.example');
}

describe('adding a banner to the library', () => {
	it('asks for its folder, name, date, version and link, each with its help ?', () => {
		const { dialog } = draw();

		for (const label of ['Folder', 'Name', 'Date', 'Version', 'Link']) {
			expect(within(dialog).getByRole('button', { name: `What goes in ${label}?` })).toBeTruthy();
		}
		expect(within(dialog).getByRole('button', { name: 'Folder' }).textContent).toContain(
			'Campaign'
		);
		expect((within(dialog).getByLabelText('Version') as HTMLInputElement).value).toBe('1');
	});

	it('shows the file name the app builds as it is typed, with no date for a general banner', async () => {
		const { dialog } = draw();

		await fill(dialog);
		expect(within(dialog).getByRole('status').textContent).toContain(
			'campaign/2026-06-16_breakbulk-europe.png'
		);
		await type(dialog, 'Version', '2');
		expect(within(dialog).getByRole('status').textContent).toContain(
			'campaign/2026-06-16_breakbulk-europe_v2.png'
		);
		await pick(dialog, 'Folder', /Yearly/);
		expect(within(dialog).getByRole('status').textContent).toContain(
			'yearly/06-16_breakbulk-europe_v2.png'
		);
		await pick(dialog, 'Folder', /^Banner/);
		expect(within(dialog).queryByLabelText('Date')).toBeNull();
		expect(within(dialog).getByRole('status').textContent).toContain(
			'banner/breakbulk-europe_v2.png'
		);
	});

	it('sends the picture and what was typed, and closes once it is kept', async () => {
		const { dialog, addBanner, onclose } = draw();

		await fill(dialog);
		await fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }));

		expect(addBanner).toHaveBeenCalledWith(PICTURE, {
			folder: 'campaign',
			name: 'Breakbulk Europe',
			date: '2026-06-16',
			version: 1,
			link: 'europe.example'
		});
		await waitFor(() => expect(onclose).toHaveBeenCalled());
	});

	it('says what is missing, or a name already taken, and sends nothing', async () => {
		const { dialog, addBanner } = draw();

		await fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }));
		expect(within(dialog).getByRole('alert').textContent).toContain('Pick the banner’s picture.');

		await fill(dialog);
		await type(dialog, 'Name', 'Harbor Expo');
		await type(dialog, 'Date', '2027-03-10');
		await fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }));
		expect(within(dialog).getByRole('alert').textContent).toContain(
			'2027-03-10_harbor-expo.png is already in the campaign folder.'
		);
		expect(addBanner).not.toHaveBeenCalled();
	});

	it('stays open and says why when the server does not keep it', async () => {
		const { dialog, onclose } = draw('That picture could not be read. Try another one.');

		await fill(dialog);
		await fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }));

		await waitFor(() =>
			expect(within(dialog).getByRole('alert').textContent).toContain('could not be read')
		);
		expect(onclose).not.toHaveBeenCalled();
	});
});
