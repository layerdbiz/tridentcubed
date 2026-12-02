// Live records (#605) on the in-process database: a signature's record is made once and keeps its id, a write
// changes only what it is given, only the organization writes it, and anyone reads one by its id, since a reader's
// mail app is signed out. A write given something from the Campaigns that is out of date writes nothing and says so.
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vite-plus/test';
import { type ClaimsType, createClaims } from './db/claims';
import { createMemoryDatabase } from './db/index';
import * as schema from './db/schema';
import { readLive, rewriteLive, writeLive } from './live';

const OURS = '11111111-1111-4111-8111-111111111111';
const THEIRS = '22222222-2222-4222-8222-222222222222';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const PHOTO = 'aaaaaaaaaaaaaaaaaaaaaaaa.png';
const BANNER = { file: 'bbbbbbbbbbbbbbbbbbbbbbbb.png', link: 'https://tridentcubed.com' };
const COMPANY = { file: 'eeeeeeeeeeeeeeeeeeeeeeee.png', link: 'https://tridentcubed.com' };
const NEW_COMPANY = { file: 'ffffffffffffffffffffffff.png', link: 'https://expo.example' };
const THIRD = '33333333-3333-4333-8333-333333333333';
const FOURTH = '44444444-4444-4444-8444-444444444444';
const FIFTH = '55555555-5555-4555-8555-555555555555';
const NOBODY = { userId: '', organizationId: null };

let claims: ClaimsType;
const ours = { userId: randomUUID(), organizationId: OURS };
const theirs = { userId: randomUUID(), organizationId: THEIRS };
const third = { userId: randomUUID(), organizationId: THIRD };
const fourth = { userId: randomUUID(), organizationId: FOURTH };
const fifth = { userId: randomUUID(), organizationId: FIFTH };

beforeAll(async () => {
	const db = await createMemoryDatabase();
	await db.insert(schema.organization).values([
		{ id: OURS, name: 'Ours', slug: 'ours' },
		{ id: THEIRS, name: 'Theirs', slug: 'theirs' },
		{ id: THIRD, name: 'Third', slug: 'third' },
		{ id: FOURTH, name: 'Fourth', slug: 'fourth' },
		{ id: FIFTH, name: 'Fifth', slug: 'fifth' }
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

	it('keeps the company banner it is given, and says it changed only when what it shows did (#606)', async () => {
		const own = await writeLive(claims, ours, 'team:hal', {
			photo: PHOTO,
			banner: BANNER,
			fallback: COMPANY
		});
		expect(own.record.fallback).toEqual(COMPANY);

		// With a banner of its own it shows the same, whatever the company banner is.
		const kept = await writeLive(claims, ours, 'team:hal', { fallback: NEW_COMPANY });
		expect(kept.record.fallback).toEqual(NEW_COMPANY);
		expect(kept.isChanged).toBe(false);

		// With none of its own it shows the company banner, so a new one changes it.
		await writeLive(claims, ours, 'team:ida', { photo: PHOTO, banner: null, fallback: COMPANY });
		const swapped = await writeLive(claims, ours, 'team:ida', { fallback: NEW_COMPANY });
		expect(swapped.isChanged).toBe(true);
		expect((await writeLive(claims, ours, 'team:ida', {})).record.fallback).toEqual(NEW_COMPANY);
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

describe('giving every live record a new company banner (#606)', () => {
	it('rewrites each of the organization’s records and answers those whose banner now shows something else', async () => {
		const pictures = { photo: PHOTO, fallback: COMPANY };
		const own = await writeLive(claims, third, 'team:own', { ...pictures, banner: BANNER });
		const follows = await writeLive(claims, third, 'team:follows', pictures);
		const mailbox = await writeLive(claims, third, 'mailbox:operations', pictures);
		const outside = await writeLive(claims, ours, 'team:outside', pictures);

		const changed = await rewriteLive(claims, third, { fallback: NEW_COMPANY });

		expect(changed.map((each) => each.id).sort()).toEqual(
			[follows.record.id, mailbox.record.id].sort()
		);
		for (const { record } of [own, follows, mailbox]) {
			expect((await readLive(claims, record.id))?.fallback).toEqual(NEW_COMPANY);
		}
		expect((await readLive(claims, own.record.id))?.banner).toEqual(BANNER);
		expect((await readLive(claims, outside.record.id))?.fallback).toEqual(COMPANY);
	});

	it('answers none when nothing changed, and those that follow it when its link alone did', async () => {
		expect(await rewriteLive(claims, third, { fallback: NEW_COMPANY })).toEqual([]);

		const linked = await rewriteLive(claims, third, {
			fallback: { ...NEW_COMPANY, link: 'https://new.example' }
		});
		expect(linked).toHaveLength(2);
	});

	it('is not done for someone with no organization', async () => {
		await expect(rewriteLive(claims, NOBODY, { fallback: NEW_COMPANY })).rejects.toThrow(
			'A live record is written for an organization.'
		);
	});
});

describe('a write given something from the Campaigns that is out of date', () => {
	const current = { fallback: COMPANY, campaigns: () => [], isCurrent: async () => true };
	const stale = { fallback: NEW_COMPANY, campaigns: () => [], isCurrent: async () => false };

	it('writes nothing and says so, for one record and for every record, and writes when it is current', async () => {
		const made = await writeLive(claims, fifth, 'team:kit', { photo: PHOTO, ...current });
		expect(made?.record.fallback).toEqual(COMPANY);

		expect(await writeLive(claims, fifth, 'team:kit', { photo: PHOTO, ...stale })).toBeUndefined();
		expect(await writeLive(claims, fifth, 'team:new', { photo: PHOTO, ...stale })).toBeUndefined();
		expect(await rewriteLive(claims, fifth, stale)).toBeUndefined();

		expect(await readLive(claims, made?.record.id ?? '')).toEqual(made?.record);
		// The record never made is made by the next write that is current, and the rewrite then goes through.
		const later = await writeLive(claims, fifth, 'team:new', { photo: PHOTO, ...current });
		expect(later?.isChanged).toBe(false);
		const changed = await rewriteLive(claims, fifth, { ...stale, isCurrent: async () => true });
		expect(changed?.map((each) => each.id).sort()).toEqual(
			[made, later].map((each) => each?.record.id ?? '').sort()
		);
	});
});

describe('the campaigns that cover a live record (#607)', () => {
	// The middle of a campaign's days, on the team's clock.
	const NOW = new Date('2026-12-11T18:00:00Z');
	const EXPO = {
		id: 'expo',
		kind: 'once' as const,
		start: '2026-12-10',
		end: '2026-12-12',
		file: 'dddddddddddddddddddddddd.png',
		link: 'https://expo.example'
	};
	const LATER = { ...EXPO, id: 'later', start: '2027-03-01', end: '2027-03-05' };
	const pictures = { photo: PHOTO, banner: BANNER, fallback: COMPANY };

	it('are kept as a write gives them, told whose record it is and what it listed before', async () => {
		const asked: unknown[] = [];
		const made = await writeLive(
			claims,
			fourth,
			'team:new',
			{ ...pictures, campaigns: () => [EXPO] },
			NOW
		);
		expect(made.record.campaigns).toEqual([EXPO]);
		expect(made.isChanged).toBe(false);

		const again = await writeLive(
			claims,
			fourth,
			'team:new',
			{
				campaigns: (owner, kept) => {
					asked.push(owner, kept);
					return [EXPO];
				}
			},
			NOW
		);
		expect(asked.slice(-2)).toEqual(['team:new', [EXPO]]);
		expect(again).toEqual({ record: made.record, isChanged: false });
	});

	it('change a record when its banner shows something else now, or switches at another time', async () => {
		await writeLive(claims, fourth, 'team:kim', pictures, NOW);

		const running = await writeLive(claims, fourth, 'team:kim', { campaigns: () => [EXPO] }, NOW);
		expect(running.isChanged).toBe(true);

		// Nothing else shows now, but the copy Cloudflare keeps must end when the new campaign starts.
		const coming = await writeLive(
			claims,
			fourth,
			'team:kim',
			{ campaigns: () => [EXPO, LATER] },
			new Date('2026-12-20T18:00:00Z')
		);
		expect(coming.isChanged).toBe(true);
		expect(coming.record.campaigns).toEqual([EXPO, LATER]);

		const same = await writeLive(
			claims,
			fourth,
			'team:kim',
			{ campaigns: () => [EXPO, LATER] },
			NOW
		);
		expect(same.isChanged).toBe(false);
	});

	it('are rewritten for every record at once, each by whose it is, answering only the ones that changed', async () => {
		const ann = await writeLive(claims, fourth, 'team:ann', pictures, NOW);
		const bob = await writeLive(claims, fourth, 'team:bob', pictures, NOW);
		const outside = await writeLive(claims, ours, 'team:ann', pictures, NOW);

		const changed = await rewriteLive(
			claims,
			fourth,
			{ campaigns: (owner) => (owner === 'team:ann' ? [EXPO] : []) },
			NOW
		);

		const ids = changed.map((each) => each.id);
		expect(ids).toContain(ann.record.id);
		expect(ids).not.toContain(bob.record.id);
		expect((await readLive(claims, ann.record.id))?.campaigns).toEqual([EXPO]);
		expect((await readLive(claims, bob.record.id))?.campaigns).toEqual([]);
		expect((await readLive(claims, outside.record.id))?.campaigns).toEqual([]);

		// Taken off everyone: only the record that listed it changes.
		const off = await rewriteLive(claims, fourth, { campaigns: () => [] }, NOW);
		expect(off.map((each) => each.id)).toEqual([ann.record.id]);
		expect(await rewriteLive(claims, fourth, { campaigns: () => [] }, NOW)).toEqual([]);
	});
});
