// The Campaigns list in an Email Signature's Banners (#606, #607), an Admin's: each scheduled campaign in the order
// they win, with its days, who it is for and a mark while it runs, then "Everyone else", the company banner, and Add
// campaign. A tap opens a campaign's window, where the Admin sets its name, banner, link, days, whether it comes
// back every year and who it covers, each input with its help ?; where it clashes with another of its kind the
// window names who they share and asks which one wins. Save hands the change to the signature's state, closing once
// it is kept, and Delete asks first.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vite-plus/test';
import { toState } from '../../../test-state.svelte';
import SignatureCampaigns from './signature-campaigns.svelte';
import { toLiveDay } from './signature.live';
import type { SignatureState } from './signature.state.svelte';
import type { CampaignPartsType, CampaignType } from './signature.types';
import { type LookState, type RowsState, withLook, withRows } from '#lib/app';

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
const ANN = 'team:11111111-1111-4111-8111-111111111111';
const BOB = 'team:22222222-2222-4222-8222-222222222222';
const OPS = 'mailbox:operations';
const SIGNATURES = [
	{ owner: ANN, name: 'Ann Lee', isMailbox: false },
	{ owner: BOB, name: 'Bob Ray', isMailbox: false },
	{ owner: OPS, name: 'Operations', isMailbox: true }
];
const HELP: Record<string, string> = {
	'campaign.name': 'What it is called.',
	'campaign.banner': 'The banner picture.',
	'campaign.link': 'Where a tap goes.',
	'campaign.starts': 'Its first day.',
	'campaign.ends': 'Its last day.',
	'campaign.repeats': 'Once or every year.',
	'campaign.for': 'Who it covers.',
	'campaign.signatures': 'The signatures.',
	'campaign.winner': 'Which one wins.'
};

// A day on the team's clock, so many days from today.
function day(offset: number) {
	return toLiveDay(new Date(Date.now() + offset * 86_400_000));
}

function campaign(
	parts: Partial<CampaignType & { preview: string }> = {}
): CampaignType & { preview: string } {
	return {
		id: 'christmas',
		kind: 'yearly',
		name: 'Christmas',
		banner: MAP.source,
		link: 'https://christmas.example',
		start: '2026-12-01',
		end: '2026-12-25',
		isEveryone: true,
		picked: [],
		leftOut: [BOB],
		rank: 1,
		preview: MAP.preview,
		...parts
	};
}

const EXPO = campaign({
	id: 'expo',
	kind: 'once',
	name: 'Breakbulk',
	banner: SHOW.source,
	link: SHOW.link,
	start: day(-1),
	end: day(1),
	isEveryone: false,
	picked: [ANN, OPS],
	leftOut: [],
	preview: SHOW.preview
});

function draw(scheduled: CampaignPartsType['scheduled'] = [], isKept = true) {
	const saveCampaign = vi.fn(async () => {
		if (!isKept) signature.problem = 'That banner could not be read. Try another one.';
		return isKept;
	});
	const signature = toState({
		campaigns: {
			scheduled,
			signatures: SIGNATURES,
			company: { ...MAP, original: 'https://pictures.example/map-big.png' },
			banners: [MAP, SHOW]
		} satisfies CampaignPartsType,
		busy: '',
		uploading: '',
		problem: '',
		saveCampaign,
		uploadCampaign: vi.fn()
	});
	const rows = { helpOf: (key: string) => HELP[key] ?? '' } as unknown as RowsState;
	const look = toState({ asking: undefined as { title: string; onyes: () => void } | undefined });
	const confirm = vi.fn((ask: { title: string; onyes: () => void }) => (look.asking = ask));
	const state = () => ({ ...look, confirm }) as unknown as LookState;
	render(
		withRows(withLook(SignatureCampaigns, state), () => rows),
		{ props: { signature: signature as unknown as SignatureState } }
	);
	return { saveCampaign, confirm };
}

async function open(row: RegExp, label: string) {
	await fireEvent.click(screen.getByRole('button', { name: row }));
	return screen.getByRole('dialog', { name: label });
}

async function pick(dialog: HTMLElement, field: string, option: RegExp) {
	await fireEvent.click(within(dialog).getByRole('button', { name: field }));
	await fireEvent.click(screen.getByRole('option', { name: option }));
}

async function type(dialog: HTMLElement, field: string, value: string) {
	await fireEvent.input(within(dialog).getByLabelText(field), { target: { value } });
}

describe('the Campaigns list', () => {
	it('ends with Everyone else, showing the company banner and its name', () => {
		draw();
		const row = screen.getByRole('button', { name: /Everyone else/ });

		expect(row.textContent).toContain('Trident cubed map');
		expect(row.querySelector('img')?.getAttribute('src')).toBe(MAP.preview);
		expect(screen.queryByRole('dialog')).toBeNull();
	});

	it('lists each campaign above it in the order they win, with its days and who it is for', () => {
		draw([campaign(), EXPO]);
		const rows = within(screen.getByRole('list')).getAllByRole('button');

		expect(rows.map((row) => row.textContent)).toEqual([
			expect.stringContaining('Breakbulk'),
			expect.stringContaining('Christmas'),
			expect.stringContaining('Everyone else')
		]);
		expect(rows[0].textContent).toContain('2 signatures');
		expect(rows[0].querySelector('img')?.getAttribute('src')).toBe(SHOW.preview);
		expect(rows[1].textContent).toContain('Dec 1 to Dec 25, every year');
		expect(rows[1].textContent).toContain('Everyone but 1');
	});

	it('marks a campaign while it runs, and no other', () => {
		draw([campaign({ start: day(10), end: day(12) }), EXPO]);
		const [expo, christmas] = within(screen.getByRole('list')).getAllByRole('button');

		expect(expo.textContent).toContain('Running now');
		expect(christmas.textContent).not.toContain('Running now');
	});
});

describe('the company banner’s window', () => {
	it('opens on a tap, with its banner and link alone, each with its help ?', async () => {
		draw();
		const dialog = await open(/Everyone else/, 'Company Banner');

		expect(within(dialog).getByRole('button', { name: 'Banner' }).textContent).toContain(
			'Trident cubed map'
		);
		expect((within(dialog).getByLabelText('Link') as HTMLInputElement).value).toBe(
			'https://tridentcubed.com'
		);
		expect(within(dialog).getByRole('button', { name: 'What goes in Banner?' })).toBeTruthy();
		expect(within(dialog).getByRole('button', { name: 'What goes in Link?' })).toBeTruthy();
		expect(within(dialog).queryByLabelText('Name')).toBeNull();
		expect(within(dialog).queryByRole('button', { name: 'Delete' })).toBeNull();
	});

	it('saves the banner picked, with that banner’s own link, and closes once it is kept', async () => {
		const { saveCampaign } = draw();
		const dialog = await open(/Everyone else/, 'Company Banner');

		await pick(dialog, 'Banner', /Breakbulk 2026/);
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
		const dialog = await open(/Everyone else/, 'Company Banner');

		await type(dialog, 'Link', ' show.example/expo ');
		await fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

		expect(saveCampaign).toHaveBeenCalledWith({
			kind: 'default',
			banner: 'drive:1Map',
			link: 'show.example/expo'
		});
	});

	it('stays open and says why when the change is not kept', async () => {
		draw([], false);
		const dialog = await open(/Everyone else/, 'Company Banner');

		await fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

		await waitFor(() =>
			expect(within(dialog).getByRole('alert').textContent).toContain('could not be read')
		);
		expect(screen.getByRole('dialog', { name: 'Company Banner' })).toBeTruthy();
	});
});

describe('adding a campaign', () => {
	it('opens an empty window with every input and its help ?, for everyone to start with', async () => {
		draw();
		const dialog = await open(/Add campaign/, 'Add a Campaign');

		for (const label of ['Name', 'Banner', 'Link', 'Starts', 'Ends', 'Repeats', 'For']) {
			expect(within(dialog).getByRole('button', { name: `What goes in ${label}?` })).toBeTruthy();
		}
		expect(within(dialog).getByRole('button', { name: 'What goes in Signatures?' })).toBeTruthy();
		expect(within(dialog).getByRole('button', { name: 'Repeats' }).textContent).toContain('Once');
		expect(within(dialog).getByRole('button', { name: 'For' }).textContent).toContain('Everyone');
		// Everyone is ticked to start.
		expect(within(dialog).getByRole('button', { name: 'Signatures' }).textContent).toContain(
			'3 signatures'
		);
		expect(within(dialog).queryByRole('button', { name: 'Delete' })).toBeNull();
	});

	it('saves what was set: a yearly campaign for everyone, with the ones unticked left out', async () => {
		const { saveCampaign } = draw();
		const dialog = await open(/Add campaign/, 'Add a Campaign');

		await type(dialog, 'Name', ' Christmas ');
		await pick(dialog, 'Banner', /Breakbulk 2026/);
		await type(dialog, 'Starts', '2026-12-01');
		await type(dialog, 'Ends', '2026-12-25');
		await pick(dialog, 'Repeats', /Every year/);
		await pick(dialog, 'Signatures', /Bob Ray/);
		await fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

		expect(saveCampaign).toHaveBeenCalledWith({
			kind: 'yearly',
			name: 'Christmas',
			banner: 'drive:1Show',
			link: 'https://show.example',
			start: '2026-12-01',
			end: '2026-12-25',
			isEveryone: true,
			picked: [],
			leftOut: [BOB],
			losesTo: []
		});
		await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
	});

	it('starts with no one ticked for only the ones picked, and saves those', async () => {
		const { saveCampaign } = draw();
		const dialog = await open(/Add campaign/, 'Add a Campaign');

		await type(dialog, 'Name', 'Breakbulk');
		await pick(dialog, 'Banner', /Breakbulk 2026/);
		await type(dialog, 'Starts', '2027-03-03');
		await type(dialog, 'Ends', '2027-03-06');
		await pick(dialog, 'For', /Only the ones I pick/);
		expect(within(dialog).getByRole('button', { name: 'Signatures' }).textContent).not.toContain(
			'signatures'
		);
		await pick(dialog, 'Signatures', /Ann Lee/);
		// The list stays open while several are ticked.
		await fireEvent.click(screen.getByRole('option', { name: /Operations/ }));
		await fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

		expect(saveCampaign).toHaveBeenCalledWith(
			expect.objectContaining({ kind: 'once', isEveryone: false, picked: [ANN, OPS], leftOut: [] })
		);
	});

	it('says what is missing and sends nothing until it can be saved', async () => {
		const { saveCampaign } = draw();
		const dialog = await open(/Add campaign/, 'Add a Campaign');

		await fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

		expect(within(dialog).getByRole('alert').textContent).toContain('Give the campaign a name.');
		expect(saveCampaign).not.toHaveBeenCalled();
	});
});

describe('two campaigns that clash', () => {
	const christmas = campaign({ leftOut: [] });

	async function addSale() {
		const dialog = await open(/Add campaign/, 'Add a Campaign');
		await type(dialog, 'Name', 'Winter sale');
		await pick(dialog, 'Banner', /Breakbulk 2026/);
		await type(dialog, 'Starts', '2026-12-20');
		await type(dialog, 'Ends', '2026-12-31');
		return dialog;
	}

	it('show only once they are of one kind, with the names they share, the one being saved winning', async () => {
		const { saveCampaign } = draw([christmas]);
		const dialog = await addSale();

		// A one-time campaign simply wins over a yearly one.
		expect(within(dialog).queryByText(/also running then/)).toBeNull();

		await pick(dialog, 'Repeats', /Every year/);
		const said = within(dialog).getByText(/also running then/).textContent ?? '';
		expect(said.replace(/\s+/g, ' ')).toContain(
			'Christmas is also running then for Ann Lee, Bob Ray and Operations.'
		);
		expect(
			within(dialog).getByRole('button', { name: 'Which one should they see?' }).textContent
		).toContain('Winter sale');

		await fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
		expect(saveCampaign).toHaveBeenCalledWith(expect.objectContaining({ losesTo: [] }));
	});

	it('go away when they no longer share a signature', async () => {
		draw([christmas]);
		const dialog = await addSale();
		await pick(dialog, 'Repeats', /Every year/);

		await pick(dialog, 'For', /Only the ones I pick/);

		expect(within(dialog).queryByText(/also running then/)).toBeNull();
	});

	it('send the other one as the winner when the Admin picks it', async () => {
		const { saveCampaign } = draw([christmas]);
		const dialog = await addSale();
		await pick(dialog, 'Repeats', /Every year/);

		await pick(dialog, 'Which one should they see?', /Christmas/);
		await fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

		expect(saveCampaign).toHaveBeenCalledWith(expect.objectContaining({ losesTo: ['christmas'] }));
	});
});

describe('changing a campaign', () => {
	it('opens it on a tap as it is kept, and saves it under its id', async () => {
		const { saveCampaign } = draw([campaign(), EXPO]);
		const dialog = await open(/Breakbulk/, 'Campaign');

		expect((within(dialog).getByLabelText('Name') as HTMLInputElement).value).toBe('Breakbulk');
		expect((within(dialog).getByLabelText('Starts') as HTMLInputElement).value).toBe(day(-1));
		expect(within(dialog).getByRole('button', { name: 'For' }).textContent).toContain(
			'Only the ones I pick'
		);
		expect(within(dialog).getByRole('button', { name: 'Signatures' }).textContent).toContain(
			'2 signatures'
		);

		await type(dialog, 'Name', 'Breakbulk Americas');
		await fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

		expect(saveCampaign).toHaveBeenCalledWith(
			expect.objectContaining({ id: 'expo', kind: 'once', name: 'Breakbulk Americas' })
		);
	});

	it('deletes it only after asking, with the app’s own confirm', async () => {
		const { saveCampaign, confirm } = draw([EXPO]);
		const dialog = await open(/Breakbulk/, 'Campaign');

		await fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

		expect(saveCampaign).not.toHaveBeenCalled();
		expect(confirm).toHaveBeenCalledWith(
			expect.objectContaining({ title: 'Delete Breakbulk?', note: expect.any(String) })
		);
		confirm.mock.calls[0][0].onyes();
		expect(saveCampaign).toHaveBeenCalledWith({ kind: 'delete', id: 'expo' });
		await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
	});
});
