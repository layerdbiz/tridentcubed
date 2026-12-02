// Live records (#603, #605): what each email signature's Live pictures show, kept in the database because it changes
// (the file store's CDN may answer an overwritten file stale, so nothing that changes is kept there under one name).
// A record is made the first time its signature is opened, and its id, the `<signature>` in the go addresses a pasted
// signature keeps, never changes. The organization writes it, as whoever opens or saves the signature; anyone reads
// one by its id, as nobody, because a reader's mail app is signed out (the table's own select policy,
// db/signature-live.schema.ts). No picture is made here, so the public routes load this without sharp.
//
// A record also keeps the company banner (`fallback`, #606), which it shows when it has no banner of its own: every
// write is given it, and a new one is given to every record of the organization at once (`rewriteLive`). Both say
// which records now show something else, since only those have a copy on Cloudflare to reset.
import { randomUUID } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { LIVE_ID } from '#lib/signature/signature.constants.js';
import { toLiveBanner } from '#lib/signature/signature.live.js';
import type { LiveBannerType, LiveRecordType } from '#lib/signature/signature.types.js';
import type { ClaimsActorType, ClaimsType } from './db/claims';
import { signatureLive } from './db/schema';

/** A live record with its id, the `<signature>` of its go addresses. */
export type LiveRowType = LiveRecordType & { id: string };

/**
 * What a write gives a live record: the made photo's file, its own banner (`null`: it has none of its own) and the
 * company banner (`fallback`). A part left out stays as it is, so a picture that could not be made just now never
 * blanks an email already sent.
 */
export type LivePicturesType = {
	photo?: string;
	banner?: LiveBannerType | null;
	fallback?: LiveBannerType;
};

// Nobody: no User and no organization, which only the table's read-by-anyone policy lets through.
const NOBODY: ClaimsActorType = { userId: '', organizationId: null };

const COLUMNS = {
	id: signatureLive.id,
	photo: signatureLive.photo,
	banner: signatureLive.banner,
	fallback: signatureLive.fallback,
	campaigns: signatureLive.campaigns
};

/** A live record by its id, read with no one signed in; nothing for an id no record has. */
export async function readLive(claims: ClaimsType, id: string): Promise<LiveRowType | undefined> {
	if (!LIVE_ID.test(id)) return undefined;
	const [row] = await claims.run(NOBODY, (tx) =>
		tx
			.select(COLUMNS)
			.from(signatureLive)
			.where(and(eq(signatureLive.id, id), isNull(signatureLive.deletedAt)))
	);
	return row;
}

function isSame(left: LiveBannerType | null | undefined, right: LiveBannerType | null | undefined) {
	return left?.file === right?.file && left?.link === right?.link;
}

// Whether a record shows something else than it did: another photo, or another banner or banner link at `now`.
function isShownChanged(before: LiveRecordType, after: LiveRecordType, now: Date) {
	return (
		before.photo !== after.photo || !isSame(toLiveBanner(before, now), toLiveBanner(after, now))
	);
}

// The organization a live record is written for. Anyone may read any record, so a write names its organization
// itself, never leaving it to Row Level Security.
function toOrganization(actor: ClaimsActorType) {
	if (!actor.organizationId) throw new Error('A live record is written for an organization.');
	return actor.organizationId;
}

/**
 * Writes a signature's live record as `actor`, for `owner` (`team:<Team record id>` or `mailbox:<slug>`): made with a
 * new id the first time, and from then on changed only where `pictures` differ. `isChanged` says a record already
 * there shows something else at `now` than it did, which is when its live addresses are reset.
 */
export async function writeLive(
	claims: ClaimsType,
	actor: ClaimsActorType,
	owner: string,
	pictures: LivePicturesType,
	now = new Date()
): Promise<{ record: LiveRowType; isChanged: boolean }> {
	const organizationId = toOrganization(actor);
	const isTheirs = and(
		eq(signatureLive.organizationId, organizationId),
		eq(signatureLive.owner, owner)
	);
	return claims.run(actor, async (tx) => {
		// Two first opens at once make one record: the second insert does nothing and reads the first's.
		const [made] = await tx
			.insert(signatureLive)
			.values({
				id: randomUUID(),
				organizationId,
				owner,
				photo: pictures.photo ?? null,
				banner: pictures.banner ?? null,
				fallback: pictures.fallback ?? null
			})
			.onConflictDoNothing({ target: [signatureLive.organizationId, signatureLive.owner] })
			.returning(COLUMNS);
		if (made) return { record: made, isChanged: false };

		const [kept] = await tx.select(COLUMNS).from(signatureLive).where(isTheirs);
		const record = {
			...kept,
			photo: pictures.photo ?? kept.photo,
			banner: pictures.banner === undefined ? kept.banner : pictures.banner,
			fallback: pictures.fallback ?? kept.fallback
		};
		const isKept =
			record.photo === kept.photo &&
			isSame(record.banner, kept.banner) &&
			isSame(record.fallback, kept.fallback);
		if (isKept) return { record: kept, isChanged: false };
		const { photo, banner, fallback } = record;
		await tx
			.update(signatureLive)
			.set({ photo, banner, fallback, updatedAt: new Date(), deletedAt: null })
			.where(isTheirs);
		return { record, isChanged: isShownChanged(kept, record, now) };
	});
}

/**
 * Gives every live record of `actor`'s organization a new company banner (#606), at once. Answers the records whose
 * banner shows something else at `now` than it did, as they are now: those with no banner of their own, the ones
 * whose live banner address is reset.
 */
export async function rewriteLive(
	claims: ClaimsType,
	actor: ClaimsActorType,
	fallback: LiveBannerType,
	now = new Date()
): Promise<LiveRowType[]> {
	const organizationId = toOrganization(actor);
	const isTheirs = and(
		eq(signatureLive.organizationId, organizationId),
		isNull(signatureLive.deletedAt)
	);
	return claims.run(actor, async (tx) => {
		const kept = await tx.select(COLUMNS).from(signatureLive).where(isTheirs);
		if (kept.every((each) => isSame(each.fallback, fallback))) return [];
		await tx.update(signatureLive).set({ fallback, updatedAt: new Date() }).where(isTheirs);
		return kept
			.map((each) => ({ before: each, after: { ...each, fallback } }))
			.filter(({ before, after }) => isShownChanged(before, after, now))
			.map(({ after }) => after);
	});
}
