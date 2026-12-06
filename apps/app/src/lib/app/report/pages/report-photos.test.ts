// #595 (Justin, 2026-12-02, the "Photo Details" prototype's F screen): each photo on a report page shows the day it was
// taken, with a calendar icon, bottom left, just above its description, on the description's dark fade and with no
// background of its own. A photo with only a day still gets the fade; a PDF gets none. The download prints what the
// page draws, so it waits while a photo's day is still on its way.
import { render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { stagePagesOf, type GroupType, type PhotoType } from '#lib/app';
import ReportPhotos from './report-photos.svelte';

const DESCRIBED = '11111111-1111-4111-8111-111111111111';
const DATED = '22222222-2222-4222-8222-222222222222';
const UNDATED = '33333333-3333-4333-8333-333333333333';
// Asked for in one test only: each file's details are asked for once and kept.
const UNASKED = '44444444-4444-4444-8444-444444444444';
const TAKEN = new Date(2026, 10, 14, 9, 42, 12).toISOString();
const SAID: Record<string, string | undefined> = {
	[DESCRIBED]: TAKEN,
	[DATED]: TAKEN,
	[UNDATED]: undefined,
	[UNASKED]: TAKEN
};

vi.mock('#lib/app/files/files.remote.js', () => ({
	askUpload: () => undefined,
	fetchFieldList: () => undefined,
	fetchFileDetails: async (id: string) => ({
		name: 'photo.jpg',
		original: { type: 'image/jpeg', size: 1000 },
		saved: { type: 'image/webp', size: 500 },
		carried: 'all',
		hasFieldList: false,
		isOriginalKept: false,
		taken: { from: 'file', at: SAID[id] }
	})
}));
vi.mock('#lib/app/pdf/pdf.state.svelte.js', () => ({
	pageShapeOf: () => ({ width: 595, height: 842 })
}));
vi.mock('#lib/app/pdf/pdf.utils.js', async (importOriginal) => ({
	...(await importOriginal<typeof import('#lib/app/pdf/pdf.utils.js')>()),
	pageOf: () => new Promise(() => {}),
	toDrawnWidth: (width: number) => width
}));

// jsdom lays nothing out: the page's room is given its size.
beforeEach(() => {
	vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(515);
	vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600);
});
afterEach(() => vi.restoreAllMocks());

function photo(id: string, more: Partial<PhotoType> = {}): PhotoType {
	return { id, src: `/files/${id}`, description: '', kind: 'photo', ...more } as PhotoType;
}

function show(photos: PhotoType[]) {
	const group = {
		id: 'g',
		title: 'Preloading',
		description: '',
		layout: 4,
		isEnabled: true,
		photos
	} as GroupType;
	const [page] = stagePagesOf(group);
	return render(ReportPhotos, { props: { group, page } });
}

describe('a photo on a report page', () => {
	it('shows the day it was taken just above its description', async () => {
		show([photo(DESCRIBED, { description: 'Lashing on the front' })]);

		const day = await screen.findByText('Nov 14, 2026');
		const caption = day.closest('figcaption');
		expect(caption?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
			'Nov 14, 2026 Lashing on the front'
		);
		expect(caption?.querySelector('[class*="icon-[mdi--calendar"]')).not.toBeNull();
		expect(day.closest('[data-photo-date]')?.className).not.toMatch(/\bbg-/);
	});

	it('shows its day on the fade with no description', async () => {
		show([photo(DATED)]);

		const day = await screen.findByText('Nov 14, 2026');
		expect(day.closest('figcaption')).not.toBeNull();
	});

	it('shows no fade for a photo with neither', async () => {
		const { container } = show([photo(UNDATED)]);

		await waitFor(() => expect(container.querySelector('[data-dating]')).toBeNull());
		expect(container.querySelector('figcaption')).toBeNull();
	});

	it('gives a PDF no day', async () => {
		const { container } = show([
			photo(DATED, { kind: 'pdf', source: `/files/${DATED}`, pageCount: 1 })
		]);

		expect(container.querySelector('[data-dating]')).toBeNull();
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(screen.queryByText('Nov 14, 2026')).toBeNull();
	});

	it('tells the download it is waiting while its day is on its way', async () => {
		const { container } = show([photo(UNASKED)]);

		expect(container.querySelector('figure[data-dating]')).not.toBeNull();
		await screen.findByText('Nov 14, 2026');
		expect(container.querySelector('[data-dating]')).toBeNull();
	});
});
