// The company banner (#606) on the in-process database and a local file store: a signature with no banner of its
// own shows it, an Admin changes it (the banner made first, then every live record rewritten and the changed
// addresses reset on Cloudflare in one go), nobody else may, and a picture uploaded for it joins no one's banner
// panel. Then the scheduled Campaigns (#607): one added, changed and deleted, covering everyone but those left out
// or only those picked, a one-time one over a yearly one, the Admin's pick between two that clash, and the one reset
// for the signatures that changed. Last, a campaign saved while a signature is being saved, or while another Admin
// saves one: neither write puts back what the other changed; and one saved while the Sheets cannot be read, which
// keeps its shared mailboxes. The Sheets, Google Drive and Cloudflare are answered by a stand-in fetch.
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vite-plus/test';
import { COMPANY_LOGO, DEFAULT_BANNER, SHEETS } from '#lib/app/signature/signature.constants.js';
import { toLiveDay } from '#lib/app/signature/signature.live.js';
import type {
	CampaignScheduleType,
	SignatureAnswerType
} from '#lib/app/signature/signature.types.js';
import { saveCampaign, uploadCampaign } from './campaign';
import type { ActorType, ClaimsType } from './db/claims';
import { createClaims } from './db/claims';
import { signatureCampaign, team } from './db/schema';
import { answerLive } from './go';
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

// What a test has happen while the server waits for the network: told the address asked for, before it is answered.
let meanwhile: ((url: string) => Promise<void>) | undefined;
// Whether the Sheets answer: an outage is every read of them failing.
let isSheetsDown = false;

// The stand-in for the network: the Sheets, Google Drive's pictures and Cloudflare's reset. One banner's file is gone.
const request: SignatureRequestType = {
	origin: ORIGIN,
	go: { origin: GO, purge: { zoneId: 'zone-1', token: 'secret-token' } },
	async fetch(input, init) {
		const url = String(input instanceof Request ? input.url : input);
		await meanwhile?.(url);
		if (url === CLOUDFLARE) {
			resets.push((JSON.parse(String(init?.body)) as { files: string[] }).files);
			return Response.json({ success: true });
		}
		if (url.startsWith(SHEETS.api)) {
			if (isSheetsDown) return new Response('Down', { status: 503 });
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
let adminRecord: string;
// A Team record whose signature nobody opens until a campaign is running.
let laterRecord: string;
let db: Awaited<ReturnType<typeof createTestSignIn>>['db'];

type AllowedType = Extract<SignatureAnswerType, { isAllowed: true }>;

function allowed(answer: SignatureAnswerType) {
	if (!answer.isAllowed) throw new Error(answer.reason);
	return answer;
}

// Where a signature is on the go address (#624): `team/<name>` for a person's, `email/groups/<name>` for a group's.
function liveOf(answer: AllowedType) {
	const where = /\/((?:team|email\/groups)\/[a-z0-9-]+)\/signature\.png$/;
	return answer.signature.src?.match(where)?.[1] ?? '';
}

// The made file a signature's banner shows now: the one the Preview draws.
function bannerOf(answer: AllowedType) {
	const [banner] = answer.signature.banners ?? [];
	return answer.shown[banner?.src ?? '']?.match(/[0-9a-f]{24}\.png$/)?.[0];
}

function madeFrom(source: string) {
	return toPictureName({ source, kind: 'banner' });
}

// What a signature's Live banner address answers, and where a tap on it goes, with no one signed in.
async function liveBanner(where: string) {
	const kind = where.startsWith('team/') ? 'team' : 'mailbox';
	const name = where.slice(where.lastIndexOf('/') + 1);
	const [picture, visit] = await Promise.all([
		answerLive(server, kind, name, 'banner.png'),
		answerLive(server, kind, name, 'banner')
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
	const made = await createTestSignIn();
	const { claims, signIn } = made;
	db = made.db;
	server = { claims, store };
	member = (await signIn(MEMBER_EMAIL)).actor;
	admin = (await signIn(ADMIN_EMAIL)).actor;
	const people = await db.select({ id: team.id, userId: team.userId }).from(team);
	memberRecord = people.find((each) => each.userId === member.userId)?.id ?? '';
	adminRecord = people.find((each) => each.userId === admin.userId)?.id ?? '';
	laterRecord = people.find((each) => ![memberRecord, adminRecord].includes(each.id))?.id ?? '';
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
				href: `${GO}/${id}/banner`,
				src: `${GO}/${id}/banner.png`,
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
		// The Banner library first (#625): opening as an Admin copied in the approved map, then every Drive banner.
		expect(byAdmin.campaigns?.banners.map((each) => each.label)).toEqual([
			'trident-cubed-map.png',
			'Trident cubed map',
			'Expo',
			'Show',
			'Gone'
		]);
		expect(byAdmin.campaigns?.banners.slice(1).map((each) => each.source)).toEqual([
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
			[`${GO}/${follower}/banner.png`, `${GO}/${mailbox}/banner.png`].sort()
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

	it('resets a follower’s banner under every name it has had, after its Team record’s name changed (#624)', async () => {
		const [{ name }] = await db
			.select({ name: team.name })
			.from(team)
			.where(eq(team.id, memberRecord));
		await db
			.update(team)
			.set({ name: `${name} Reed` })
			.where(eq(team.id, memberRecord));
		const renamed = liveOf(allowed(await readSignature(server, member, {}, request)));
		resets.length = 0;

		await saveCampaign(server, admin, { kind: 'default', banner: EXPO, link: '' }, request);

		expect(renamed).toBe('team/tynequa-shaw-reed');
		expect(resets).toHaveLength(1);
		expect(resets[0]).toEqual(
			expect.arrayContaining([
				`${GO}/team/tynequa-shaw-reed/banner.png`,
				`${GO}/team/tynequa-shaw/banner.png`
			])
		);
		await saveCampaign(server, admin, { kind: 'default', banner: MAP, link: '' }, request);
		await db.update(team).set({ name }).where(eq(team.id, memberRecord));
		expect(liveOf(allowed(await readSignature(server, member, {}, request)))).toBe(
			'team/tynequa-shaw'
		);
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

describe('a Banner library banner for the company banner or a campaign (#625)', () => {
	it('is offered, and once set shows on every follower’s Live banner, made from its kept upload, with its link', async () => {
		const answer = allowed(await readSignature(server, admin, { person: memberRecord }, request));
		const map = answer.library?.find((each) => each.file === 'trident-cubed-map.png');
		if (!map) throw new Error('The approved map was not copied into the library.');
		const pick = `library:${map.id}`;
		expect(answer.campaigns?.banners[0]).toMatchObject({ source: pick, link: map.link });
		const follower = liveOf(allowed(await readSignature(server, member, {}, request)));
		await saveSignature(server, member, { banner: null }, request);

		const saved = await saveCampaign(
			server,
			admin,
			{ kind: 'default', banner: pick, link: map.link },
			request
		);

		expect(saved).toEqual({ isAllowed: true });
		expect(await liveBanner(follower)).toEqual({
			status: 200,
			bytes: await madeBytes(map.source),
			link: 'https://tridentcubed.com/'
		});
		const after = allowed(await readSignature(server, admin, { person: memberRecord }, request));
		expect(after.campaigns?.company).toMatchObject({
			source: pick,
			label: 'trident-cubed-map.png',
			preview: '/email/banners/banner/trident-cubed-map.png'
		});
		// Back to the Drive map, which still works.
		expect(
			await saveCampaign(server, admin, { kind: 'default', banner: MAP, link: map.link }, request)
		).toEqual({ isAllowed: true });
		expect((await liveBanner(follower)).bytes).toEqual(await madeBytes(MAP));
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

describe('an Admin scheduling a campaign', () => {
	// A day on the team's clock, so many days from today.
	const day = (offset: number) => toLiveDay(new Date(Date.now() + offset * 86_400_000));
	const ENGINEERING = 'mailbox:engineering';
	const CHRISTMAS: CampaignScheduleType = {
		kind: 'yearly',
		name: 'Christmas',
		banner: SHOW,
		link: 'xmas.example',
		start: day(-1),
		end: day(1),
		isEveryone: true,
		picked: [],
		leftOut: [ENGINEERING]
	};
	const BREAKBULK: CampaignScheduleType = {
		kind: 'once',
		name: 'Breakbulk',
		banner: EXPO,
		link: 'https://breakbulk.example',
		start: day(0),
		end: day(0),
		isEveryone: false,
		picked: [],
		leftOut: []
	};
	const SALE: CampaignScheduleType = {
		kind: 'yearly',
		name: 'Winter sale',
		banner: MAP,
		link: 'https://sale.example',
		start: day(0),
		end: day(5),
		isEveryone: false,
		picked: [],
		leftOut: []
	};
	// Each signature's name in its go addresses, and what the one left out showed before any campaign.
	const ids = { member: '', admin: '', engineering: '', operations: '' };
	let leftOut: Awaited<ReturnType<typeof liveBanner>>;

	const save = (campaign: Parameters<typeof saveCampaign>[2], actor = admin) =>
		saveCampaign(server, actor, campaign, request);
	const linkOf = async (id: string) => (await liveBanner(id)).link;
	const bannerAt = (id: string) => `${GO}/${id}/banner.png`;
	// The member's names: the one now, and the one their Team record's name gave for a while (see above), which still
	// answers and so is reset too.
	const memberNames = ['team/tynequa-shaw', 'team/tynequa-shaw-reed'];

	async function scheduled() {
		return allowed(await readSignature(server, admin, {}, request)).campaigns?.scheduled ?? [];
	}

	async function idOf(name: string) {
		return (await scheduled()).find((each) => each.name === name)?.id ?? '';
	}

	beforeAll(async () => {
		const open = async (actor: ActorType, ask: { mailbox?: string }) =>
			liveOf(allowed(await readSignature(server, actor, ask, request)));
		ids.member = await open(member, {});
		ids.admin = await open(admin, {});
		ids.engineering = await open(admin, { mailbox: 'engineering' });
		ids.operations = await open(admin, { mailbox: 'operations' });
		leftOut = await liveBanner(ids.engineering);
		BREAKBULK.picked = [`team:${memberRecord}`, ENGINEERING, 'team:not-on-the-team-page'];
		SALE.picked = [`team:${memberRecord}`];
	});

	it('covers everyone but those left out while it runs, a banner of their own included, with one reset and no re-paste', async () => {
		resets.length = 0;

		expect(await save(CHRISTMAS)).toEqual({ isAllowed: true });

		for (const id of [ids.member, ids.admin, ids.operations]) {
			expect(await liveBanner(id)).toEqual({
				status: 200,
				bytes: await madeBytes(SHOW),
				link: 'https://xmas.example/'
			});
		}
		expect(await liveBanner(ids.engineering)).toEqual(leftOut);
		expect(resets).toHaveLength(1);
		expect(resets[0]).toEqual(
			expect.arrayContaining([ids.member, ids.admin, ids.operations].map(bannerAt))
		);
		expect(resets[0]).not.toContain(bannerAt(ids.engineering));
	});

	it('shows in the Preview of a signature it covers, leaves that signature’s own pick alone, and covers one first opened later', async () => {
		const own = allowed(await readSignature(server, admin, {}, request));
		const later = allowed(await readSignature(server, admin, { person: laterRecord }, request));

		expect(bannerOf(own)).toBe(madeFrom(SHOW));
		expect(own.parts?.banner).toMatchObject({ source: EXPO, link: 'https://expo.example' });
		expect(bannerOf(later)).toBe(madeFrom(SHOW));
		expect(await linkOf(liveOf(later))).toBe('https://xmas.example/');
	});

	it('is listed for an Admin, with every signature to tick, and for nobody else', async () => {
		const byAdmin = allowed(await readSignature(server, admin, {}, request));

		expect(byAdmin.campaigns?.scheduled).toEqual([
			{
				id: expect.stringMatching(new RegExp(`^${UUID}$`)),
				kind: 'yearly',
				name: 'Christmas',
				banner: SHOW,
				link: 'https://xmas.example',
				start: day(-1),
				end: day(1),
				isEveryone: true,
				picked: [],
				leftOut: [ENGINEERING],
				rank: 1,
				preview: expect.stringContaining('1ShowBanner')
			}
		]);
		const signatures = byAdmin.campaigns?.signatures ?? [];
		expect(signatures.filter((each) => !each.isMailbox).map((each) => each.owner)).toEqual(
			expect.arrayContaining([`team:${memberRecord}`, `team:${adminRecord}`, `team:${laterRecord}`])
		);
		expect(signatures.filter((each) => each.isMailbox)).toEqual([
			{ owner: ENGINEERING, name: 'Engineering', isMailbox: true },
			{ owner: 'mailbox:operations', name: 'Operations', isMailbox: true },
			{ owner: 'mailbox:sales', name: 'Sales', isMailbox: true }
		]);
		expect(allowed(await readSignature(server, member, {}, request)).campaigns).toBeUndefined();
	});

	it('wins over a yearly one as a one-time campaign, for those picked alone, and never for anyone else', async () => {
		resets.length = 0;

		expect(await save(BREAKBULK)).toEqual({ isAllowed: true });

		expect(await linkOf(ids.member)).toBe('https://breakbulk.example/');
		expect(await linkOf(ids.engineering)).toBe('https://breakbulk.example/');
		expect(await linkOf(ids.admin)).toBe('https://xmas.example/');
		expect(resets).toHaveLength(1);
		expect([...resets[0]].sort()).toEqual([...memberNames, ids.engineering].map(bannerAt).sort());
		// Someone not on the Team page is never kept among those picked.
		expect((await scheduled()).find((each) => each.name === 'Breakbulk')?.picked).toEqual([
			`team:${memberRecord}`,
			ENGINEERING
		]);
	});

	it('is told to whoever opens a signature it covers, by its name and last day, with nothing else of the campaigns (#608)', async () => {
		const own = allowed(await readSignature(server, member, {}, request));
		const byAdmin = allowed(await readSignature(server, admin, { person: memberRecord }, request));

		// Breakbulk runs today only; Christmas, which it covers, shows again tomorrow.
		expect(own.running).toEqual({
			name: 'Breakbulk',
			until: day(0),
			next: 'Christmas',
			hasBanner: false,
			isOwn: true
		});
		expect(own.campaigns).toBeUndefined();
		expect(byAdmin.running).toEqual({ ...own.running, isOwn: false });
		expect(allowed(await readSignature(server, admin, {}, request)).running).toEqual({
			name: 'Christmas',
			until: day(1),
			hasBanner: true,
			isOwn: true
		});
	});

	it('gives way to the next in line when its days are moved, resetting only the signatures that changed', async () => {
		const id = await idOf('Breakbulk');
		resets.length = 0;

		await save({ ...BREAKBULK, id });
		expect(resets).toEqual([]);

		expect(await save({ ...BREAKBULK, id, start: day(30), end: day(31) })).toEqual({
			isAllowed: true
		});
		expect(await linkOf(ids.member)).toBe('https://xmas.example/');
		expect(await liveBanner(ids.engineering)).toEqual(leftOut);
		expect(resets).toHaveLength(1);
		expect([...resets[0]].sort()).toEqual([...memberNames, ids.engineering].map(bannerAt).sort());

		// Moved again, nothing shows differently now; only the signature whose next switch is this campaign's start
		// is reset, since its copy on Cloudflare was kept up to the old start.
		resets.length = 0;
		await save({ ...BREAKBULK, id, start: day(40), end: day(41) });
		expect(resets).toEqual([[bannerAt(ids.engineering)]]);
	});

	it('is not told to a signature it leaves out, nor before its days come (#608)', async () => {
		const engineering = await readSignature(server, admin, { mailbox: 'engineering' }, request);
		const own = allowed(await readSignature(server, member, {}, request));

		// Christmas leaves Engineering out, and Breakbulk, which it is picked for, is weeks away.
		expect(allowed(engineering).running).toBeUndefined();
		expect(own.running).toEqual({
			name: 'Christmas',
			until: day(1),
			hasBanner: false,
			isOwn: true
		});
	});

	it('wins over another of its kind where they share a signature, unless the Admin picks the other', async () => {
		expect(await save(SALE)).toEqual({ isAllowed: true });
		expect(await linkOf(ids.member)).toBe('https://sale.example/');
		expect(await linkOf(ids.admin)).toBe('https://xmas.example/');

		const [sale, christmas] = [await idOf('Winter sale'), await idOf('Christmas')];
		expect(await save({ ...SALE, id: sale, losesTo: [christmas] })).toEqual({ isAllowed: true });
		expect(await linkOf(ids.member)).toBe('https://xmas.example/');

		// The pick holds while the campaign is saved again with it, and turns when it is saved without.
		await save({ ...SALE, id: sale, name: 'Sale', losesTo: [christmas] });
		expect(await linkOf(ids.member)).toBe('https://xmas.example/');
		await save({ ...SALE, id: sale });
		expect(await linkOf(ids.member)).toBe('https://sale.example/');
	});

	it('is deleted by keeping its row with a deleted time, and the next in line shows again', async () => {
		const christmas = await idOf('Christmas');
		resets.length = 0;

		expect(await save({ kind: 'delete', id: christmas })).toEqual({ isAllowed: true });

		const [row] = await db
			.select({ deletedAt: signatureCampaign.deletedAt })
			.from(signatureCampaign)
			.where(eq(signatureCampaign.id, christmas));
		expect(row.deletedAt).toBeInstanceOf(Date);
		expect((await scheduled()).map((each) => each.name)).toEqual(['Breakbulk', 'Winter sale']);
		expect(await linkOf(ids.member)).toBe('https://sale.example/');
		expect(await linkOf(ids.admin)).toBe('https://expo.example/');
		expect(resets).toHaveLength(1);
		expect(resets[0]).toContain(bannerAt(ids.admin));
		expect(await save({ kind: 'delete', id: christmas })).toEqual({
			isAllowed: false,
			reason: 'That campaign is not there any more.'
		});
	});

	it('is refused to anyone but an Admin, by the one permission check', async () => {
		const before = await scheduled();
		resets.length = 0;
		const refused = { isAllowed: false, reason: expect.stringContaining('Only an Admin') };

		expect(await save({ ...SALE, name: 'Mine' }, member)).toEqual(refused);
		expect(await save({ ...SALE, id: before[1].id, name: 'Mine' }, member)).toEqual(refused);
		expect(await save({ kind: 'delete', id: before[1].id }, member)).toEqual(refused);

		expect(await scheduled()).toEqual(before);
		expect(resets).toEqual([]);
	});

	it('takes only what can be kept, and changes nothing when its banner cannot be made', async () => {
		const before = await scheduled();
		resets.length = 0;
		const refused = (reason: string) => ({ isAllowed: false, reason });

		expect(await save({ ...SALE, name: ' ' })).toEqual(refused('Give the campaign a name.'));
		expect(await save({ ...SALE, banner: 'drive:1NotInTheFolder' })).toEqual(
			refused('That banner is not one to pick.')
		);
		expect(await save({ ...SALE, link: 'not an address' })).toEqual(
			refused('That banner link is not an address.')
		);
		expect(await save({ ...SALE, end: day(-3) })).toEqual(refused('It ends before it starts.'));
		expect(await save({ ...SALE, picked: ['team:not-on-the-team-page'] })).toEqual(
			refused('Pick at least one signature.')
		);
		expect(await save({ ...SALE, banner: 'drive:1GoneBanner' })).toEqual(
			refused('That banner could not be read. Try another one.')
		);
		expect(await save({ ...SALE, id: '00000000-0000-4000-8000-000000000000' })).toEqual(
			refused('That campaign is not there any more.')
		);

		expect(await scheduled()).toEqual(before);
		expect(resets).toEqual([]);
	});
});

describe('a campaign saved while something else writes live records', () => {
	const today = toLiveDay(new Date());
	const save = (campaign: Parameters<typeof saveCampaign>[2]) =>
		saveCampaign(server, admin, campaign, request);

	function toShow(name: string, link: string, picked: string[]): CampaignScheduleType {
		return {
			kind: 'once',
			name,
			banner: SHOW,
			link,
			start: today,
			end: today,
			isEveryone: false,
			picked,
			leftOut: []
		};
	}

	async function remove(name: string) {
		const { campaigns } = allowed(await readSignature(server, admin, {}, request));
		const id = campaigns?.scheduled.find((each) => each.name === name)?.id ?? '';
		expect(await save({ kind: 'delete', id })).toEqual({ isAllowed: true });
	}

	it('still covers a signature saved at that moment: its live record never puts back what the campaign changed', async () => {
		const show = toShow('Trade show', 'https://tradeshow.example', [`team:${memberRecord}`]);
		let saved: Awaited<ReturnType<typeof save>> | undefined;
		// The member's banner turned on its side is a picture never made, so the server asks Google Drive for it: the
		// Admin's campaign is saved, whole, while it waits.
		meanwhile = async (url) => {
			if (!url.includes('1ExpoBanner')) return;
			meanwhile = undefined;
			saved = await save(show);
		};

		const banner = { id: 'expo', source: EXPO, edit: { turns: 1 }, link: 'https://expo.example' };
		const answer = allowed(await saveSignature(server, member, { banner }, request));

		expect(saved).toEqual({ isAllowed: true });
		expect((await liveBanner(liveOf(answer))).link).toBe('https://tradeshow.example/');
		expect(bannerOf(answer)).toBe(madeFrom(SHOW));
		expect(answer.running?.name).toBe('Trade show');

		await remove('Trade show');
		await saveSignature(server, member, { banner: null }, request);
	});

	it('is kept when two Admins save at once: neither save puts back what the other changed', async () => {
		const open = async (actor: ActorType, ask: { mailbox?: string }) =>
			liveOf(allowed(await readSignature(server, actor, ask, request)));
		const [person, mailbox] = [
			await open(member, {}),
			await open(admin, { mailbox: 'operations' })
		];
		const first = toShow('First show', 'https://first.example', [`team:${memberRecord}`]);
		const second = toShow('Second show', 'https://second.example', ['mailbox:operations']);
		// The second Admin's save lands, whole, once the first has kept its campaign and read the Campaigns back, and
		// before it writes the live records: ahead of its second step after its campaign is there.
		let steps = 0;
		let saved: Awaited<ReturnType<typeof save>> | undefined;
		const claims: ClaimsType = {
			async run(actor, work) {
				const kept = await db
					.select({ id: signatureCampaign.id })
					.from(signatureCampaign)
					.where(eq(signatureCampaign.name, first.name));
				if (kept.length) steps += 1;
				if (steps === 2) saved = await save(second);
				return server.claims.run(actor, work);
			}
		};

		expect(await saveCampaign({ ...server, claims }, admin, first, request)).toEqual({
			isAllowed: true
		});

		expect(saved).toEqual({ isAllowed: true });
		expect((await liveBanner(person)).link).toBe('https://first.example/');
		expect((await liveBanner(mailbox)).link).toBe('https://second.example/');

		await remove('First show');
		await remove('Second show');
	});
});

describe('a campaign saved while the Sheets cannot be read', () => {
	const today = toLiveDay(new Date());
	const OPERATIONS = 'mailbox:operations';
	const ENGINEERING = 'mailbox:engineering';
	const save = (campaign: Parameters<typeof saveCampaign>[2]) =>
		saveCampaign(server, admin, campaign, request);

	// The server keeps what it read of the Sheets a few minutes; the clock moved on, its next read asks again.
	const clock = Date.now.bind(Date);
	let moved = 0;
	function setSheets(isDown: boolean) {
		isSheetsDown = isDown;
		moved += 10 * 60 * 1000;
		vi.spyOn(Date, 'now').mockImplementation(() => clock() + moved);
	}

	async function scheduled(name: string) {
		const { campaigns } = allowed(await readSignature(server, admin, {}, request));
		const found = campaigns?.scheduled.find((each) => each.name === name);
		if (!found) throw new Error(`No campaign is named ${name}.`);
		const { preview: _preview, rank: _rank, ...campaign } = found;
		return campaign;
	}

	afterAll(() => {
		vi.restoreAllMocks();
	});

	it('keeps the shared mailboxes it already left out or picked, which no one can list just then', async () => {
		const regional: CampaignScheduleType = {
			kind: 'once',
			name: 'Regional',
			banner: SHOW,
			link: 'https://regional.example',
			start: today,
			end: today,
			isEveryone: true,
			picked: [],
			leftOut: [ENGINEERING]
		};
		const crew: CampaignScheduleType = {
			...regional,
			kind: 'yearly',
			name: 'Crew',
			isEveryone: false,
			picked: [`team:${memberRecord}`, OPERATIONS],
			leftOut: []
		};
		expect(await save(regional)).toEqual({ isAllowed: true });
		expect(await save(crew)).toEqual({ isAllowed: true });
		const kept = { regional: await scheduled('Regional'), crew: await scheduled('Crew') };

		// Each is saved again as its window holds it, with only its link changed.
		setSheets(true);
		expect(await save({ ...kept.regional, link: 'https://regional.example/new' })).toEqual({
			isAllowed: true
		});
		expect(await save({ ...kept.crew, link: 'https://crew.example/new' })).toEqual({
			isAllowed: true
		});

		setSheets(false);
		expect(await scheduled('Regional')).toEqual({
			...kept.regional,
			link: 'https://regional.example/new'
		});
		expect(await scheduled('Crew')).toEqual({ ...kept.crew, link: 'https://crew.example/new' });
	});

	it('is refused in plain words when it names a shared mailbox that cannot be checked', async () => {
		const crew = await scheduled('Crew');

		setSheets(true);
		const refused = await save({ ...crew, picked: [...crew.picked, ENGINEERING] });
		const unticked = await save({ ...crew, picked: [`team:${memberRecord}`] });

		setSheets(false);
		expect(refused).toEqual({
			isAllowed: false,
			reason: 'The shared mailboxes could not be read just now. Try again in a minute.'
		});
		// A mailbox it had and the Admin took out is still taken out: that needs no list to check.
		expect(unticked).toEqual({ isAllowed: true });
		expect((await scheduled('Crew')).picked).toEqual([`team:${memberRecord}`]);
	});
});
