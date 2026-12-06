// The go address's answers (#604, #605, #624). A Live picture (`/team/<name>/signature.png`, `/banner.png`) is
// whatever the live record of the signature by that name, now or before, shows now, read from the in-process
// database with no one signed in and kept an hour by a mail app, a day by Cloudflare, never past the next switch;
// `/team/<name>/banner` sends a reader on to the link of the banner showing now. An email picture (`/email/<file>`)
// is the shared static folder's own file, kept a day. A picture at the address emails sent before the go address keep
// (`/signature/<hash>.png`) answers as it always did. A Banner library banner (`/email/banners/<folder>/<file>`, #625)
// is its made PNG, kept a day by a mail app and a year by Cloudflare, since a library file is never replaced. Every
// "Not found" is kept by nobody.
import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';
import type { LiveCampaignType } from '#lib/app/signature/signature.types.js';
import { type ClaimsType, createClaims } from './db/claims';
import { createMemoryDatabase, type DatabaseType } from './db/index';
import * as schema from './db/schema';
import { answerBanner, answerEmail, answerLive, answerSignature } from './go';
import { writeLive } from './live';
import { createLocalStore, type LocalStoreType } from './store';

// The shared static folder's email pictures, which the go address answers under `/email/`.
const EMAILS = fileURLToPath(
	new URL('../../../../../../packages/ui/static/emails/', import.meta.url)
);

const MADE = '0123456789abcdef01234567';
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const ORGANIZATION = '11111111-1111-4111-8111-111111111111';
const STAFF = { userId: '33333333-3333-4333-8333-333333333333', organizationId: ORGANIZATION };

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

// A signature's live record, as opening it in the app writes it, and the name its addresses are at; campaigns as a
// campaign save gives them.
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
	return record.name ?? '';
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

describe('an email picture of the shared static folder on the go address', () => {
	// What SvelteKit's `read` gives for a file the code brought in: here, the file itself from the static folder.
	const asked: string[] = [];
	function read(asset: string) {
		asked.push(asset);
		return new Response(readFileSync(join(EMAILS, asset.slice(asset.lastIndexOf('/') + 1))), {
			headers: { 'content-type': 'image/png' }
		});
	}

	it('answers the folder’s own file byte for byte, to anyone, kept a day by a mail app and by Cloudflare', async () => {
		for (const file of ['icon-phone.png', 'icon-whatsapp.png', 'bbb-logo.png']) {
			const response = await answerEmail(file, read);

			expect(response.status, file).toBe(200);
			expect(await bytesOf(response)).toEqual(new Uint8Array(readFileSync(join(EMAILS, file))));
			expect(response.headers.get('content-type')).toBe('image/png');
			expect(response.headers.get('cache-control')).toBe('public, max-age=86400');
			expect(response.headers.get('cloudflare-cdn-cache-control')).toBe('public, max-age=86400');
			expect(response.headers.get('access-control-allow-origin')).toBe('*');
			expect([...response.headers.values()].join()).not.toContain('s-maxage');
		}
		expect(asked.at(-1)).toMatch(/\/emails\/bbb-logo\.png$/);
	});

	it('answers "Not found", kept by nobody, for anything but the folder’s icons and BBB logo', async () => {
		const before = asked.length;
		for (const file of [
			'icon-fax.png',
			'profile.png',
			'email-logo.png',
			'Icon-Phone.png',
			'icon-phone.png.map',
			'banners',
			'..%2Fbranding%2Flogo.png',
			'../branding/logo.png',
			'banners/trident-cubed-map.png',
			''
		]) {
			const response = await answerEmail(file, read);

			expect(response.status, file).toBe(404);
			expect(await response.json()).toEqual({ message: 'Not found.' });
			expect(response.headers.get('cache-control')).toBe('no-store');
		}
		expect(asked.length).toBe(before);
	});
});

describe('a Banner library banner on the go address', () => {
	async function makeBanner(folder: string, file: string, made: string) {
		await db.insert(schema.signatureBanner).values({
			id: crypto.randomUUID(),
			organizationId: ORGANIZATION,
			folder,
			name: file,
			file,
			link: 'https://show.example',
			source: 'upload:0123456789abcdef01234567.png',
			made
		});
	}

	it('answers its made picture to anyone, kept a day by a mail app and a year by Cloudflare', async () => {
		await makeBanner('campaign', '2026-06-16_breakbulk-europe.png', OWN.file);

		const response = await answerBanner(server, 'campaign', '2026-06-16_breakbulk-europe.png');

		expect(response.status).toBe(200);
		expect(await bytesOf(response)).toEqual(OWN.bytes);
		expect(response.headers.get('content-type')).toBe('image/png');
		expect(response.headers.get('cache-control')).toBe('public, max-age=86400');
		expect(response.headers.get('cloudflare-cdn-cache-control')).toBe('public, max-age=31536000');
		expect(response.headers.get('access-control-allow-origin')).toBe('*');
		expect([...response.headers.values()].join()).not.toContain('s-maxage');
	});

	it('answers "Not found", kept by nobody, for anything else', async () => {
		await makeBanner('yearly', '12-25_christmas.png', 'ffffffffffffffffffffffff.png');
		const asks: [string, string][] = [
			['banner', '2026-06-16_breakbulk-europe.png'],
			['campaign', '2026-06-16_breakbulk-europe'],
			['campaign', 'nothing.png'],
			['uploads', '0123456789abcdef01234567.png'],
			// Its made picture is not in the store.
			['yearly', '12-25_christmas.png']
		];

		for (const [folder, file] of asks) {
			const response = await answerBanner(server, folder, file);

			expect(response.status, `${folder}/${file}`).toBe(404);
			expect(await response.json()).toEqual({ message: 'Not found.' });
			expect(response.headers.get('cache-control')).toBe('no-store');
		}
		expect(
			(await answerBanner({ store }, 'campaign', '2026-06-16_breakbulk-europe.png')).status
		).toBe(404);
		expect(
			(await answerBanner({ claims }, 'campaign', '2026-06-16_breakbulk-europe.png')).status
		).toBe(404);
	});
});

describe('a Live picture on the go address', () => {
	it('answers the person’s photo to anyone, kept an hour by a mail app and a day by Cloudflare', async () => {
		const name = await makeRecord('team:photo', { photo: PHOTO.file, nameFrom: 'Pat Photo' });

		const response = await answerLive(server, 'team', name, 'signature.png', PLAIN_DAY);

		expect(name).toBe('pat-photo');
		expect(response.status).toBe(200);
		expect(await bytesOf(response)).toEqual(PHOTO.bytes);
		expect(response.headers.get('content-type')).toBe('image/png');
		expect(response.headers.get('cache-control')).toBe('public, max-age=3600');
		expect(response.headers.get('cloudflare-cdn-cache-control')).toBe('public, max-age=86400');
		// Vercel would keep a `public, max-age` answer too, and nothing resets its copy.
		expect(response.headers.get('vercel-cdn-cache-control')).toBe('no-store');
		expect(response.headers.get('access-control-allow-origin')).toBe('*');
		expect([...response.headers.values()].join()).not.toContain('s-maxage');
	});

	it('answers the person’s own banner at its own address', async () => {
		const name = await makeRecord('team:banner', {
			photo: PHOTO.file,
			banner: { file: OWN.file, link: 'https://own.example' },
			nameFrom: 'Bea Banner'
		});

		const response = await answerLive(server, 'team', name, 'banner.png', PLAIN_DAY);

		expect(await bytesOf(response)).toEqual(OWN.bytes);
		expect(response.headers.get('cache-control')).toBe('public, max-age=3600');
		expect(response.headers.get('cloudflare-cdn-cache-control')).toBe('public, max-age=86400');
	});

	it('answers the picture changed to, at the same address, once the record is written again', async () => {
		const name = await makeRecord('team:swap', { photo: PHOTO.file, nameFrom: 'Sam Swap' });

		await writeLive(claims, STAFF, 'team:swap', { photo: OWN.file });

		const response = await answerLive(server, 'team', name, 'signature.png', PLAIN_DAY);
		expect(await bytesOf(response)).toEqual(OWN.bytes);
	});

	it('answers at a name the person had before, after their Team record’s name changed', async () => {
		await makeRecord('team:renamed', { photo: PHOTO.file, nameFrom: 'Rae Old' });

		await writeLive(claims, STAFF, 'team:renamed', { photo: OWN.file, nameFrom: 'Rae New' });

		for (const name of ['rae-old', 'rae-new']) {
			const response = await answerLive(server, 'team', name, 'signature.png', PLAIN_DAY);
			expect(response.status, name).toBe(200);
			expect(await bytesOf(response)).toEqual(OWN.bytes);
		}
	});

	it('answers a running campaign’s banner, kept no longer than to the next switch', async () => {
		const name = await makeRecord(
			'team:campaign',
			{
				photo: PHOTO.file,
				banner: { file: OWN.file, link: 'https://own.example' },
				nameFrom: 'Cam Paign'
			},
			[CAMPAIGN]
		);

		const banner = await answerLive(server, 'team', name, 'banner.png', EXPO_DAY);
		expect(await bytesOf(banner)).toEqual(EXPO.bytes);
		// Twelve hours to the midnight it ends: a mail app's hour stands, Cloudflare keeps it to the switch.
		expect(banner.headers.get('cache-control')).toBe('public, max-age=3600');
		expect(banner.headers.get('cloudflare-cdn-cache-control')).toBe('public, max-age=43200');

		const last = await answerLive(
			server,
			'team',
			name,
			'banner.png',
			new Date('2026-12-13T05:50:00Z')
		);
		expect(last.headers.get('cache-control')).toBe('public, max-age=600');
		expect(last.headers.get('cloudflare-cdn-cache-control')).toBe('public, max-age=600');

		const after = await answerLive(
			server,
			'team',
			name,
			'banner.png',
			new Date('2026-12-13T06:00:00Z')
		);
		expect(await bytesOf(after)).toEqual(OWN.bytes);
		// A campaign never changes the photo, so the photo is kept as long as ever.
		const photo = await answerLive(server, 'team', name, 'signature.png', EXPO_DAY);
		expect(photo.headers.get('cloudflare-cdn-cache-control')).toBe('public, max-age=86400');
	});

	it('answers "Not found", kept by nobody, for a banner address with nothing to show', async () => {
		const name = await makeRecord('team:bare', {
			photo: PHOTO.file,
			banner: null,
			nameFrom: 'Bo Bare'
		});

		const response = await answerLive(server, 'team', name, 'banner.png', PLAIN_DAY);

		expect(response.status).toBe(404);
		expect(await response.json()).toEqual({ message: 'Not found.' });
		expect(response.headers.get('cache-control')).toBe('no-store');
	});

	it('answers "Not found", kept by nobody, for anything else', async () => {
		const name = await makeRecord('team:other', {
			photo: 'ffffffffffffffffffffffff.png',
			banner: { file: OWN.file, link: '' },
			nameFrom: 'Oli Other'
		});
		const asks: [string, string][] = [
			['nobody-here', 'signature.png'],
			['Oli-Other', 'banner.png'],
			[name, 'photo.png'],
			[name, 'logo.png'],
			[name, 'signature.jpg'],
			[name, 'banner.png.map'],
			[name, 'banners'],
			// Its photo's file is not in the store.
			[name, 'signature.png']
		];

		for (const [person, file] of asks) {
			const response = await answerLive(server, 'team', person, file, PLAIN_DAY);

			expect(response.status, `${person}/${file}`).toBe(404);
			expect(response.headers.get('cache-control')).toBe('no-store');
		}
		// A person's name among groups finds nothing.
		expect((await answerLive(server, 'mailbox', name, 'banner.png', PLAIN_DAY)).status).toBe(404);
		expect((await answerLive({ store }, 'team', name, 'banner.png', PLAIN_DAY)).status).toBe(404);
		expect((await answerLive({ claims }, 'team', name, 'banner.png', PLAIN_DAY)).status).toBe(404);
	});

	it('answers a group’s pictures at its own name, for the address its own ticket opens', async () => {
		const name = await makeRecord('mailbox:operations', {
			photo: PHOTO.file,
			nameFrom: 'Operations'
		});

		const response = await answerLive(server, 'mailbox', name, 'signature.png', PLAIN_DAY);

		expect(name).toBe('operations');
		expect(await bytesOf(response)).toEqual(PHOTO.bytes);
		expect((await answerLive(server, 'team', name, 'signature.png', PLAIN_DAY)).status).toBe(404);
	});
});

describe('a banner’s link on the go address', () => {
	it('sends a reader on to the link of the banner showing now, kept by nobody', async () => {
		const name = await makeRecord(
			'team:visit',
			{
				photo: PHOTO.file,
				banner: { file: OWN.file, link: 'https://own.example/page?x=1' },
				nameFrom: 'Vic Visit'
			},
			[CAMPAIGN]
		);

		const own = await answerLive(server, 'team', name, 'banner', PLAIN_DAY);
		expect(own.status).toBe(302);
		expect(own.headers.get('location')).toBe('https://own.example/page?x=1');
		expect(own.headers.get('cache-control')).toBe('no-store');

		const campaign = await answerLive(server, 'team', name, 'banner', EXPO_DAY);
		expect(campaign.status).toBe(302);
		expect(campaign.headers.get('location')).toBe('https://expo.example/stand');
		expect(campaign.headers.get('cache-control')).toBe('no-store');
	});

	it('sends a reader to the website when the banner has no link, or no banner shows', async () => {
		const bare = await makeRecord('team:nolink', {
			banner: { file: OWN.file, link: '' },
			nameFrom: 'No Link'
		});
		const none = await makeRecord('team:nobanner', {
			photo: PHOTO.file,
			banner: null,
			nameFrom: 'No Banner'
		});
		const odd = await makeRecord('team:oddlink', {
			banner: { file: OWN.file, link: 'not a link' },
			nameFrom: 'Odd Link'
		});

		for (const name of [bare, none, odd]) {
			const response = await answerLive(server, 'team', name, 'banner', PLAIN_DAY);

			expect(response.status).toBe(302);
			expect(response.headers.get('location')).toBe('https://tridentcubed.com');
			expect(response.headers.get('cache-control')).toBe('no-store');
		}
	});

	it('answers "Not found", kept by nobody, for a signature that is not there', async () => {
		for (const name of ['nobody-here', 'Not A Name']) {
			const response = await answerLive(server, 'team', name, 'banner', PLAIN_DAY);

			expect(response.status).toBe(404);
			expect(response.headers.get('cache-control')).toBe('no-store');
		}
		expect((await answerLive({}, 'team', 'vic-visit', 'banner', PLAIN_DAY)).status).toBe(404);
	});
});
