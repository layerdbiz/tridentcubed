// Live records (#605) on the in-process database: a signature's record is made once and keeps its id, a write
// changes only what it is given, only the organization writes it, and anyone reads one by its id, since a reader's
// mail app is signed out.
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vite-plus/test';
import { type ClaimsType, createClaims } from './db/claims';
import { createMemoryDatabase } from './db/index';
import * as schema from './db/schema';
import { readLive, writeLive } from './live';

const OURS = '11111111-1111-4111-8111-111111111111';
const THEIRS = '22222222-2222-4222-8222-222222222222';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const PHOTO = 'aaaaaaaaaaaaaaaaaaaaaaaa.png';
const BANNER = { file: 'bbbbbbbbbbbbbbbbbbbbbbbb.png', link: 'https://tridentcubed.com' };
const NOBODY = { userId: '', organizationId: null };

let claims: ClaimsType;
const ours = { userId: randomUUID(), organizationId: OURS };
const theirs = { userId: randomUUID(), organizationId: THEIRS };

beforeAll(async () => {
	const db = await createMemoryDatabase();
	await db.insert(schema.organization).values([
		{ id: OURS, name: 'Ours', slug: 'ours' },
		{ id: THEIRS, name: 'Theirs', slug: 'theirs' }
	]);
	claims = createClaims(db);
});

describe('a signature’s live record', () => {
	it('is made the first time it is written, with an id that never changes', async () => {
		const made = await writeLive(claims, ours, 'team:ana', { photo: PHOTO, banner: BANNER });

		expect(made.record).toEqual({
			id: expect.stringMatching(UUID),
			photo: PHOTO,
			banner: BANNER,
			fallback: null,
			campaigns: []
		});
		expect(made.isChanged).toBe(false);

		const again = await writeLive(claims, ours, 'team:ana', { photo: PHOTO, banner: BANNER });
		expect(again).toEqual({ record: made.record, isChanged: false });
	});

	it('says so when a write changes it, and keeps its id', async () => {
		const before = await writeLive(claims, ours, 'team:ben', { photo: PHOTO, banner: BANNER });
		const photo = 'cccccccccccccccccccccccc.png';

		const changed = await writeLive(claims, ours, 'team:ben', { photo, banner: BANNER });

		expect(changed.isChanged).toBe(true);
		expect(changed.record).toEqual({ ...before.record, photo });
		const linked = await writeLive(claims, ours, 'team:ben', {
			banner: { ...BANNER, link: 'https://expo.example' }
		});
		expect(linked.isChanged).toBe(true);
		expect(linked.record.id).toBe(before.record.id);
		expect(linked.record.banner?.link).toBe('https://expo.example');
	});

	it('leaves a part not given as it is, and takes its banner away when told it has none', async () => {
		const before = await writeLive(claims, ours, 'team:cat', { photo: PHOTO, banner: BANNER });

		const left = await writeLive(claims, ours, 'team:cat', {});
		expect(left).toEqual({ record: before.record, isChanged: false });

		const none = await writeLive(claims, ours, 'team:cat', { banner: null });
		expect(none.isChanged).toBe(true);
		expect(none.record).toEqual({ ...before.record, banner: null });
	});

	it('is one per signature, a person’s or a shared mailbox’s, in each organization', async () => {
		const person = await writeLive(claims, ours, 'team:dan', { photo: PHOTO });
		const mailbox = await writeLive(claims, ours, 'mailbox:operations', { photo: PHOTO });
		const other = await writeLive(claims, theirs, 'mailbox:operations', { banner: BANNER });

		expect(new Set([person.record.id, mailbox.record.id, other.record.id]).size).toBe(3);
		// Their write changed only their own.
		expect((await readLive(claims, mailbox.record.id))?.banner).toBeNull();
		expect((await readLive(claims, other.record.id))?.banner).toEqual(BANNER);
	});

	it('is not written for someone with no organization', async () => {
		await expect(writeLive(claims, NOBODY, 'team:eve', { photo: PHOTO })).rejects.toThrow(
			'A live record is written for an organization.'
		);
	});
});

describe('reading a live record with no one signed in', () => {
	it('finds it by its id', async () => {
		const { record } = await writeLive(claims, ours, 'team:fay', { photo: PHOTO, banner: BANNER });

		expect(await readLive(claims, record.id)).toEqual(record);
	});

	it('finds nothing for an id no record has, or for anything that is not an id', async () => {
		expect(await readLive(claims, randomUUID())).toBeUndefined();
		expect(await readLive(claims, 'team:fay')).toBeUndefined();
		expect(await readLive(claims, "'; drop table signature_live; --")).toBeUndefined();
	});

	it('changes nothing: only the organization writes its records', async () => {
		const { record } = await writeLive(claims, ours, 'team:gus', { photo: PHOTO });
		const { signatureLive } = schema;

		const changed = await claims.run(NOBODY, (tx) =>
			tx
				.update(signatureLive)
				.set({ photo: 'dddddddddddddddddddddddd.png' })
				.where(eq(signatureLive.id, record.id))
				.returning({ id: signatureLive.id })
		);
		const removed = await claims.run(theirs, (tx) =>
			tx
				.delete(signatureLive)
				.where(eq(signatureLive.id, record.id))
				.returning({ id: signatureLive.id })
		);
		const added = claims.run(NOBODY, (tx) =>
			tx.insert(signatureLive).values({ id: randomUUID(), organizationId: OURS, owner: 'team:x' })
		);

		expect(changed).toEqual([]);
		expect(removed).toEqual([]);
		await expect(added).rejects.toThrow();
		expect(await readLive(claims, record.id)).toEqual(record);
	});
});
