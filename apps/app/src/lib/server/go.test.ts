// The go address's answers (#604, #605). A Fixed picture is the PNG the server made into the file store's signatures
// folder, answered to anyone at `/fixed/<name>.<hash>.png` and kept a year; any other name is "Not found". A Live
// picture (`/live/<signature>/photo.png`, `/banner.png`) is whatever its signature's live record shows now, read from
// the in-process database with no one signed in and kept an hour by a mail app, a day by Cloudflare, never past the
// next switch; `/visit/<signature>` sends a reader on to the link of the banner showing now. A picture at the address
// emails sent before the go address keep (`/signature/<hash>.png`) answers as it always did, and its "Not found" is
// kept by nobody too.
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';
import type { LiveCampaignType } from '#lib/signature/signature.types.js';
import { type ClaimsType, createClaims } from './db/claims';
import { createMemoryDatabase, type DatabaseType } from './db/index';
import * as schema from './db/schema';
import { answerFixed, answerLive, answerSignature, answerVisit } from './go';
import { writeLive } from './live';
import { createLocalStore, type LocalStoreType } from './store';

const MADE = '0123456789abcdef01234567';
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const ORGANIZATION = '11111111-1111-4111-8111-111111111111';
const STAFF = { userId: '33333333-3333-4333-8333-333333333333', organizationId: ORGANIZATION };
const GONE = '00000000-0000-4000-8000-000000000000';

// Three made pictures, each with bytes of its own.
const PHOTO = { file: 'aaaaaaaaaaaaaaaaaaaaaaaa.png', bytes: new Uint8Array([...PNG, 10]) };
const OWN = { file: 'bbbbbbbbbbbbbbbbbbbbbbbb.png', bytes: new Uint8Array([...PNG, 20]) };
const EXPO = { file: 'cccccccccccccccccccccccc.png', bytes: new Uint8Array([...PNG, 30]) };
const CAMPAIGN: LiveCampaignType = {
	id: 'expo',
	kind: 'once',
	start: '2026-12-10',
	end: '2026-12-12',
	file: EXPO.file,
	link: 'https://expo.example/stand'
};
// A plain day with no campaign near, then the campaign's last day at noon Central, twelve hours before it ends.
const PLAIN_DAY = new Date('2026-06-01T12:00:00Z');
const EXPO_DAY = new Date('2026-12-12T18:00:00Z');

let folder: string;
let store: LocalStoreType;
let db: DatabaseType;
let claims: ClaimsType;
let server: { claims: ClaimsType; store: LocalStoreType };

// A signature's live record, as opening it in the app writes it; campaigns as a later ticket's save will.
async function makeRecord(
	owner: string,
	pictures: Parameters<typeof writeLive>[3],
	campaigns: LiveCampaignType[] = []
) {
	const { record } = await writeLive(claims, STAFF, owner, pictures);
	if (campaigns.length) {
		await db
			.update(schema.signatureLive)
			.set({ campaigns })
			.where(eq(schema.signatureLive.id, record.id));
	}
	return record.id;
}

async function bytesOf(response: Response) {
	return new Uint8Array(await response.arrayBuffer());
}

beforeAll(async () => {
	folder = await mkdtemp(join(tmpdir(), 'trident-go-'));
	store = createLocalStore({ folder, secret: 'go-test-secret-at-least-32-characters' });
	await store.write(`signatures/${MADE}.png`, PNG, 'image/png');
	for (const made of [PHOTO, OWN, EXPO]) {
		await store.write(`signatures/${made.file}`, made.bytes, 'image/png');
	}
	db = await createMemoryDatabase();
	await db.insert(schema.organization).values({ id: ORGANIZATION, name: 'Ours', slug: 'ours' });
	claims = createClaims(db);
	server = { claims, store };
});

afterAll(async () => {
	await rm(folder, { recursive: true, force: true });
});

describe('a signature picture at the address emails already sent keep', () => {
	it('answers the made PNG to anyone, kept a year as before', async () => {
		const response = await answerSignature(store, `${MADE}.png`);

		expect(response.status).toBe(200);
		expect(await bytesOf(response)).toEqual(PNG);
		expect(response.headers.get('content-type')).toBe('image/png');
		expect(response.headers.get('cache-control')).toBe(
			'public, max-age=31536000, s-maxage=31536000, immutable'
		);
		expect(response.headers.get('access-control-allow-origin')).toBe('*');
	});

	it('answers "Not found", kept by nobody, for a picture not made, any other name, and with no file store', async () => {
		const answers = [
			await answerSignature(store, 'ffffffffffffffffffffffff.png'),
			await answerSignature(store, `phone.${MADE}.png`),
			await answerSignature(store, `${MADE}.webp`),
			await answerSignature(store, '..%2Fuploads%2Fsecret.png'),
			await answerSignature(undefined, `${MADE}.png`)
		];

		for (const response of answers) {
			expect(response.status).toBe(404);
			expect(await response.json()).toEqual({ message: 'Not found.' });
			// Cloudflare sits in front of this address on the go host: a "Not found" it kept would hide the picture.
			expect(response.headers.get('cache-control')).toBe('no-store');
		}
	});
});

describe('a Fixed picture on the go address', () => {
	it('answers the made PNG to anyone, kept a year and never changed', async () => {
		const response = await answerFixed(store, `phone.${MADE}.png`);

		expect(response.status).toBe(200);
		expect(new Uint8Array(await response.arrayBuffer())).toEqual(PNG);
		expect(response.headers.get('content-type')).toBe('image/png');
		expect(response.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
		expect(response.headers.get('access-control-allow-origin')).toBe('*');
	});

	it('answers the same picture whatever name a person reads in its address', async () => {
		const response = await answerFixed(store, `logo.${MADE}.png`);

		expect(new Uint8Array(await response.arrayBuffer())).toEqual(PNG);
	});

	it('answers "Not found" for any other name, and kept by nobody', async () => {
		for (const file of [
			`${MADE}.png`,
			`Phone.${MADE}.png`,
			`phone2.${MADE}.png`,
			`phone.${MADE}.webp`,
			`phone.${MADE}.png.map`,
			`phone.${MADE.slice(1)}.png`,
			'phone.ffffffffffffffffffffffff.png',
			`phone..${MADE}.png`,
			'..%2Fuploads%2Fsecret.png'
		]) {
			const response = await answerFixed(store, file);

			expect(response.status, file).toBe(404);
			expect(await response.json()).toEqual({ message: 'Not found.' });
			expect(response.headers.get('cache-control')).toBe('no-store');
		}
	});

	it('answers "Not found" while the app has no file store', async () => {
		const response = await answerFixed(undefined, `phone.${MADE}.png`);

		expect(response.status).toBe(404);
	});
});

describe('a Live picture on the go address', () => {
	it('answers the signature’s photo to anyone, kept an hour by a mail app and a day by Cloudflare', async () => {
		const id = await makeRecord('team:photo', { photo: PHOTO.file });

		const response = await answerLive(server, id, 'photo.png', PLAIN_DAY);

		expect(response.status).toBe(200);
		expect(await bytesOf(response)).toEqual(PHOTO.bytes);
		expect(response.headers.get('content-type')).toBe('image/png');
		expect(response.headers.get('cache-control')).toBe('public, max-age=3600');
		expect(response.headers.get('cloudflare-cdn-cache-control')).toBe('public, max-age=86400');
		expect(response.headers.get('access-control-allow-origin')).toBe('*');
		expect([...response.headers.values()].join()).not.toContain('s-maxage');
	});

	it('answers the signature’s own banner at its own address', async () => {
		const id = await makeRecord('team:banner', {
			photo: PHOTO.file,
			banner: { file: OWN.file, link: 'https://own.example' }
		});

		const response = await answerLive(server, id, 'banner.png', PLAIN_DAY);

		expect(await bytesOf(response)).toEqual(OWN.bytes);
		expect(response.headers.get('cache-control')).toBe('public, max-age=3600');
		expect(response.headers.get('cloudflare-cdn-cache-control')).toBe('public, max-age=86400');
	});

	it('answers the picture changed to, at the same address, once the record is written again', async () => {
		const id = await makeRecord('team:swap', { photo: PHOTO.file });

		await writeLive(claims, STAFF, 'team:swap', { photo: OWN.file });

		expect(await bytesOf(await answerLive(server, id, 'photo.png', PLAIN_DAY))).toEqual(OWN.bytes);
	});

	it('answers a running campaign’s banner, kept no longer than to the next switch', async () => {
		const id = await makeRecord(
			'team:campaign',
			{ photo: PHOTO.file, banner: { file: OWN.file, link: 'https://own.example' } },
			[CAMPAIGN]
		);

		const banner = await answerLive(server, id, 'banner.png', EXPO_DAY);
		expect(await bytesOf(banner)).toEqual(EXPO.bytes);
		// Twelve hours to the midnight it ends: a mail app's hour stands, Cloudflare keeps it to the switch.
		expect(banner.headers.get('cache-control')).toBe('public, max-age=3600');
		expect(banner.headers.get('cloudflare-cdn-cache-control')).toBe('public, max-age=43200');

		const last = await answerLive(server, id, 'banner.png', new Date('2026-12-13T05:50:00Z'));
		expect(last.headers.get('cache-control')).toBe('public, max-age=600');
		expect(last.headers.get('cloudflare-cdn-cache-control')).toBe('public, max-age=600');

		const after = await answerLive(server, id, 'banner.png', new Date('2026-12-13T06:00:00Z'));
		expect(await bytesOf(after)).toEqual(OWN.bytes);
		// A campaign never changes the photo, so the photo is kept as long as ever.
		const photo = await answerLive(server, id, 'photo.png', EXPO_DAY);
		expect(photo.headers.get('cloudflare-cdn-cache-control')).toBe('public, max-age=86400');
	});

	it('answers "Not found", kept by nobody, for a banner address with nothing to show', async () => {
		const id = await makeRecord('team:bare', { photo: PHOTO.file, banner: null });

		const response = await answerLive(server, id, 'banner.png', PLAIN_DAY);

		expect(response.status).toBe(404);
		expect(await response.json()).toEqual({ message: 'Not found.' });
		expect(response.headers.get('cache-control')).toBe('no-store');
	});

	it('answers "Not found", kept by nobody, for anything else', async () => {
		const id = await makeRecord('team:other', {
			photo: 'ffffffffffffffffffffffff.png',
			banner: { file: OWN.file, link: '' }
		});
		const asks: [string, string][] = [
			[GONE, 'photo.png'],
			['not-an-id', 'photo.png'],
			[id, 'logo.png'],
			[id, 'photo.jpg'],
			[id, 'banner.png.map'],
			// Its photo's file is not in the store.
			[id, 'photo.png']
		];

		for (const [signature, file] of asks) {
			const response = await answerLive(server, signature, file, PLAIN_DAY);

			expect(response.status, `${signature}/${file}`).toBe(404);
			expect(response.headers.get('cache-control')).toBe('no-store');
		}
		expect((await answerLive({ store }, id, 'banner.png', PLAIN_DAY)).status).toBe(404);
		expect((await answerLive({ claims }, id, 'banner.png', PLAIN_DAY)).status).toBe(404);
	});
});

describe('a banner’s link on the go address', () => {
	it('sends a reader on to the link of the banner showing now, kept by nobody', async () => {
		const id = await makeRecord(
			'team:visit',
			{ photo: PHOTO.file, banner: { file: OWN.file, link: 'https://own.example/page?x=1' } },
			[CAMPAIGN]
		);

		const own = await answerVisit(server, id, PLAIN_DAY);
		expect(own.status).toBe(302);
		expect(own.headers.get('location')).toBe('https://own.example/page?x=1');
		expect(own.headers.get('cache-control')).toBe('no-store');

		const campaign = await answerVisit(server, id, EXPO_DAY);
		expect(campaign.status).toBe(302);
		expect(campaign.headers.get('location')).toBe('https://expo.example/stand');
		expect(campaign.headers.get('cache-control')).toBe('no-store');
	});

	it('sends a reader to the website when the banner has no link, or no banner shows', async () => {
		const bare = await makeRecord('team:nolink', { banner: { file: OWN.file, link: '' } });
		const none = await makeRecord('team:nobanner', { photo: PHOTO.file, banner: null });
		const odd = await makeRecord('team:oddlink', {
			banner: { file: OWN.file, link: 'not a link' }
		});

		for (const id of [bare, none, odd]) {
			const response = await answerVisit(server, id, PLAIN_DAY);

			expect(response.status).toBe(302);
			expect(response.headers.get('location')).toBe('https://tridentcubed.com');
			expect(response.headers.get('cache-control')).toBe('no-store');
		}
	});

	it('answers "Not found", kept by nobody, for a signature that is not there', async () => {
		for (const id of [GONE, 'not-an-id']) {
			const response = await answerVisit(server, id, PLAIN_DAY);

			expect(response.status).toBe(404);
			expect(response.headers.get('cache-control')).toBe('no-store');
		}
		expect((await answerVisit({}, GONE, PLAIN_DAY)).status).toBe(404);
	});
});
