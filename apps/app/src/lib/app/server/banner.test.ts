// The Banner library (#625) on the in-process database and a local file store: an Admin adds a banner under the file
// name the app builds, its picture made at once; a name taken in its folder, a banner missing a part, a file that is
// not a picture and anyone but an Admin are refused in plain words; anyone reads one banner by its folder and file
// with no one signed in. Then the approved Google Drive banners, copied into the library once from the bytes Drive
// gives, each with its Sheet link, a banner Drive cannot give just now skipped and copied later. The Sheets and Google
// Drive are answered by a stand-in fetch.
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';
import { NO_SHEETS, type SheetsType, toSheets } from '#lib/app/signature/signature.utils.js';
import type { BannerDraftType } from '#lib/app/signature/signature.types.js';
import { addBanner, fillBanners, readBanner, readBanners } from './banner';
import type { ActorType } from './db/claims';
import { type SignatureRequestType, toPictureName } from './picture';
import { createLocalStore, type LocalStoreType } from './store';
import { createTestSignIn, TEST_SECRET } from './testing';

const MEMBER_EMAIL = 't.shaw@tridentcubed.com';
const ADMIN_EMAIL = 'c.poninski@tridentcubed.com';

let picture: Uint8Array<ArrayBuffer>;
let store: LocalStoreType;
let folder: string;
let server: {
	claims: Awaited<ReturnType<typeof createTestSignIn>>['claims'];
	store: LocalStoreType;
};
let admin: ActorType;
let member: ActorType;

function draft(parts: Partial<BannerDraftType> = {}): BannerDraftType {
	return {
		folder: 'campaign',
		name: 'Harbor Expo',
		date: '2027-03-10',
		version: 1,
		link: 'harbor.example/expo',
		...parts
	};
}

function upload() {
	return { type: 'image/png', bytes: picture };
}

beforeAll(async () => {
	picture = new Uint8Array(
		await sharp({ create: { width: 1800, height: 500, channels: 4, background: '#224466ff' } })
			.png()
			.toBuffer()
	);
	folder = await mkdtemp(join(tmpdir(), 'trident-banner-'));
	store = createLocalStore({ folder, secret: TEST_SECRET });
	const { claims, signIn } = await createTestSignIn();
	server = { claims, store };
	admin = (await signIn(ADMIN_EMAIL)).actor;
	member = (await signIn(MEMBER_EMAIL)).actor;
});

afterAll(async () => {
	await rm(folder, { recursive: true, force: true });
});

describe('an Admin adding a banner', () => {
	it('keeps it under the file name the app builds, with its link, its picture made at once', async () => {
		const answer = await addBanner(server, admin, draft(), upload());

		if (!answer.isAllowed) throw new Error(answer.reason);
		expect(answer.banner).toMatchObject({
			folder: 'campaign',
			name: 'Harbor Expo',
			date: '2027-03-10',
			version: 1,
			file: '2027-03-10_harbor-expo.png',
			link: 'https://harbor.example/expo',
			source: expect.stringMatching(/^upload:[0-9a-f]{24}\.png$/)
		});
		const made = toPictureName({ source: answer.banner.source, kind: 'banner' });
		const png = await sharp(await store.read(`signatures/${made}`)).metadata();
		// Made as every banner is: at most twice the width a signature shows.
		expect(png.width).toBe(1200);
		expect(await readBanners(server.claims, admin)).toContainEqual(answer.banner);
		// Everyone in the organization picks from it.
		expect(await readBanners(server.claims, member)).toContainEqual(answer.banner);
	});

	it('keeps a yearly banner’s month and day, and a general one with no date', async () => {
		const yearly = await addBanner(
			server,
			admin,
			draft({ folder: 'yearly', name: 'Christmas', date: '2026-12-25' }),
			upload()
		);
		const general = await addBanner(
			server,
			admin,
			draft({ folder: 'banner', name: 'Our Fleet', date: '' }),
			upload()
		);

		expect(yearly).toMatchObject({ banner: { file: '12-25_christmas.png', date: '12-25' } });
		expect(general).toMatchObject({ banner: { file: 'our-fleet.png', date: null } });
	});

	it('refuses a name already taken in its folder, and takes it as the next version', async () => {
		const taken = await addBanner(server, admin, draft({ name: 'harbor expo!' }), upload());
		const next = await addBanner(server, admin, draft({ version: 2 }), upload());

		expect(taken).toEqual({
			isAllowed: false,
			reason:
				'2027-03-10_harbor-expo.png is already in the campaign folder. Give it another name or version.'
		});
		expect(next).toMatchObject({ banner: { file: '2027-03-10_harbor-expo_v2.png' } });
	});

	it('refuses a banner missing a part, or a file that is not a picture, and keeps nothing', async () => {
		const before = await readBanners(server.claims, admin);

		expect(await addBanner(server, admin, draft({ date: '' }), upload())).toEqual({
			isAllowed: false,
			reason: 'Pick the day of its event.'
		});
		expect(
			await addBanner(server, admin, draft({ name: 'Not a picture' }), {
				type: 'image/png',
				bytes: new Uint8Array([1, 2, 3])
			})
		).toEqual({ isAllowed: false, reason: 'That picture could not be read. Try another one.' });
		expect(await readBanners(server.claims, admin)).toEqual(before);
	});

	it('is refused to anyone but an Admin, by the one permission check', async () => {
		const answer = await addBanner(server, member, draft({ name: 'Member try' }), upload());

		expect(answer.isAllowed).toBe(false);
		expect(await readBanners(server.claims, admin)).not.toContainEqual(
			expect.objectContaining({ name: 'Member try' })
		);
	});
});

describe('a library banner read by its folder and file', () => {
	it('is found with no one signed in: its made picture', async () => {
		const answer = await addBanner(server, admin, draft({ name: 'Open Day' }), upload());
		if (!answer.isAllowed) throw new Error(answer.reason);

		expect(await readBanner(server.claims, 'campaign', '2027-03-10_open-day.png')).toEqual({
			made: toPictureName({ source: answer.banner.source, kind: 'banner' })
		});
	});

	it('is nothing for a file not in that folder, or a folder that is not one', async () => {
		for (const [where, file] of [
			['yearly', '2027-03-10_open-day.png'],
			['campaign', '2027-03-10_open-day'],
			['campaign', '2027-03-10_nothing.png'],
			['uploads', '2027-03-10_open-day.png']
		]) {
			expect(await readBanner(server.claims, where, file), `${where}/${file}`).toBeUndefined();
		}
	});
});

describe('the approved Google Drive banners', () => {
	// The Sheet's banner tab, as Sheetari gives it: some of the approved ones, the small Miami copy that is not copied,
	// one Drive cannot give just now, and one not on the list.
	const rows = [
		{ banner: 'trident-cubed-map.png', href: 'https://tridentcubed.com', fileId: '1MapDrive' },
		{ banner: 'breakbulk-2026-europe.png', href: 'https://europe.example', fileId: '1EuropeDrive' },
		{
			banner: '2026-breakbulk-europe.png',
			href: 'https://europe.example/2',
			fileId: '1Europe2Drive'
		},
		{ banner: 'tl-americas-miami.png', href: 'https://miami.example', fileId: '1SmallMiami' },
		{ banner: 'tl-americas-miami-2x.png', href: '', fileId: '1MiamiDrive' },
		{ banner: 'holiday-party.png', href: 'https://party.example', fileId: '1PartyDrive' }
	];
	let sheets: SheetsType;
	const asked: string[] = [];
	let isMiamiDown = true;
	const request: SignatureRequestType = {
		origin: 'http://localhost:5174',
		async fetch(input) {
			const url = String(input);
			asked.push(url);
			if (url.includes('1MiamiDrive') && isMiamiDown) return new Response('Gone', { status: 503 });
			return new Response(picture, { headers: { 'content-type': 'image/webp' } });
		}
	};

	beforeAll(() => {
		sheets = toSheets({ people: [], mailboxes: [], banners: rows, social: [] });
	});

	it('are copied once an Admin’s Banners are read, under their approved names, each with its Sheet link', async () => {
		const library = await fillBanners(server, admin, sheets, request);
		const copied = library.filter(
			(each) => each.name !== 'Harbor Expo' && each.file.match(/map|europe|miami/)
		);

		expect(copied.map((each) => [each.folder, each.file, each.link])).toEqual([
			['banner', 'trident-cubed-map.png', 'https://tridentcubed.com'],
			['campaign', '2026-06-16_breakbulk-europe.png', 'https://europe.example'],
			['campaign', '2026-06-16_breakbulk-europe_v2.png', 'https://europe.example/2']
		]);
		// From Drive's own bytes, kept as an upload, so the library never reads Drive again.
		for (const each of copied) expect(each.source).toMatch(/^upload:[0-9a-f]{24}\.png$/);
		expect(asked.some((url) => url.includes('1SmallMiami') || url.includes('1PartyDrive'))).toBe(
			false
		);
		expect(await readBanner(server.claims, 'banner', 'trident-cubed-map.png')).toBeDefined();
	});

	it('are copied only once, and one Drive could not give is copied when it can, with the website as its link', async () => {
		asked.length = 0;
		isMiamiDown = false;

		const library = await fillBanners(server, admin, sheets, request);

		expect(asked).toEqual([expect.stringContaining('1MiamiDrive')]);
		expect(library.filter((each) => each.file.includes('europe'))).toHaveLength(2);
		expect(library).toContainEqual(
			expect.objectContaining({
				folder: 'campaign',
				file: '2025-11-11_tl-americas-miami.png',
				link: 'https://tridentcubed.com'
			})
		);

		asked.length = 0;
		await fillBanners(server, admin, sheets, request);
		expect(asked).toEqual([]);
	});

	it('copies nothing for anyone but an Admin, or while the Sheets cannot be read, and never throws', async () => {
		const before = await readBanners(server.claims, admin);
		asked.length = 0;

		expect(await fillBanners(server, member, sheets, request)).toEqual(before);
		expect(await fillBanners(server, admin, NO_SHEETS, request)).toEqual(before);
		const broken = { ...request, fetch: () => Promise.reject(new Error('offline')) };
		expect(await fillBanners(server, admin, sheets, broken)).toEqual(before);
		expect(asked).toEqual([]);
	});
});
