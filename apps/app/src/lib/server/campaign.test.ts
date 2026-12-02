// The company banner (#606) on the in-process database and a local file store: a signature with no banner of its
// own shows it, an Admin changes it (the banner made first, then every live record rewritten and the changed
// addresses reset on Cloudflare in one go), nobody else may, and a picture uploaded for it joins no one's banner
// panel. The Sheets, Google Drive and Cloudflare are answered by a stand-in fetch.
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';
import { COMPANY_LOGO, DEFAULT_BANNER, SHEETS } from '#lib/signature/signature.constants.js';
import type { SignatureAnswerType } from '#lib/signature/signature.types.js';
import { saveCampaign, uploadCampaign } from './campaign';
import type { ActorType } from './db/claims';
import { createClaims } from './db/claims';
import { team } from './db/schema';
import { answerLive, answerVisit } from './go';
import { type SignatureRequestType, toPictureName } from './picture';
import { readSignature, saveSignature } from './signature';
import { createLocalStore, type LocalStoreType } from './store';
import { createTestSignIn, TEST_SECRET } from './testing';

const ORIGIN = 'http://localhost:5174';
const GO = 'https://go.tridentcubed.com';
const MEMBER_EMAIL = 't.shaw@tridentcubed.com';
const ADMIN_EMAIL = 'c.poninski@tridentcubed.com';
const MAP = 'drive:1MapBanner';
const EXPO = 'drive:1ExpoBanner';
const SHOW = 'drive:1ShowBanner';
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const CLOUDFLARE = 'https://api.cloudflare.com/client/v4/zones/zone-1/purge_cache';

// The member's row names no banner and the Engineering mailbox's none either: they follow the company banner. The
// Admin's row and the Operations mailbox's name one of their own.
const SHEET_ROWS: Record<string, unknown[]> = {
	person: [
		{ email: MEMBER_EMAIL, src: COMPANY_LOGO },
		{ email: ADMIN_EMAIL, src: COMPANY_LOGO, banner: 'expo.png' }
	],
	group: [
		{ slug: 'operations', shortname: 'Operations', src: COMPANY_LOGO, banner: 'expo.png' },
		{ slug: 'engineering', shortname: 'Engineering', src: COMPANY_LOGO },
		{ slug: 'sales', shortname: 'Sales', src: COMPANY_LOGO }
	],
	banner: [
		{ banner: DEFAULT_BANNER.name, href: 'https://tridentcubed.com', fileId: '1MapBanner' },
		{ banner: 'expo.png', href: 'https://expo.example', fileId: '1ExpoBanner' },
		{ banner: 'show.png', href: 'https://show.example', fileId: '1ShowBanner' },
		{ banner: 'gone.png', href: 'https://gone.example', fileId: '1GoneBanner' }
	],
	profile: [],
	social: []
};

let wide: Uint8Array<ArrayBuffer>;
// The addresses Cloudflare was told to drop its copy of, one list per call.
const resets: string[][] = [];

// The stand-in for the network: the Sheets, Google Drive's pictures and Cloudflare's reset. One banner's file is gone.
const request: SignatureRequestType = {
	origin: ORIGIN,
	go: { origin: GO, purge: { zoneId: 'zone-1', token: 'secret-token' } },
	async fetch(input, init) {
		const url = String(input instanceof Request ? input.url : input);
		if (url === CLOUDFLARE) {
			resets.push((JSON.parse(String(init?.body)) as { files: string[] }).files);
			return Response.json({ success: true });
		}
		if (url.startsWith(SHEETS.api)) {
			return Response.json(SHEET_ROWS[url.split('/').at(-1) ?? ''] ?? []);
		}
		if (url.includes('1GoneBanner')) return new Response('Not found', { status: 404 });
		return new Response(wide);
	}
};

let folder: string;
let store: LocalStoreType;
let server: { claims: ReturnType<typeof createClaims>; store: LocalStoreType };
let member: ActorType;
let admin: ActorType;
let memberRecord: string;

type AllowedType = Extract<SignatureAnswerType, { isAllowed: true }>;

function allowed(answer: SignatureAnswerType) {
	if (!answer.isAllowed) throw new Error(answer.reason);
	return answer;
}

// A signature's name in its go addresses: its live record's id.
function liveOf(answer: AllowedType) {
	return answer.signature.src?.match(new RegExp(`/live/(${UUID})/photo\\.png$`))?.[1] ?? '';
}

// The made file a signature's banner shows now: the one its Fixed picture names.
function bannerOf(answer: AllowedType) {
	const [banner] = answer.signature.banners ?? [];
	return answer.shown[banner?.src ?? '']?.match(/[0-9a-f]{24}\.png$/)?.[0];
}

function madeFrom(source: string) {
	return toPictureName({ source, kind: 'banner' });
}

// What a signature's Live banner address answers, and where a tap on it goes, with no one signed in.
async function liveBanner(id: string) {
	const [picture, visit] = await Promise.all([
		answerLive(server, id, 'banner.png'),
		answerVisit(server, id)
	]);
	return {
		status: picture.status,
		bytes: new Uint8Array(await picture.arrayBuffer()),
		link: visit.headers.get('location')
	};
}

async function madeBytes(source: string) {
	return store.read(`signatures/${madeFrom(source)}`);
}

beforeAll(async () => {
	wide = new Uint8Array(
		await sharp({ create: { width: 2400, height: 700, channels: 4, background: '#112233ff' } })
			.png()
			.toBuffer()
	);
	folder = await mkdtemp(join(tmpdir(), 'trident-campaign-'));
	store = createLocalStore({ folder, secret: TEST_SECRET });
	const { db, claims, signIn } = await createTestSignIn();
	server = { claims, store };
	member = (await signIn(MEMBER_EMAIL)).actor;
	admin = (await signIn(ADMIN_EMAIL)).actor;
	const [own] = await db.select({ id: team.id }).from(team).where(eq(team.userId, member.userId));
	memberRecord = own.id;
});

afterAll(async () => {
	await rm(folder, { recursive: true, force: true });
});

describe('the company banner', () => {
	it('is what a signature with no banner of its own shows, the Trident Cubed map to start with', async () => {
		const answer = allowed(await readSignature(server, member, {}, request));
		const id = liveOf(answer);

		expect(answer.signature.banners).toEqual([
			{
				href: `${GO}/visit/${id}`,
				src: `${GO}/live/${id}/banner.png`,
				alt: 'Trident Cubed',
				width: 600
			}
		]);
		expect(bannerOf(answer)).toBe(madeFrom(MAP));
		expect(answer.parts?.banner).toMatchObject({ source: MAP, isCompany: true });
		expect(await liveBanner(id)).toEqual({
			status: 200,
			bytes: await madeBytes(MAP),
			link: 'https://tridentcubed.com/'
		});
	});

	it('comes with any signature an Admin opens, with the banners it can be set to, and with nobody else’s', async () => {
		const own = allowed(await readSignature(server, member, {}, request));
		const byAdmin = allowed(await readSignature(server, admin, { person: memberRecord }, request));
		const mailbox = allowed(await readSignature(server, admin, { mailbox: 'operations' }, request));

		expect(own.campaigns).toBeUndefined();
		expect(byAdmin.campaigns?.company).toMatchObject({
			source: MAP,
			link: 'https://tridentcubed.com',
			label: 'Trident cubed map'
		});
		expect(byAdmin.campaigns?.banners.map((each) => each.source)).toEqual([
			MAP,
			EXPO,
			SHOW,
			'drive:1GoneBanner'
		]);
		expect(mailbox.campaigns).toEqual(byAdmin.campaigns);
	});
});

describe('an Admin changing the company banner', () => {
	it('switches the Live banner of every signature that follows it, and resets those in one call, with no re-paste', async () => {
		const follower = liveOf(allowed(await readSignature(server, member, {}, request)));
		const withOwn = liveOf(allowed(await readSignature(server, admin, {}, request)));
		const mailbox = liveOf(
			allowed(await readSignature(server, admin, { mailbox: 'engineering' }, request))
		);
		const before = await liveBanner(withOwn);
		resets.length = 0;

		const saved = await saveCampaign(
			server,
			admin,
			{ kind: 'default', banner: SHOW, link: 'show.example/stand' },
			request
		);

		expect(saved).toEqual({ isAllowed: true });
		// Nobody opened their signature again: the addresses they pasted answer the new banner and its link.
		for (const id of [follower, mailbox]) {
			expect(await liveBanner(id)).toEqual({
				status: 200,
				bytes: await madeBytes(SHOW),
				link: 'https://show.example/stand'
			});
		}
		expect(await liveBanner(withOwn)).toEqual(before);
		expect(resets).toHaveLength(1);
		expect([...resets[0]].sort()).toEqual(
			[`${GO}/live/${follower}/banner.png`, `${GO}/live/${mailbox}/banner.png`].sort()
		);
	});

	it('shows in the Edit panel and Preview of a signature that follows it, and on one first opened later', async () => {
		const answer = allowed(await readSignature(server, member, {}, request));
		const later = allowed(await readSignature(server, admin, { mailbox: 'sales' }, request));

		expect(bannerOf(answer)).toBe(madeFrom(SHOW));
		expect(answer.parts?.banner).toMatchObject({
			source: SHOW,
			link: 'https://show.example/stand',
			label: 'Show',
			isCompany: true
		});
		expect(bannerOf(later)).toBe(madeFrom(SHOW));
		expect(later.campaigns?.company).toMatchObject({
			source: SHOW,
			link: 'https://show.example/stand'
		});
	});

	it('resets nothing when saved as it is, and the followers again when its link alone changes', async () => {
		resets.length = 0;

		await saveCampaign(
			server,
			admin,
			{ kind: 'default', banner: SHOW, link: 'https://show.example/stand' },
			request
		);
		expect(resets).toEqual([]);

		await saveCampaign(
			server,
			admin,
			{ kind: 'default', banner: SHOW, link: 'https://show.example' },
			request
		);
		expect(resets).toHaveLength(1);
		expect(resets[0]).toHaveLength(3);
		const follower = liveOf(allowed(await readSignature(server, member, {}, request)));
		expect((await liveBanner(follower)).link).toBe('https://show.example/');
	});

	it('leaves a signature that picks a banner of its own alone, and takes it back when the pick is dropped', async () => {
		const banner = { id: 'expo', source: EXPO, link: 'https://expo.example' };
		const picked = allowed(await saveSignature(server, member, { banner }, request));
		const id = liveOf(picked);

		await saveCampaign(server, admin, { kind: 'default', banner: MAP, link: '' }, request);
		expect(await liveBanner(id)).toMatchObject({
			bytes: await madeBytes(EXPO),
			link: 'https://expo.example/'
		});

		const back = allowed(await saveSignature(server, member, { banner: null }, request));
		expect(back.parts?.banner).toMatchObject({ source: MAP, link: '', isCompany: true });
		expect(await liveBanner(id)).toMatchObject({
			bytes: await madeBytes(MAP),
			link: 'https://tridentcubed.com'
		});
	});

	it('is refused to anyone but an Admin, by the one permission check', async () => {
		const follower = liveOf(allowed(await readSignature(server, member, {}, request)));
		const before = await liveBanner(follower);
		resets.length = 0;

		const refused = { isAllowed: false, reason: expect.stringContaining('Only an Admin') };
		expect(
			await saveCampaign(server, member, { kind: 'default', banner: SHOW, link: '' }, request)
		).toEqual(refused);
		expect(await uploadCampaign(server, member, { type: 'image/png', bytes: wide })).toEqual(
			refused
		);

		expect(await liveBanner(follower)).toEqual(before);
		expect(resets).toEqual([]);
	});

	it('takes only a banner offered and a link that is an address, and changes nothing when its picture cannot be made', async () => {
		const follower = liveOf(allowed(await readSignature(server, member, {}, request)));
		const before = await liveBanner(follower);
		resets.length = 0;
		const save = (banner: string, link: string) =>
			saveCampaign(server, admin, { kind: 'default', banner, link }, request);

		expect(await save('drive:1NotInTheFolder', '')).toEqual({
			isAllowed: false,
			reason: 'That banner is not one to pick.'
		});
		expect(await save(SHOW, 'not an address')).toEqual({
			isAllowed: false,
			reason: 'That banner link is not an address.'
		});
		expect(await save('drive:1GoneBanner', '')).toEqual({
			isAllowed: false,
			reason: 'That banner could not be read. Try another one.'
		});

		expect(await liveBanner(follower)).toEqual(before);
		expect(resets).toEqual([]);
	});
});

describe('a banner uploaded for the company banner', () => {
	it('is kept as a banner to pick, shows once saved, and joins no one’s banner panel', async () => {
		const bytes = new Uint8Array(
			await sharp({ create: { width: 1800, height: 400, channels: 3, background: '#aa3300' } })
				.png()
				.toBuffer()
		);

		const uploaded = await uploadCampaign(server, admin, { type: 'image/png', bytes });
		if (!uploaded.isAllowed) throw new Error(uploaded.reason);
		const { source } = uploaded.banner;

		expect(uploaded.banner).toEqual({
			source: expect.stringMatching(/^upload:[0-9a-f]{24}\.png$/),
			label: 'Uploaded banner',
			preview: `/api/signature?upload=${source.slice('upload:'.length)}`
		});
		expect(
			await saveCampaign(server, admin, { kind: 'default', banner: source, link: '' }, request)
		).toEqual({ isAllowed: true });

		const follower = allowed(await readSignature(server, member, {}, request));
		expect(bannerOf(follower)).toBe(madeFrom(source));
		expect((await liveBanner(liveOf(follower))).bytes).toEqual(await madeBytes(source));
		expect(follower.parts?.banner).toMatchObject({
			source,
			label: 'Company banner',
			isCompany: true
		});
		expect(follower.parts?.banners.map((each) => each.source)).not.toContain(source);

		const byAdmin = allowed(await readSignature(server, admin, {}, request));
		expect(byAdmin.parts?.banners.map((each) => each.source)).not.toContain(source);
		expect(byAdmin.campaigns?.banners.at(-1)).toEqual(uploaded.banner);
	});

	it('is refused when it is not a picture', async () => {
		expect(await uploadCampaign(server, admin, { type: 'application/pdf', bytes: wide })).toEqual({
			isAllowed: false,
			reason: 'Send a JPEG, PNG or WebP picture.'
		});
		expect(
			await uploadCampaign(server, admin, {
				type: 'image/png',
				bytes: new TextEncoder().encode('not a picture')
			})
		).toEqual({ isAllowed: false, reason: 'That picture could not be read. Try another one.' });
	});
});
