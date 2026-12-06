// Campaigns (#606, #607): what an Admin sees of them, the company banner and the banners one can be set to; and the
// scheduled ones' rules: who one covers, which ones a signature's live record lists and in what order, which ones
// clash and for whom, how a pick between two is kept, and how one reads in the list; and the one a signature shows
// now, as the note its owner reads (#608).
import { describe, expect, it } from 'vite-plus/test';
import {
	isCampaignFor,
	toCampaignAudience,
	toCampaignBanners,
	toCampaignClashes,
	toCampaignDays,
	toCampaignLive,
	toCampaignNames,
	toCampaignNote,
	toCampaignNotePlace,
	toCampaignParts,
	toCampaignProblem,
	toCampaignRanks,
	toCampaignRunning
} from './signature.campaign';
import { DEFAULT_BANNER } from './signature.constants';
import type { CampaignSignatureType, CampaignType, LibraryBannerType } from './signature.types';
import { toCompanyBanner, toSheets } from './signature.utils';

const UPLOAD = 'upload:0123456789abcdef01234567.png';
const sheets = toSheets({
	people: [],
	mailboxes: [],
	banners: [
		{ banner: DEFAULT_BANNER.name, href: 'https://tridentcubed.com', fileId: '1Map' },
		{ banner: 'breakbulk-2026.png', href: 'https://breakbulk.example', fileId: '1Breakbulk' }
	],
	social: []
});

describe('the banners a campaign can show', () => {
	it('are every banner in the Email Banners folder', () => {
		expect(toCampaignBanners(sheets)).toEqual([
			{
				source: 'drive:1Map',
				label: 'Trident cubed map',
				preview: 'https://lh3.googleusercontent.com/d/1Map=w600',
				link: 'https://tridentcubed.com'
			},
			{
				source: 'drive:1Breakbulk',
				label: 'Breakbulk 2026',
				preview: 'https://lh3.googleusercontent.com/d/1Breakbulk=w600',
				link: 'https://breakbulk.example'
			}
		]);
	});

	it('then any in use that the folder does not hold: an upload, or a banner taken out of the folder', () => {
		const banners = toCampaignBanners(sheets, [UPLOAD, 'drive:1Breakbulk', 'drive:1Gone', UPLOAD]);

		expect(banners.slice(2)).toEqual([
			{
				source: UPLOAD,
				label: 'Uploaded banner',
				preview: '/api/signature?upload=0123456789abcdef01234567.png'
			},
			{
				source: 'drive:1Gone',
				label: 'Earlier banner',
				preview: 'https://lh3.googleusercontent.com/d/1Gone=w600'
			}
		]);
	});
});

describe('what an Admin sees of the campaigns', () => {
	it('is the company banner with its name and pictures, and the banners to pick from', () => {
		const parts = toCampaignParts(sheets, toCompanyBanner(sheets));

		expect(parts.company).toEqual({
			source: 'drive:1Map',
			link: 'https://tridentcubed.com',
			label: 'Trident cubed map',
			preview: 'https://lh3.googleusercontent.com/d/1Map=w600',
			original: 'https://lh3.googleusercontent.com/d/1Map=w1600'
		});
		expect(parts.banners).toEqual(toCampaignBanners(sheets));
	});

	it('offers the company banner itself when it is an upload', () => {
		const company = toCompanyBanner(sheets, { banner: UPLOAD, link: 'https://expo.example' });
		const parts = toCampaignParts(sheets, company);

		expect(parts.company).toMatchObject({
			source: UPLOAD,
			link: 'https://expo.example',
			label: 'Uploaded banner'
		});
		expect(parts.banners.map((each) => each.source)).toEqual([
			'drive:1Map',
			'drive:1Breakbulk',
			UPLOAD
		]);
	});
});

describe('the Banner library in what an Admin picks a campaign’s banner from (#625)', () => {
	const EUROPE: LibraryBannerType = {
		id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
		folder: 'campaign',
		name: 'Breakbulk Europe',
		date: '2026-06-16',
		version: 1,
		file: '2026-06-16_breakbulk-europe.png',
		link: 'https://europe.example',
		source: UPLOAD
	};
	const PICK = `library:${EUROPE.id}`;

	it('offers each library banner first, with its own link, then every Drive banner as before', () => {
		expect(toCampaignBanners(sheets, [], [EUROPE])).toEqual([
			{
				source: PICK,
				label: '2026-06-16_breakbulk-europe.png',
				preview: '/email/banners/campaign/2026-06-16_breakbulk-europe.png',
				link: 'https://europe.example'
			},
			...toCampaignBanners(sheets)
		]);
	});

	it('shows a company banner or a campaign set to one with its name and its pictures', () => {
		const company = toCompanyBanner(sheets, { banner: PICK, link: EUROPE.link });
		const expo = { ...campaign({ id: 'expo', banner: PICK }), preview: '' };

		const parts = toCampaignParts(sheets, company, [expo], [], [EUROPE]);

		expect(parts.company).toEqual({
			source: PICK,
			link: 'https://europe.example',
			label: '2026-06-16_breakbulk-europe.png',
			preview: '/email/banners/campaign/2026-06-16_breakbulk-europe.png',
			original: '/api/signature?upload=0123456789abcdef01234567.png'
		});
		expect(parts.scheduled[0].preview).toBe(
			'/email/banners/campaign/2026-06-16_breakbulk-europe.png'
		);
		expect(parts.banners.map((each) => each.source)).toEqual([
			PICK,
			'drive:1Map',
			'drive:1Breakbulk'
		]);
	});
});

const ANN = 'team:11111111-1111-4111-8111-111111111111';
const BOB = 'team:22222222-2222-4222-8222-222222222222';
const CAT = 'team:33333333-3333-4333-8333-333333333333';
const OPS = 'mailbox:operations';
const SIGNATURES: CampaignSignatureType[] = [
	{ owner: ANN, name: 'Ann Lee', isMailbox: false },
	{ owner: BOB, name: 'Bob Ray', isMailbox: false },
	{ owner: CAT, name: 'Cat Poe', isMailbox: false },
	{ owner: OPS, name: 'Operations', isMailbox: true }
];
const EVERYONE = ['Ann Lee', 'Bob Ray', 'Cat Poe', 'Operations'];

function campaign(parts: Partial<CampaignType> = {}): CampaignType {
	return {
		id: 'christmas',
		kind: 'yearly',
		name: 'Christmas',
		banner: 'drive:1Christmas',
		link: 'https://christmas.example',
		start: '2026-12-01',
		end: '2026-12-25',
		isEveryone: true,
		picked: [],
		leftOut: [],
		rank: 0,
		...parts
	};
}

const CHRISTMAS = campaign();
const EXPO = campaign({
	id: 'expo',
	kind: 'once',
	name: 'Breakbulk',
	banner: 'drive:1Breakbulk',
	link: 'https://breakbulk.example',
	start: '2026-12-10',
	end: '2026-12-12',
	isEveryone: false,
	picked: [ANN, BOB, OPS]
});

function sale(parts: Partial<CampaignType> = {}) {
	return campaign({
		id: 'sale',
		name: 'Winter sale',
		start: '2026-12-20',
		end: '2027-01-05',
		...parts
	});
}

describe('who a campaign covers', () => {
	it('is everyone, new people too, but those left out', () => {
		const forAll = campaign({ leftOut: [BOB] });

		expect(isCampaignFor(forAll, ANN)).toBe(true);
		expect(isCampaignFor(forAll, OPS)).toBe(true);
		expect(isCampaignFor(forAll, 'team:someone-new')).toBe(true);
		expect(isCampaignFor(forAll, BOB)).toBe(false);
	});

	it('is only those picked, never anyone added later', () => {
		expect(isCampaignFor(EXPO, ANN)).toBe(true);
		expect(isCampaignFor(EXPO, OPS)).toBe(true);
		expect(isCampaignFor(EXPO, CAT)).toBe(false);
		expect(isCampaignFor(EXPO, 'team:someone-new')).toBe(false);
		// A list left from when it was for everyone leaves no one out of a picked one.
		expect(isCampaignFor({ ...EXPO, leftOut: [ANN] }, ANN)).toBe(true);
	});
});

describe('the campaigns a signature’s live record lists', () => {
	const made = [
		{ ...CHRISTMAS, file: 'cccccccccccccccccccccccc.png' },
		{ ...EXPO, file: 'eeeeeeeeeeeeeeeeeeeeeeee.png' }
	];

	it('are the ones that cover it, a one-time campaign before a yearly one', () => {
		expect(toCampaignLive(made, ANN)).toEqual([
			{
				id: 'expo',
				kind: 'once',
				start: '2026-12-10',
				end: '2026-12-12',
				file: 'eeeeeeeeeeeeeeeeeeeeeeee.png',
				link: 'https://breakbulk.example'
			},
			{
				id: 'christmas',
				kind: 'yearly',
				start: '2026-12-01',
				end: '2026-12-25',
				file: 'cccccccccccccccccccccccc.png',
				link: 'https://christmas.example'
			}
		]);
		expect(toCampaignLive(made, CAT).map((each) => each.id)).toEqual(['christmas']);
		expect(toCampaignLive([{ ...made[0], leftOut: [CAT] }, made[1]], CAT)).toEqual([]);
	});

	it('put the higher rank first between two of one kind', () => {
		const summer = { ...campaign({ id: 'summer', rank: 2 }), file: 'dddddddddddddddddddddddd.png' };
		const winter = { ...sale({ rank: 3 }), file: 'ffffffffffffffffffffffff.png' };

		expect(toCampaignLive([made[0], summer, winter, made[1]], ANN).map((each) => each.id)).toEqual([
			'expo',
			'sale',
			'summer',
			'christmas'
		]);
	});

	it('keep the picture a campaign had when its banner cannot be made just now, and leave out one never made', () => {
		const unmade = [CHRISTMAS, EXPO];
		const kept = toCampaignLive(made, ANN).slice(1);

		expect(toCampaignLive(unmade, ANN, kept)).toEqual(kept);
		expect(toCampaignLive(unmade, ANN)).toEqual([]);
	});
});

describe('two campaigns clashing', () => {
	it('takes the same kind, days that overlap and a signature they share, and names who they share', () => {
		expect(toCampaignClashes(sale(), [CHRISTMAS, EXPO], SIGNATURES)).toEqual([
			{ campaign: CHRISTMAS, names: EVERYONE, isWinning: true }
		]);
		const picked = sale({ isEveryone: false, picked: [CAT, OPS] });
		expect(toCampaignClashes(picked, [CHRISTMAS], SIGNATURES)[0].names).toEqual([
			'Cat Poe',
			'Operations'
		]);
	});

	it('is no clash for another kind, for days apart, or with no one shared', () => {
		const event = sale({ kind: 'once', start: '2026-12-10', end: '2026-12-12' });
		const forAnn = sale({ isEveryone: false, picked: [ANN] });

		// A one-time campaign simply wins over a yearly one.
		expect(toCampaignClashes(event, [CHRISTMAS], SIGNATURES)).toEqual([]);
		expect(toCampaignClashes(sale({ start: '2026-12-26' }), [CHRISTMAS], SIGNATURES)).toEqual([]);
		expect(toCampaignClashes(forAnn, [campaign({ leftOut: [ANN] })], SIGNATURES)).toEqual([]);
		expect(
			toCampaignClashes({ ...event, isEveryone: false, picked: [CAT] }, [EXPO], SIGNATURES)
		).toEqual([]);
	});

	it('reads a yearly campaign’s days by month and day, over New Year too', () => {
		const newYear = campaign({ id: 'newyear', start: '2024-12-28', end: '2025-01-03' });
		const early = sale({ start: '2030-01-02', end: '2030-01-10' });
		const later = sale({ start: '2030-01-04', end: '2030-01-10' });

		expect(toCampaignClashes(early, [newYear], SIGNATURES)).toHaveLength(1);
		expect(toCampaignClashes(later, [newYear], SIGNATURES)).toEqual([]);
		// The same days of another year are no clash for two one-time campaigns.
		const nextYear = sale({ kind: 'once', start: '2027-12-10', end: '2027-12-12' });
		expect(toCampaignClashes(nextYear, [EXPO], SIGNATURES)).toEqual([]);
	});

	it('never clashes with itself, and shows the pick made before for a clash it already had', () => {
		const kept = [sale({ rank: 1 }), campaign({ rank: 2 })];

		expect(toCampaignClashes(sale({ name: 'Winter sale!' }), kept, SIGNATURES)).toEqual([
			{ campaign: kept[1], names: EVERYONE, isWinning: false }
		]);
		// A clash its new days make starts with the one being saved winning.
		const apart = [sale({ rank: 1, start: '2026-12-26' }), campaign({ rank: 2 })];
		expect(toCampaignClashes(sale(), apart, SIGNATURES)[0].isWinning).toBe(true);
	});
});

describe('the names two campaigns share', () => {
	it('read as a sentence, the first three spelled out and the rest counted', () => {
		expect(toCampaignNames(['Ann Lee'])).toBe('Ann Lee');
		expect(toCampaignNames(['Ann Lee', 'Bob Ray'])).toBe('Ann Lee and Bob Ray');
		expect(toCampaignNames(EVERYONE.slice(0, 3))).toBe('Ann Lee, Bob Ray and Cat Poe');
		expect(toCampaignNames([...EVERYONE, 'Dee Fox'])).toBe('Ann Lee, Bob Ray, Cat Poe and 2 more');
	});
});

describe('the rank a save gives', () => {
	it('puts the campaign being saved over every one it clashes with, unless the Admin picked the other', () => {
		const others = [campaign({ rank: 4 }), EXPO];

		const winning = toCampaignRanks(sale(), others, SIGNATURES);
		expect(winning.sale).toBeGreaterThan(winning.christmas);
		// Another kind's order is left alone.
		expect(winning.expo).toBeUndefined();

		const losing = toCampaignRanks({ ...sale(), losesTo: ['christmas'] }, others, SIGNATURES);
		expect(losing.sale).toBeLessThan(losing.christmas);
	});

	it('holds a pick made before while another campaign is saved', () => {
		const summer = campaign({ id: 'summer', start: '2026-06-01', end: '2026-06-30', rank: 1 });
		const kept = [sale({ rank: 2 }), campaign({ rank: 3 }), summer];

		const ranks = toCampaignRanks({ ...summer, name: 'Summer!' }, kept, SIGNATURES);

		expect(ranks.christmas).toBeGreaterThan(ranks.sale);
	});

	it('lifts a campaign picked to win over the one being saved, when that one must also beat one above it', () => {
		const spring = campaign({ id: 'spring', start: '2026-12-22', end: '2026-12-23', rank: 1 });
		const kept = [spring, campaign({ rank: 2 })];

		const ranks = toCampaignRanks({ ...sale(), losesTo: ['spring'] }, kept, SIGNATURES);

		expect(ranks.spring).toBeGreaterThan(ranks.sale);
		expect(ranks.sale).toBeGreaterThan(ranks.christmas);
	});

	it('keeps every pick made before between two other campaigns, when one of them is lifted over the one being saved', () => {
		// Three of a kind are kept, the lowest first. Spring was picked to lose to Easter where they share Ann; the Fair
		// shares no one with either. The one being saved shares Cat with Spring, which the Admin picks to win, and Bob
		// with the Fair, which it beats: Spring is lifted over it, and Easter stays over Spring.
		const spring = campaign({ id: 'spring', isEveryone: false, picked: [ANN, CAT], rank: 1 });
		const easter = campaign({ id: 'easter', isEveryone: false, picked: [ANN], rank: 2 });
		const fair = campaign({ id: 'fair', isEveryone: false, picked: [BOB], rank: 3 });
		const saving = { ...sale({ isEveryone: false, picked: [BOB, CAT] }), losesTo: ['spring'] };

		const ranks = toCampaignRanks(saving, [spring, easter, fair], SIGNATURES);

		expect(ranks.sale).toBeGreaterThan(ranks.fair);
		expect(ranks.spring).toBeGreaterThan(ranks.sale);
		expect(ranks.easter).toBeGreaterThan(ranks.spring);
	});
});

describe('a campaign in the list', () => {
	it('reads its days in plain words, every year for a yearly one', () => {
		const overNewYear = campaign({ kind: 'once', start: '2026-12-28', end: '2027-01-03' });
		const oneDay = { start: '2026-07-04', end: '2026-07-04' };

		expect(toCampaignDays(CHRISTMAS)).toBe('Dec 1 to Dec 25, every year');
		expect(toCampaignDays(EXPO)).toBe('Dec 10 to Dec 12, 2026');
		expect(toCampaignDays(overNewYear)).toBe('Dec 28, 2026 to Jan 3, 2027');
		expect(toCampaignDays(campaign(oneDay))).toBe('Jul 4, every year');
		expect(toCampaignDays(campaign({ kind: 'once', ...oneDay }))).toBe('Jul 4, 2026');
	});

	it('says who it is for: everyone, everyone but a few, or the ones picked', () => {
		expect(toCampaignAudience(CHRISTMAS, SIGNATURES)).toBe('Everyone');
		expect(toCampaignAudience(campaign({ leftOut: [ANN, BOB] }), SIGNATURES)).toBe(
			'Everyone but 2'
		);
		expect(toCampaignAudience(EXPO, SIGNATURES)).toBe('3 signatures');
		expect(toCampaignAudience({ ...EXPO, picked: [OPS] }, SIGNATURES)).toBe('Operations');
		// Someone since gone from the Team page is not counted.
		expect(toCampaignAudience(campaign({ leftOut: [ANN, 'team:gone'] }), SIGNATURES)).toBe(
			'Everyone but 1'
		);
	});
});

describe('a campaign that cannot be saved', () => {
	it('says what is missing, in the order its window asks for it', () => {
		const { id: _id, rank: _rank, ...save } = EXPO;
		const days = 'Pick the day it starts and the day it ends.';

		expect(toCampaignProblem(save)).toBe('');
		expect(toCampaignProblem({ ...save, name: '  ' })).toBe('Give the campaign a name.');
		expect(toCampaignProblem({ ...save, banner: '' })).toBe('Pick the campaign’s banner.');
		expect(toCampaignProblem({ ...save, start: '' })).toBe(days);
		expect(toCampaignProblem({ ...save, end: '2026-02-30' })).toBe(days);
		expect(toCampaignProblem({ ...save, end: '2026-12-09' })).toBe('It ends before it starts.');
		expect(
			toCampaignProblem({ ...save, kind: 'yearly', start: '2026-12-01', end: '2027-12-01' })
		).toBe('A campaign that comes back every year runs less than a year.');
		expect(toCampaignProblem({ ...save, picked: [] })).toBe('Pick at least one signature.');
		expect(toCampaignProblem({ ...save, isEveryone: true, picked: [] })).toBe('');
	});
});

describe('what an Admin sees of the scheduled campaigns', () => {
	it('is each one with its banner’s small picture, every signature to tick, and their banners to pick', () => {
		const party = campaign({ id: 'party', banner: UPLOAD });
		const parts = toCampaignParts(sheets, toCompanyBanner(sheets), [EXPO, party], SIGNATURES);

		expect(parts.scheduled).toEqual([
			{ ...EXPO, preview: 'https://lh3.googleusercontent.com/d/1Breakbulk=w600' },
			{ ...party, preview: '/api/signature?upload=0123456789abcdef01234567.png' }
		]);
		expect(parts.signatures).toEqual(SIGNATURES);
		expect(parts.banners.map((each) => each.source)).toEqual([
			'drive:1Map',
			'drive:1Breakbulk',
			UPLOAD
		]);
	});
});

describe('the campaign a signature shows now (#608)', () => {
	const OWN = { file: 'own.png', link: 'https://own.example' };
	const COMPANY = { file: 'company.png', link: 'https://tridentcubed.com' };
	// Midday on the team's clock.
	const at = (day: string) => new Date(`${day}T18:00:00Z`);
	function record(campaigns: CampaignType[], banner: typeof OWN | null = OWN) {
		const made = campaigns.map((each) => ({ ...each, file: `${each.id}.png` }));
		return { photo: null, banner, company: COMPANY, campaigns: toCampaignLive(made, ANN) };
	}

	it('is named, with the last day it shows', () => {
		expect(toCampaignRunning(record([CHRISTMAS]), [CHRISTMAS, EXPO], at('2026-12-05'))).toEqual({
			name: 'Christmas',
			until: '2026-12-25',
			hasBanner: true
		});
	});

	it('shows only until another campaign covers it, which is named as what comes next', () => {
		const both = record([CHRISTMAS, EXPO]);

		expect(toCampaignRunning(both, [CHRISTMAS, EXPO], at('2026-12-05'))).toEqual({
			name: 'Christmas',
			until: '2026-12-09',
			next: 'Breakbulk',
			hasBanner: true
		});
		expect(toCampaignRunning(both, [CHRISTMAS, EXPO], at('2026-12-11'))).toEqual({
			name: 'Breakbulk',
			until: '2026-12-12',
			next: 'Christmas',
			hasBanner: true
		});
	});

	it('says when the signature has no banner of its own to come back', () => {
		const running = toCampaignRunning(record([CHRISTMAS], null), [CHRISTMAS], at('2026-12-05'));

		expect(running?.hasBanner).toBe(false);
	});

	it('is none while no campaign runs, for a signature none covers, and for one that is gone', () => {
		const leftOut = campaign({ leftOut: [ANN] });

		expect(toCampaignRunning(record([CHRISTMAS]), [CHRISTMAS], at('2026-12-26'))).toBeUndefined();
		expect(toCampaignRunning(record([leftOut]), [leftOut], at('2026-12-05'))).toBeUndefined();
		expect(toCampaignRunning(record([CHRISTMAS]), [], at('2026-12-05'))).toBeUndefined();
	});

	it('reads as a short note: its name, its last day and what comes back after', () => {
		const running = { name: 'Christmas', until: '2026-12-25', hasBanner: true, isOwn: true };

		expect(toCampaignNote(running)).toBe(
			'Christmas is showing until Dec 25. Your own banner comes back after.'
		);
		expect(toCampaignNote({ ...running, isOwn: false })).toBe(
			'Christmas is showing until Dec 25. This signature’s own banner comes back after.'
		);
		expect(toCampaignNote({ ...running, hasBanner: false })).toBe(
			'Christmas is showing until Dec 25. The company banner comes back after.'
		);
		expect(toCampaignNote({ ...running, until: '2026-12-09', next: 'Breakbulk' })).toBe(
			'Christmas is showing until Dec 9. Breakbulk shows after.'
		);
	});
});

describe('where a desktop page goes so the note under it shows (#608)', () => {
	// The room a page is fitted in ends at the bar along the canvas's bottom; the note takes 50 px under the page.
	const room = { x: 100, y: 50, width: 1000, height: 700 };
	const UNDER = 50;

	it('stays where it was fitted while the note has room under it', () => {
		// A 600 by 500 page centred both ways: its bottom edge at 650, the note's at 700, the room's at 750.
		const placed = { x: 300, y: 150, zoom: 1 };

		expect(toCampaignNotePlace(placed, { width: 600, height: 500 }, room, UNDER)).toEqual(placed);
	});

	it('moves up just enough when the note would go under the bar', () => {
		// 630 tall and centred, its bottom edge is at 715 and the note's at 765, 15 px under the bar.
		const placed = { x: 300, y: 85, zoom: 1 };

		expect(toCampaignNotePlace(placed, { width: 600, height: 630 }, room, UNDER)).toEqual({
			x: 300,
			y: 70,
			zoom: 1
		});
	});

	it('gets smaller, still centred across, when moving up is not enough', () => {
		// 700 tall, the page fills the room: it shows at 650 px tall, and the note takes the 50 left.
		const lifted = toCampaignNotePlace(
			{ x: 300, y: 50, zoom: 1 },
			{ width: 600, height: 700 },
			room,
			UNDER
		);

		expect(lifted.y).toBe(50);
		expect(lifted.zoom).toBeCloseTo(650 / 700);
		expect(lifted.x).toBeCloseTo(100 + (1000 - (600 * 650) / 700) / 2);
	});

	it('starts at the room’s left edge beside the Edit column', () => {
		const lifted = toCampaignNotePlace(
			{ x: 100, y: 50, zoom: 1 },
			{ width: 600, height: 700 },
			room,
			UNDER,
			true
		);

		expect(lifted.x).toBe(100);
	});
});
