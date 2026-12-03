// The Banner library (#625): the file name the app builds for a banner from its folder, event date, name and version,
// what keeps a banner from being added, and how a library banner is offered and picked beside the Drive ones.
import { describe, expect, it } from 'vite-plus/test';
import {
	BANNER_COPIES,
	toBannerAddress,
	toBannerChoice,
	toBannerDate,
	toBannerFile,
	toBannerFolders,
	toBannerId,
	toBannerPick,
	toBannerProblem,
	toBannerSource
} from './signature.banner';
import type { BannerDraftType, LibraryBannerType } from './signature.types';

function draft(parts: Partial<BannerDraftType> = {}): BannerDraftType {
	return {
		folder: 'campaign',
		name: 'Breakbulk Europe',
		date: '2026-06-16',
		version: 1,
		link: 'https://show.example',
		...parts
	};
}

function banner(parts: Partial<LibraryBannerType> = {}): LibraryBannerType {
	return {
		id: '11111111-1111-4111-8111-111111111111',
		folder: 'campaign',
		name: 'Breakbulk Europe',
		date: '2026-06-16',
		version: 1,
		file: '2026-06-16_breakbulk-europe.png',
		link: 'https://show.example',
		source: 'upload:0123456789abcdef01234567.png',
		...parts
	};
}

describe('a library banner’s file name', () => {
	it('puts a one-time banner’s full date first, then its name', () => {
		expect(toBannerFile(draft())).toBe('2026-06-16_breakbulk-europe.png');
	});

	it('puts a yearly banner’s month and day first, whatever year was picked', () => {
		expect(toBannerFile(draft({ folder: 'yearly', name: 'Christmas', date: '12-25' }))).toBe(
			'12-25_christmas.png'
		);
		expect(toBannerFile(draft({ folder: 'yearly', name: 'Christmas', date: '2026-12-25' }))).toBe(
			'12-25_christmas.png'
		);
	});

	it('is the name alone for a general banner, with no date', () => {
		expect(toBannerFile(draft({ folder: 'banner', name: 'New Website', date: '2026-01-01' }))).toBe(
			'new-website.png'
		);
	});

	it('gives the first version no ending and a later one its number', () => {
		expect(toBannerFile(draft({ version: 2 }))).toBe('2026-06-16_breakbulk-europe_v2.png');
		expect(
			toBannerFile(draft({ folder: 'yearly', name: 'Christmas', date: '12-25', version: 2 }))
		).toBe('12-25_christmas_v2.png');
		expect(toBannerFile(draft({ folder: 'banner', name: 'New website', version: 3 }))).toBe(
			'new-website_v3.png'
		);
	});

	it('keeps lowercase letters and digits, a dash between words, accents and apostrophes dropped', () => {
		const names: [string, string][] = [
			['  Breakbulk   EUROPE!! ', 'breakbulk-europe.png'],
			['Café Noël', 'cafe-noel.png'],
			["O'Neill’s Day", 'oneills-day.png'],
			['TL Americas: Miami (2x)', 'tl-americas-miami-2x.png'],
			['under_score / slash', 'under-score-slash.png']
		];
		for (const [name, file] of names) {
			expect(toBannerFile(draft({ folder: 'banner', name })), name).toBe(file);
		}
	});

	it('is nothing until it has a name and, for a dated one, a real date', () => {
		expect(toBannerFile(draft({ name: ' !! ' }))).toBe('');
		expect(toBannerFile(draft({ date: '' }))).toBe('');
		expect(toBannerFile(draft({ date: '2026-02-30' }))).toBe('');
		expect(toBannerFile(draft({ folder: 'yearly', date: '13-01' }))).toBe('');
		expect(toBannerFile(draft({ folder: 'yearly', name: 'Leap', date: '02-29' }))).toBe(
			'02-29_leap.png'
		);
	});

	it('keeps the event date as its folder holds it', () => {
		expect(toBannerDate(draft())).toBe('2026-06-16');
		expect(toBannerDate(draft({ folder: 'yearly', date: '2027-12-25' }))).toBe('12-25');
		expect(toBannerDate(draft({ folder: 'banner' }))).toBeNull();
	});
});

describe('what keeps a banner from being added', () => {
	it('is nothing for a banner that can be added', () => {
		expect(toBannerProblem(draft())).toBe('');
		expect(toBannerProblem(draft({ folder: 'banner', date: '' }))).toBe('');
	});

	it('names what is missing, in the order the window asks', () => {
		expect(toBannerProblem(draft({ folder: 'other' as BannerDraftType['folder'] }))).toBe(
			'Pick the banner’s folder.'
		);
		expect(toBannerProblem(draft({ name: ' - ' }))).toBe('Give the banner a name.');
		expect(toBannerProblem(draft({ date: '' }))).toBe('Pick the day of its event.');
		expect(toBannerProblem(draft({ folder: 'yearly', date: '02-30' }))).toBe(
			'Pick the month and day of its event.'
		);
		expect(toBannerProblem(draft({ version: 0 }))).toBe(
			'The version is a whole number from 1 to 99.'
		);
		expect(toBannerProblem(draft({ version: 1.5 }))).toBe(
			'The version is a whole number from 1 to 99.'
		);
		expect(toBannerProblem(draft({ link: ' ' }))).toBe('Give the banner its link.');
		expect(toBannerProblem(draft({ link: 'not a link' }))).toBe(
			'That banner link is not an address.'
		);
	});

	it('refuses a name already taken in its folder, and takes it in another folder or as another version', () => {
		const taken = [banner()];

		expect(toBannerProblem(draft({ name: 'breakbulk  europe' }), taken)).toBe(
			'2026-06-16_breakbulk-europe.png is already in the campaign folder. Give it another name or version.'
		);
		expect(toBannerProblem(draft({ version: 2 }), taken)).toBe('');
		expect(
			toBannerProblem(draft({ folder: 'banner' }), [
				banner({ file: 'breakbulk-europe.png', folder: 'campaign' })
			])
		).toBe('');
	});
});

describe('a library banner as a pick', () => {
	it('is named by its id, and read back from that name alone', () => {
		const pick = toBannerPick(banner().id);

		expect(pick).toBe('library:11111111-1111-4111-8111-111111111111');
		expect(toBannerId(pick)).toBe(banner().id);
		expect(toBannerId('drive:1Map')).toBeUndefined();
		expect(toBannerId('upload:0123456789abcdef01234567.png')).toBeUndefined();
	});

	it('answers at its clean address, which its small picture is', () => {
		expect(toBannerAddress('yearly', '12-25_christmas.png')).toBe(
			'/email/banners/yearly/12-25_christmas.png'
		);
		expect(toBannerChoice(banner())).toEqual({
			source: 'library:11111111-1111-4111-8111-111111111111',
			label: '2026-06-16_breakbulk-europe.png',
			preview: '/email/banners/campaign/2026-06-16_breakbulk-europe.png',
			link: 'https://show.example'
		});
	});

	it('is made from its kept upload, while any other pick is made from itself', () => {
		const library = [banner()];

		expect(toBannerSource(toBannerPick(banner().id), library)).toBe(banner().source);
		expect(toBannerSource('drive:1Map', library)).toBe('drive:1Map');
		// One not in the library is left as it is, and is never made.
		expect(toBannerSource('library:gone', library)).toBe('library:gone');
	});
});

describe('the library by folder', () => {
	it('lists the three folders in order, each banner sorted by its file name', () => {
		const later = banner({ id: 'b', file: '2026-11-18_breakbulk-asia.png' });
		const earlier = banner({ id: 'a', file: '2026-02-04_breakbulk-middle-east.png' });
		const christmas = banner({
			id: 'c',
			folder: 'yearly',
			file: '12-25_christmas.png',
			date: '12-25'
		});

		const folders = toBannerFolders([later, christmas, earlier]);

		expect(folders.map((each) => [each.folder, each.banners.map((one) => one.id)])).toEqual([
			['banner', []],
			['campaign', ['a', 'b']],
			['yearly', ['c']]
		]);
		expect(folders.map((each) => each.label)).toEqual(['Banner', 'Campaign', 'Yearly']);
	});
});

describe('the Google Drive banners copied into the library once', () => {
	it('are the ten Justin approved, each under the name the builder makes', () => {
		expect(
			BANNER_COPIES.map((each) => [each.drive, `${each.folder}/${toBannerFile(each)}`])
		).toEqual([
			['breakbulk-2026.png', 'banner/breakbulk-2026.png'],
			['new-website.png', 'banner/new-website.png'],
			['trident-cubed-map.png', 'banner/trident-cubed-map.png'],
			['tl-americas-miami-2x.png', 'campaign/2025-11-11_tl-americas-miami.png'],
			['breakbulk-2026-middle-east.png', 'campaign/2026-02-04_breakbulk-middle-east.png'],
			['joc-conf-nola.png', 'campaign/2026-04-20_joc-conf-nola.png'],
			['breakbulk-2026-europe.png', 'campaign/2026-06-16_breakbulk-europe.png'],
			['2026-breakbulk-europe.png', 'campaign/2026-06-16_breakbulk-europe_v2.png'],
			['breakbulk-2026-americas.png', 'campaign/2026-09-22_breakbulk-americas.png'],
			['breakbulk-2026-asia.png', 'campaign/2026-11-18_breakbulk-asia.png']
		]);
	});
});
