// Email signatures (#354) on the in-process database and a local file store: who may open and change which
// signature, a person's from their Team record with the Sheets filling in the rest, the photo and banners they pick,
// upload, edit and link, and every picture copied once as a small PNG into the file store, a photo in its circle,
// edited as the screen's editor left it. Its photo and banner are Live pictures (#605): the signature points at
// addresses that never change, with its clean name in them (#624), its live record says what they show, and a change
// resets them on Cloudflare. A banner in the Banner library (#625) is offered to everyone before the Drive banners,
// which still list and still work, and picking one brings its link. The Sheets, Google Drive, the website and Cloudflare are answered by a stand-in fetch.
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';
import { COMPANY_LOGO, DEFAULT_BANNER, SHEETS } from '#lib/app/signature/signature.constants.js';
import type { SignatureAnswerType } from '#lib/app/signature/signature.types.js';
import type { ActorType } from './db/claims';
import { createClaims } from './db/claims';
import { team } from './db/schema';
import { addBanner } from './banner';
import { answerLive, answerSignature } from './go';
import { readUpload, type SignatureRequestType, toPictureName } from './picture';
import { readSignature, saveSignature, uploadSignature } from './signature';
import { createLocalStore, type LocalStoreType } from './store';
import { createTestSignIn, TEST_SECRET } from './testing';

const ORIGIN = 'http://localhost:5174';
const GO = 'https://go.tridentcubed.com';
const MEMBER_EMAIL = 't.shaw@tridentcubed.com';
const ADMIN_EMAIL = 'c.poninski@tridentcubed.com';
const WEBSITE_PHOTO = 'https://tridentcubed.com/emails/profile-cezary-poninski.png';

const SHEET_ROWS: Record<string, unknown[]> = {
	person: [
		{
			email: 'T.Shaw@TridentCubed.com',
			title: 'From the Sheet',
			group: 'operations@tridentcubed.com',
			src: COMPANY_LOGO,
			banner: 'map.png',
			profileURL: 'tynequa-shaw-linkedin-updated.png'
		},
		{ email: 'C.Poninski@TridentCubed.com', src: WEBSITE_PHOTO, banner: 'map.png' }
	],
	group: [
		{
			slug: 'operations',
			shortname: 'Operations',
			email: 'operations@tridentcubed.com',
			src: COMPANY_LOGO,
			banner: 'map.png'
		},
		// A shared mailbox with no banner at all.
		{
			slug: 'engineering',
			shortname: 'Engineering',
			email: 'engineering@tridentcubed.com',
			src: COMPANY_LOGO
		}
	],
	banner: [
		{ banner: 'map.png', href: 'https://tridentcubed.com', fileId: '1MapBanner' },
		{ banner: 'expo.png', href: 'https://expo.example', fileId: '1ExpoBanner' }
	],
	profile: [
		{ banner: 'tynequa-shaw-linkedin-updated.png', fileId: '1TynequaPhoto' },
		{ banner: 'tynequa-shaw-at-work.png', fileId: '1GonePhoto' },
		{ banner: 'profile-500x500.png', fileId: '1LogoPhoto' }
	],
	social: [{ name: 'LinkedIn', href: 'https://www.linkedin.com/company/example' }]
};

let square: Uint8Array<ArrayBuffer>;
let shaped: Uint8Array<ArrayBuffer>;
let wide: Uint8Array<ArrayBuffer>;
const asked: string[] = [];
// The addresses Cloudflare was told to drop its copy of, one list per call.
const resets: string[][] = [];
// Google Drive, when it cannot be reached.
const drive = { isDown: false };
const CLOUDFLARE = 'https://api.cloudflare.com/client/v4/zones/zone-1/purge_cache';
const GO_SETTINGS = { origin: GO, purge: { zoneId: 'zone-1', token: 'secret-token' } };
// The icons and logos every signature shows, at their clean addresses (#624).
const ICONS = {
	phone: '/email/icon-phone.png',
	email: '/email/icon-email.png',
	globe: '/email/icon-globe.png',
	linkedin: '/email/icon-linkedin.png',
	facebook: '/email/icon-facebook.png',
	whatsapp: '/email/icon-whatsapp.png',
	bbb: '/email/bbb-logo.png'
};
const LOGO = '/branding/logo-dark-horizontal.png';

// The stand-in for the network: the Sheets, Google Drive's pictures, the website's, and Cloudflare's reset. One Drive
// photo is gone.
const request: SignatureRequestType = {
	origin: ORIGIN,
	async fetch(input, init) {
		const url = String(input instanceof Request ? input.url : input);
		asked.push(url);
		if (url === CLOUDFLARE) {
			resets.push((JSON.parse(String(init?.body)) as { files: string[] }).files);
			return Response.json({ success: true });
		}
		if (url.startsWith(SHEETS.api)) {
			const tab = url.split('/').at(-1) ?? '';
			return Response.json(SHEET_ROWS[tab] ?? []);
		}
		if (drive.isDown && url.startsWith('https://lh3.googleusercontent.com/')) {
			return new Response('Unavailable', { status: 503 });
		}
		if (url.includes('1GonePhoto')) return new Response('Not found', { status: 404 });
		if (url.includes('Banner=')) return new Response(wide);
		if (url === WEBSITE_PHOTO || url === COMPANY_LOGO) return new Response(shaped);
		if (
			url.startsWith('https://lh3.googleusercontent.com/') ||
			url.startsWith('https://tridentcubed.com/')
		) {
			return new Response(square);
		}
		return new Response('Not found', { status: 404 });
	}
};

let folder: string;
let store: LocalStoreType;
let server: { claims: ReturnType<typeof createClaims>; store: LocalStoreType };
let db: Awaited<ReturnType<typeof createTestSignIn>>['db'];
let member: ActorType;
let admin: ActorType;
let memberRecord: string;
let adminRecord: string;

// A picture as the stand-in network or a device sends it.
async function makeSample(width: number, height: number, background: string) {
	return new Uint8Array(
		await sharp({ create: { width, height, channels: 4, background } })
			.png()
			.toBuffer()
	);
}

type AllowedType = Extract<SignatureAnswerType, { isAllowed: true }>;

// The made file a signature's Live picture shows now: the one the Preview draws, at its own address.
function madeOf(answer: AllowedType, address: string | undefined) {
	return answer.shown[address ?? '']?.match(/\/signature\/([0-9a-f]{24}\.png)$/)?.[1];
}

// A person's name in their go addresses (`/team/<name>/signature.png`).
function liveOf(answer: AllowedType) {
	return answer.signature.src?.match(/\/team\/([a-z0-9-]+)\/signature\.png$/)?.[1] ?? '';
}

// Where a person's banner sends a reader now.
async function linkOf(answer: AllowedType) {
	const link = await answerLive(server, 'team', liveOf(answer), 'banner');
	return link.headers.get('location');
}

// The made picture a signature's Live picture shows now, read from the store.
async function readMade(answer: AllowedType, address: string | undefined) {
	const bytes = await store.read(`signatures/${madeOf(answer, address)}`);
	const image = sharp(bytes);
	const { data, info } = await image
		.clone()
		.ensureAlpha()
		.raw()
		.toBuffer({ resolveWithObject: true });
	const alphaAt = (x: number, y: number) => data[(y * info.width + x) * info.channels + 3];
	return { meta: await image.metadata(), alphaAt };
}

function allowed(answer: SignatureAnswerType) {
	if (!answer.isAllowed) throw new Error(answer.reason);
	return answer;
}

beforeAll(async () => {
	square = new Uint8Array(
		await sharp({ create: { width: 600, height: 600, channels: 3, background: '#336699' } })
			.webp()
			.toBuffer()
	);
	// A website signature photo: a circle with the person over its top, the corners seeing through.
	shaped = new Uint8Array(
		await sharp(await makeSample(398, 467, '#00000000'))
			.composite([
				{
					input: Buffer.from(
						'<svg width="398" height="467"><circle cx="199" cy="268" r="199" fill="#cccccc"/></svg>'
					)
				}
			])
			.png()
			.toBuffer()
	);
	wide = await makeSample(2400, 700, '#112233ff');
	folder = await mkdtemp(join(tmpdir(), 'trident-signature-'));
	store = createLocalStore({ folder, secret: TEST_SECRET });
	const signedIn = await createTestSignIn();
	const { claims, signIn } = signedIn;
	db = signedIn.db;
	server = { claims, store };
	member = (await signIn(MEMBER_EMAIL)).actor;
	admin = (await signIn(ADMIN_EMAIL)).actor;
	const [own] = await db.select({ id: team.id }).from(team).where(eq(team.userId, member.userId));
	const [other] = await db.select({ id: team.id }).from(team).where(eq(team.userId, admin.userId));
	memberRecord = own.id;
	adminRecord = other.id;
});

afterAll(async () => {
	await rm(folder, { recursive: true, force: true });
});

describe('a person’s own email signature', () => {
	it('comes from their Team record, the Sheet filling in what the record leaves out', async () => {
		const answer = allowed(await readSignature(server, member, {}, request));

		expect(answer.signature).toMatchObject({
			id: memberRecord,
			type: 'person',
			name: 'Tynequa Shaw',
			title: 'Field Specialist / Junior Surveyor',
			email: 'T.Shaw@TridentCubed.com',
			group: 'operations@tridentcubed.com',
			socialLinks: { linkedin: 'https://www.linkedin.com/company/example' }
		});
		expect(answer.mailboxes).toEqual([]);
	});

	it('starts with their Profile Images photo, not their profile picture, drawn in a circle', async () => {
		const answer = allowed(await readSignature(server, member, {}, request));

		expect(answer.parts?.photo.source).toBe('drive:1TynequaPhoto');
		expect(answer.signature.src).toBe(`${ORIGIN}/team/tynequa-shaw/signature.png`);
		const { meta, alphaAt } = await readMade(answer, answer.signature.src);
		expect(meta).toMatchObject({ format: 'png', width: 224, height: 224 });
		expect(alphaAt(0, 0)).toBe(0);
		expect(alphaAt(223, 223)).toBe(0);
		expect(alphaAt(112, 112)).toBe(255);
	});

	it('keeps a website signature photo in the circle it was drawn in', async () => {
		const answer = allowed(await readSignature(server, admin, {}, request));

		expect(answer.parts?.photo.source).toBe(WEBSITE_PHOTO);
		const { meta } = await readMade(answer, answer.signature.src);
		expect(meta).toMatchObject({ format: 'png', width: 224, height: 263 });
	});

	it('copies the banner small, and points at the website for no picture', async () => {
		const answer = allowed(await readSignature(server, member, {}, request));
		const { banners } = answer.signature;

		expect(banners).toHaveLength(1);
		expect((await readMade(answer, banners?.[0].src)).meta).toMatchObject({
			width: 1200,
			height: 350
		});
		expect(JSON.stringify(answer.signature)).not.toContain('tridentcubed.com/emails');

		const before = asked.length;
		await readSignature(server, member, {}, request);
		expect(asked.slice(before).filter((url) => !url.startsWith(SHEETS.api))).toEqual([]);
	});

	it('points its icons and logo at clean addresses on the go address, the app’s own until it is set (#624)', async () => {
		for (const origin of [ORIGIN, GO]) {
			const go = origin === GO ? { go: { origin: GO } } : {};
			const answer = allowed(await readSignature(server, member, {}, { ...request, ...go }));
			const { icons, logoImage } = answer.signature;

			expect(icons).toEqual(
				Object.fromEntries(Object.entries(ICONS).map(([name, path]) => [name, `${origin}${path}`]))
			);
			expect(logoImage).toBe(`${origin}${LOGO}`);
		}
	});

	it('holds only clean addresses when copied: no code, no long id, no address removed (#624)', async () => {
		const answer = allowed(
			await readSignature(server, member, {}, { ...request, go: { origin: GO } })
		);
		// Every web address the signature holds, as it is copied.
		const addresses = JSON.stringify(answer.signature).match(/https?:\/\/[^"]*/g) ?? [];

		expect(answer.signature.src).toBe(`${GO}/team/tynequa-shaw/signature.png`);
		expect(answer.signature.banners?.[0]).toMatchObject({
			src: `${GO}/team/tynequa-shaw/banner.png`,
			href: `${GO}/team/tynequa-shaw/banner`
		});
		for (const address of addresses) {
			for (const removed of ['/fixed/', '/live/', '/visit/', '/signature/']) {
				expect(address).not.toContain(removed);
			}
			expect(address).not.toMatch(/[0-9a-f]{24}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}/);
		}
		const onGo = addresses.filter((address) => address.startsWith(GO));
		expect(onGo).toHaveLength(11);
		for (const address of onGo) {
			expect(address).toMatch(
				/^https:\/\/go\.tridentcubed\.com\/(?:team\/tynequa-shaw\/(?:signature\.png|banner\.png|banner)|email\/[a-z-]+\.png|branding\/logo-dark-horizontal\.png)$/
			);
		}
	});
});

describe('saving a signature’s photo and banners', () => {
	it('keeps the photo picked, its edit and its link, and back to the start with none', async () => {
		const edit = { turns: 1 };
		const answer = allowed(
			await saveSignature(
				server,
				member,
				{ photo: { source: 'drive:1LogoPhoto', edit, link: 'tridentcubed.com/team' } },
				request
			)
		);

		expect(answer.parts?.photo).toMatchObject({
			source: 'drive:1LogoPhoto',
			edit,
			link: 'https://tridentcubed.com/team',
			isPicked: true
		});
		expect(answer.signature.href).toBe('https://tridentcubed.com/team');
		expect(madeOf(answer, answer.signature.src)).toBe(
			toPictureName({ source: 'drive:1LogoPhoto', kind: 'photo', edit })
		);

		const back = allowed(await saveSignature(server, member, { photo: null }, request));
		expect(back.parts?.photo).toMatchObject({ source: 'drive:1TynequaPhoto', isPicked: false });
		expect(back.parts?.photo.edit).toBeUndefined();
	});

	it('keeps ONE banner with its link and edit, its panel in the order left, the Sheet’s again with none', async () => {
		const banner = {
			id: 'expo',
			source: 'drive:1ExpoBanner',
			link: 'https://expo.example/stand',
			edit: { turns: 2 }
		};
		const answer = allowed(await saveSignature(server, member, { banner }, request));

		expect(answer.parts?.banner).toMatchObject(banner);
		expect(answer.signature.banners).toHaveLength(1);
		expect(madeOf(answer, answer.signature.banners?.[0].src)).toBe(
			toPictureName({ source: 'drive:1ExpoBanner', kind: 'banner', edit: { turns: 2 } })
		);
		expect(await linkOf(answer)).toBe('https://expo.example/stand');

		const moved = allowed(
			await saveSignature(
				server,
				member,
				{
					banners: [
						{ source: 'drive:1ExpoBanner' },
						{ source: 'drive:1MapBanner', edit: { isFlipped: true } }
					]
				},
				request
			)
		);
		expect(moved.parts?.banners.map(({ source, edit }) => ({ source, edit }))).toEqual([
			{ source: 'drive:1ExpoBanner', edit: undefined },
			{ source: 'drive:1MapBanner', edit: { isFlipped: true } }
		]);
		expect(moved.parts?.banner?.source).toBe('drive:1ExpoBanner');

		const back = allowed(await saveSignature(server, member, { banner: null }, request));
		expect(back.parts?.banner?.source).toBe('drive:1MapBanner');
		expect(back.signature.banners).toHaveLength(1);
	});

	it('takes only a photo or banner offered, and a link that is an address', async () => {
		expect(
			await saveSignature(
				server,
				member,
				{ photo: { source: 'drive:1SomeoneElse', link: '' } },
				request
			)
		).toEqual({ isAllowed: false, reason: 'That photo is not one to pick.' });
		expect(
			await saveSignature(
				server,
				member,
				{ banner: { id: 'a', source: 'https://example.com/a.png', link: '' } },
				request
			)
		).toEqual({ isAllowed: false, reason: 'That banner is not one to pick.' });
		expect(
			await saveSignature(
				server,
				member,
				{ banners: [{ source: 'https://example.com/a.png' }] },
				request
			)
		).toEqual({ isAllowed: false, reason: 'That banner is not one to pick.' });
		expect(
			await saveSignature(
				server,
				member,
				{ banner: { id: 'a', source: 'drive:1MapBanner', link: 'not a link' } },
				request
			)
		).toEqual({ isAllowed: false, reason: 'That banner link is not an address.' });
	});

	it('shows the group emails picked, offers an Admin’s new one to everyone, and only an Admin adds one', async () => {
		const answer = allowed(
			await saveSignature(server, member, { groupEmails: ['OPERATIONS@tridentcubed.com'] }, request)
		);
		expect(answer.parts?.groupEmails).toEqual(['operations@tridentcubed.com']);
		expect(answer.signature.group).toBe('operations@tridentcubed.com');

		expect(
			await saveSignature(server, member, { groupEmails: ['made-up@example.com'] }, request)
		).toEqual({ isAllowed: false, reason: 'That group email is not one to pick.' });
		expect(
			await saveSignature(
				server,
				member,
				{ addGroup: { email: 'sales@example.com', name: 'Sales' } },
				request
			)
		).toEqual({ isAllowed: false, reason: 'Only an Admin adds a group email.' });
		expect(
			await saveSignature(server, admin, { addGroup: { email: 'not one', name: '' } }, request)
		).toEqual({ isAllowed: false, reason: 'That is not an email address.' });

		const added = allowed(
			await saveSignature(
				server,
				admin,
				{ addGroup: { email: 'sales@example.com', name: 'Sales' } },
				request
			)
		);
		expect(added.parts?.groups.at(-1)).toEqual({ email: 'sales@example.com', name: 'Sales' });
		// Added once, whoever adds it again.
		const again = allowed(
			await saveSignature(
				server,
				admin,
				{ addGroup: { email: 'SALES@example.com', name: '' } },
				request
			)
		);
		expect(
			again.parts?.groups.filter((each) => each.email.toLowerCase() === 'sales@example.com')
		).toHaveLength(1);

		const picked = allowed(
			await saveSignature(server, member, { groupEmails: ['sales@example.com'] }, request)
		);
		expect(picked.signature.group).toBe('sales@example.com');
		const none = allowed(await saveSignature(server, member, { groupEmails: [] }, request));
		expect(none.signature.group).toBeFalsy();
		const back = allowed(await saveSignature(server, member, { groupEmails: null }, request));
		expect(back.parts?.groupEmails).toEqual(['operations@tridentcubed.com']);
	});

	it('shows the company logo, copied, when the picked photo cannot be read', async () => {
		const answer = allowed(
			await saveSignature(
				server,
				member,
				{ photo: { source: 'drive:1GonePhoto', link: '' } },
				request
			)
		);

		expect(madeOf(answer, answer.signature.src)).toBe(
			toPictureName({ source: COMPANY_LOGO, kind: 'photo' })
		);
		await saveSignature(server, member, { photo: null }, request);
	});

	it('is the person’s own, or an Admin’s for anyone', async () => {
		expect(
			await saveSignature(server, member, { person: adminRecord, banners: [] }, request)
		).toEqual({
			isAllowed: false,
			reason: 'Only an Admin can open someone else’s email signature.'
		});
		const answer = allowed(
			await saveSignature(
				server,
				admin,
				{ person: memberRecord, photo: { source: 'drive:1LogoPhoto', link: '' } },
				request
			)
		);
		expect(answer.signature.id).toBe(memberRecord);
		expect(answer.parts?.photo.source).toBe('drive:1LogoPhoto');
		await saveSignature(server, admin, { person: memberRecord, photo: null }, request);
	});
});

describe('uploading a signature’s photo or banner', () => {
	it('keeps the photo as it came and shows it in its circle, offered first from then on', async () => {
		const bytes = new Uint8Array(
			await sharp({ create: { width: 900, height: 1200, channels: 3, background: '#aa3311' } })
				.jpeg()
				.toBuffer()
		);
		const answer = allowed(
			await uploadSignature(server, member, { kind: 'photo', type: 'image/jpeg', bytes }, request)
		);

		const source = answer.parts?.photo.source ?? '';
		expect(source).toMatch(/^upload:[0-9a-f]{24}\.jpg$/);
		expect(answer.parts?.photos.at(-1)).toMatchObject({
			source,
			label: 'Your upload',
			isOwn: true
		});
		const { meta, alphaAt } = await readMade(answer, answer.signature.src);
		expect(meta).toMatchObject({ width: 224, height: 224 });
		expect(alphaAt(0, 0)).toBe(0);
		const file = source.slice('upload:'.length);
		expect(await store.read(`signatures/uploads/${file}`)).toEqual(bytes);
		// The editor opens it as it came, from the app.
		expect(answer.parts?.photo.original).toBe(`/api/signature?upload=${file}`);
		expect(await readUpload(store, file)).toEqual({ bytes, type: 'image/jpeg' });
		expect(await readUpload(store, '../secret.jpg')).toBeUndefined();
		await saveSignature(server, member, { photo: null }, request);
	});

	it('takes a banner the same way, under the others, linking to the website', async () => {
		const answer = allowed(
			await uploadSignature(
				server,
				member,
				{ kind: 'banner', type: 'image/png', bytes: wide },
				request
			)
		);

		const upload = expect.stringMatching(/^upload:[0-9a-f]{24}\.png$/);
		// At the end of the panel, after the company banners in the order they were left.
		expect(answer.parts?.banners.map((each) => each.source)).toEqual([
			'drive:1ExpoBanner',
			'drive:1MapBanner',
			upload
		]);
		expect(answer.parts?.banner?.source).toEqual(upload);
		expect(answer.signature.banners).toHaveLength(1);
		expect((await readMade(answer, answer.signature.banners?.[0].src)).meta).toMatchObject({
			width: 1200,
			height: 350
		});
		expect(await linkOf(answer)).toBe('https://tridentcubed.com/');
		await saveSignature(server, member, { banner: null }, request);
	});

	it('refuses what is not a picture, and anyone else’s signature', async () => {
		const text = new TextEncoder().encode('not a picture');

		expect(
			await uploadSignature(
				server,
				member,
				{ kind: 'photo', type: 'image/jpeg', bytes: text },
				request
			)
		).toEqual({ isAllowed: false, reason: 'That picture could not be read. Try another one.' });
		expect(
			await uploadSignature(
				server,
				member,
				{ kind: 'photo', type: 'image/gif', bytes: text },
				request
			)
		).toEqual({ isAllowed: false, reason: 'Send a JPEG, PNG or WebP picture.' });
		expect(
			await uploadSignature(
				server,
				member,
				{ person: adminRecord, kind: 'photo', type: 'image/png', bytes: wide },
				request
			)
		).toEqual({
			isAllowed: false,
			reason: 'Only an Admin can open someone else’s email signature.'
		});
	});
});

describe('a signature’s Live pictures', () => {
	const LOGO_PHOTO = { source: 'drive:1LogoPhoto', link: '' };

	async function bytesOf(response: Response) {
		return new Uint8Array(await response.arrayBuffer());
	}

	it('are at addresses with their clean name, made the first time it is opened, and the same from then on', async () => {
		const first = allowed(await readSignature(server, member, {}, request));
		const name = liveOf(first);

		expect(name).toBe('tynequa-shaw');
		expect(first.signature.src).toBe(`${ORIGIN}/team/tynequa-shaw/signature.png`);
		// The banner as wide as the signature with no height, its link going on to the banner showing now.
		expect(first.signature.banners).toEqual([
			{
				href: `${ORIGIN}/team/tynequa-shaw/banner`,
				src: `${ORIGIN}/team/tynequa-shaw/banner.png`,
				alt: 'Trident Cubed',
				width: 600
			}
		]);

		const again = allowed(await readSignature(server, member, {}, request));
		const byAdmin = allowed(await readSignature(server, admin, { person: memberRecord }, request));
		const saved = allowed(await saveSignature(server, member, { photo: LOGO_PHOTO }, request));
		expect([liveOf(again), liveOf(byAdmin), liveOf(saved)]).toEqual([name, name, name]);
		await saveSignature(server, member, { photo: null }, request);
	});

	it('are built on the go address when it is set, under the same name', async () => {
		const answer = allowed(
			await readSignature(server, member, {}, { ...request, go: { origin: GO } })
		);

		expect(answer.signature.src).toBe(`${GO}/team/tynequa-shaw/signature.png`);
		expect(answer.signature.banners?.[0]).toMatchObject({
			href: `${GO}/team/tynequa-shaw/banner`,
			src: `${GO}/team/tynequa-shaw/banner.png`
		});
		expect(Object.values(answer.shown).every((made) => made.startsWith(`${GO}/signature/`))).toBe(
			true
		);
	});

	it('come with the made picture each shows now, for the Preview, which is what its live address answers', async () => {
		const answer = allowed(await readSignature(server, member, {}, request));
		const photo = toPictureName({ source: 'drive:1TynequaPhoto', kind: 'photo' });
		const banner = toPictureName({ source: 'drive:1MapBanner', kind: 'banner' });

		expect(answer.shown).toEqual({
			[`${ORIGIN}/team/tynequa-shaw/signature.png`]: `${ORIGIN}/signature/${photo}`,
			[`${ORIGIN}/team/tynequa-shaw/banner.png`]: `${ORIGIN}/signature/${banner}`
		});
		for (const [live, made] of Object.entries(answer.shown)) {
			const shown = await answerSignature(store, made.split('/').at(-1) ?? '');
			const answered = await answerLive(
				server,
				'team',
				'tynequa-shaw',
				live.split('/').at(-1) ?? ''
			);

			expect(shown.status, made).toBe(200);
			expect(await bytesOf(answered)).toEqual(await bytesOf(shown));
		}
		expect(await linkOf(answer)).toBe('https://tridentcubed.com/');
	});

	it('show a changed photo at the same address, and reset both addresses on Cloudflare in one call', async () => {
		const live = { ...request, go: GO_SETTINGS };
		const before = allowed(await readSignature(server, member, {}, live));
		const made = toPictureName({ source: 'drive:1LogoPhoto', kind: 'photo' });
		resets.length = 0;

		const changed = allowed(await saveSignature(server, member, { photo: LOGO_PHOTO }, live));

		expect(changed.signature.src).toBe(before.signature.src);
		expect(changed.shown[changed.signature.src ?? '']).toBe(`${GO}/signature/${made}`);
		expect(
			await bytesOf(await answerLive(server, 'team', 'tynequa-shaw', 'signature.png'))
		).toEqual(await store.read(`signatures/${made}`));
		expect(resets).toEqual([
			[`${GO}/team/tynequa-shaw/signature.png`, `${GO}/team/tynequa-shaw/banner.png`]
		]);

		// Opened again with nothing changed, nothing is reset.
		await readSignature(server, member, {}, live);
		expect(resets).toHaveLength(1);
		await saveSignature(server, member, { photo: null }, live);
		expect(resets).toHaveLength(2);
	});

	it('reset a changed banner, and a banner whose link alone changed', async () => {
		const live = { ...request, go: GO_SETTINGS };
		const name = liveOf(allowed(await readSignature(server, member, {}, live)));
		const banner = { id: 'expo', source: 'drive:1ExpoBanner', link: 'https://expo.example' };
		const both = [`${GO}/team/${name}/signature.png`, `${GO}/team/${name}/banner.png`];
		resets.length = 0;

		const picked = allowed(await saveSignature(server, member, { banner }, live));
		expect(madeOf(picked, picked.signature.banners?.[0].src)).toBe(
			toPictureName({ source: 'drive:1ExpoBanner', kind: 'banner' })
		);
		expect(resets).toEqual([both]);

		const linked = allowed(
			await saveSignature(
				server,
				member,
				{ banner: { ...banner, link: 'https://expo.example/stand' } },
				live
			)
		);
		expect(resets).toEqual([both, both]);
		expect(await linkOf(linked)).toBe('https://expo.example/stand');
		await saveSignature(server, member, { banner: null }, live);
		expect(resets).toHaveLength(3);
	});

	it('reset nothing without the go address, or without its Cloudflare settings', async () => {
		resets.length = 0;

		await saveSignature(server, member, { photo: LOGO_PHOTO }, request);
		await saveSignature(server, member, { photo: null }, { ...request, go: { origin: GO } });

		expect(resets).toEqual([]);
	});

	it('get a new name when the Team record’s name changes, the earlier one still answering and reset', async () => {
		const live = { ...request, go: GO_SETTINGS };
		await readSignature(server, member, {}, live);
		await db.update(team).set({ name: 'Tynequa Shaw-Reed' }).where(eq(team.id, memberRecord));

		const renamed = allowed(await readSignature(server, member, {}, live));
		resets.length = 0;
		await saveSignature(server, member, { photo: LOGO_PHOTO }, live);

		expect(renamed.signature.src).toBe(`${GO}/team/tynequa-shaw-reed/signature.png`);
		for (const name of ['tynequa-shaw-reed', 'tynequa-shaw']) {
			const response = await answerLive(server, 'team', name, 'signature.png');
			expect(response.status, name).toBe(200);
		}
		expect(resets).toEqual([
			[
				`${GO}/team/tynequa-shaw-reed/signature.png`,
				`${GO}/team/tynequa-shaw-reed/banner.png`,
				`${GO}/team/tynequa-shaw/signature.png`,
				`${GO}/team/tynequa-shaw/banner.png`
			]
		]);
		await saveSignature(server, member, { photo: null }, live);
		await db.update(team).set({ name: 'Tynequa Shaw' }).where(eq(team.id, memberRecord));
		expect(liveOf(allowed(await readSignature(server, member, {}, request)))).toBe('tynequa-shaw');
	});

	it('give a second person of the same name a name of their own', async () => {
		const [own] = await db.select({ name: team.name }).from(team).where(eq(team.id, adminRecord));
		// One organization keeps no two Team records of one name, but two can still give one name in an address.
		await db.update(team).set({ name: 'Tynequa-Shaw' }).where(eq(team.id, adminRecord));

		const second = allowed(await readSignature(server, admin, {}, request));

		expect(liveOf(second)).toBe('tynequa-shaw-2');
		expect(liveOf(allowed(await readSignature(server, member, {}, request)))).toBe('tynequa-shaw');
		await db.update(team).set({ name: own.name }).where(eq(team.id, adminRecord));
	});

	it('keep showing the banner they show when a new one cannot be made just now', async () => {
		const before = allowed(await readSignature(server, member, {}, request));
		// A banner edited a new way, which has to be made from Google Drive, while Drive cannot be reached.
		const banner = {
			id: 'expo',
			source: 'drive:1ExpoBanner',
			link: 'https://expo.example',
			edit: { turns: 3 }
		};
		drive.isDown = true;
		const answer = allowed(await saveSignature(server, member, { banner }, request));
		drive.isDown = false;

		expect(answer.parts?.banner).toMatchObject(banner);
		expect(answer.signature.banners).toEqual(before.signature.banners);
		expect(answer.shown).toEqual(before.shown);

		// Opened once Drive answers again, the new banner is made and shows.
		const mended = allowed(await readSignature(server, member, {}, request));
		expect(madeOf(mended, mended.signature.banners?.[0].src)).toBe(
			toPictureName({ source: 'drive:1ExpoBanner', kind: 'banner', edit: { turns: 3 } })
		);
		await saveSignature(server, member, { banner: null }, request);
	});

	it('are a shared mailbox’s too, under its short name in the groups folder', async () => {
		const mailbox = allowed(await readSignature(server, admin, { mailbox: 'operations' }, request));

		expect(mailbox.signature.src).toBe(`${ORIGIN}/email/groups/operations/signature.png`);
		expect(mailbox.signature.banners).toEqual([
			{
				href: `${ORIGIN}/email/groups/operations/banner`,
				src: `${ORIGIN}/email/groups/operations/banner.png`,
				alt: 'Trident Cubed',
				width: 600
			}
		]);
		const again = allowed(await readSignature(server, admin, { mailbox: 'operations' }, request));
		expect(again.signature.src).toBe(mailbox.signature.src);
	});

	it('show the company banner on a signature with no banner of its own, a shared mailbox’s too (#606)', async () => {
		const answer = allowed(await readSignature(server, admin, { mailbox: 'engineering' }, request));
		const map = toPictureName({ source: `drive:${DEFAULT_BANNER.file}`, kind: 'banner' });

		expect(answer.signature.banners).toHaveLength(1);
		expect(madeOf(answer, answer.signature.banners?.[0].src)).toBe(map);
		expect((await answerLive(server, 'mailbox', 'engineering', 'signature.png')).status).toBe(200);
		expect((await answerLive(server, 'mailbox', 'engineering', 'banner.png')).status).toBe(200);
	});
});

describe('someone else’s and the shared mailboxes’ signatures', () => {
	it('are refused to anyone but an Admin', async () => {
		expect(await readSignature(server, member, { person: adminRecord }, request)).toEqual({
			isAllowed: false,
			reason: 'Only an Admin can open someone else’s email signature.'
		});
		expect(await readSignature(server, member, { mailbox: 'operations' }, request)).toEqual({
			isAllowed: false,
			reason: 'Only an Admin can open a shared mailbox’s email signature.'
		});
	});

	it('open for an Admin, who is given the shared mailboxes to pick from', async () => {
		const person = allowed(await readSignature(server, admin, { person: memberRecord }, request));
		const mailbox = allowed(await readSignature(server, admin, { mailbox: 'operations' }, request));

		expect(person.signature.name).toBe('Tynequa Shaw');
		expect(person.mailboxes).toEqual([
			{ slug: 'engineering', name: 'Engineering', email: 'engineering@tridentcubed.com' },
			{ slug: 'operations', name: 'Operations', email: 'operations@tridentcubed.com' }
		]);
		expect(mailbox.signature).toMatchObject({ type: 'group', name: 'Operations' });
		expect(madeOf(mailbox, mailbox.signature.src)).toBe(
			toPictureName({ source: COMPANY_LOGO, kind: 'photo' })
		);
		expect(mailbox.parts).toBeUndefined();
	});

	it('say so when the record or mailbox is not there', async () => {
		const gone = '00000000-0000-4000-8000-000000000000';

		expect(await readSignature(server, admin, { person: gone }, request)).toEqual({
			isAllowed: false,
			reason: 'That Team record is not there.'
		});
		expect(await readSignature(server, admin, { mailbox: 'nobody' }, request)).toEqual({
			isAllowed: false,
			reason: 'That shared mailbox is not in the Sheet.'
		});
	});
});

describe('the Banner library in a signature (#625)', () => {
	it('is sent to an Admin with any signature they open, and to nobody else', async () => {
		const byAdmin = allowed(await readSignature(server, admin, { person: memberRecord }, request));
		const own = allowed(await readSignature(server, member, {}, request));

		expect(byAdmin.library).toEqual([]);
		expect(own.library).toBeUndefined();
	});

	it('offers a banner an Admin added to everyone, and a pick brings its link to the Live banner', async () => {
		const added = await addBanner(
			server,
			admin,
			{ folder: 'yearly', name: 'Christmas', date: '12-25', version: 1, link: 'christmas.example' },
			{ type: 'image/png', bytes: wide }
		);
		if (!added.isAllowed) throw new Error(added.reason);
		const pick = `library:${added.banner.id}`;

		const before = allowed(await readSignature(server, member, {}, request));
		// A panel the person already put in order takes a new banner at its end.
		const first = before.parts?.banners.find((each) => each.source === pick);
		expect(first).toMatchObject({
			source: pick,
			label: '12-25_christmas.png',
			preview: '/email/banners/yearly/12-25_christmas.png',
			link: 'https://christmas.example',
			isOwn: false
		});

		const answer = allowed(
			await saveSignature(
				server,
				member,
				{ banner: { id: 'b-library', source: pick, link: first?.link ?? '' } },
				request
			)
		);
		expect(answer.parts?.banner).toMatchObject({ source: pick, label: '12-25_christmas.png' });
		const [banner] = answer.signature.banners ?? [];
		expect(madeOf(answer, banner?.src)).toBe(
			toPictureName({ source: added.banner.source, kind: 'banner' })
		);
		expect(await linkOf(answer)).toBe('https://christmas.example/');
	});

	it('still lists every Drive banner beside it, and a Drive banner picked still works', async () => {
		const answer = allowed(
			await saveSignature(
				server,
				member,
				{ banner: { id: 'b-drive', source: 'drive:1ExpoBanner', link: 'https://expo.example' } },
				request
			)
		);

		const sources = answer.parts?.banners.map((each) => each.source) ?? [];
		expect(sources).toEqual(
			expect.arrayContaining([
				'drive:1MapBanner',
				'drive:1ExpoBanner',
				expect.stringMatching(/^library:/)
			])
		);
		const [banner] = answer.signature.banners ?? [];
		expect(madeOf(answer, banner?.src)).toBe(
			toPictureName({ source: 'drive:1ExpoBanner', kind: 'banner' })
		);
		expect(await linkOf(answer)).toBe('https://expo.example/');
	});
});
