// Live records (#603, #605): what each email signature's Live pictures show, kept in the database because it changes
// (the file store's CDN may answer an overwritten file stale, so nothing that changes is kept there under one name).
// A record is made the first time its signature is opened, and its id, the `<signature>` in the go addresses a pasted
// signature keeps, never changes. The organization writes it, as whoever opens or saves the signature; anyone reads
// one by its id, as nobody, because a reader's mail app is signed out (the table's own select policy,
// db/signature-live.schema.ts). No picture is made here, so the public routes load this without sharp.
import { randomUUID } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { LIVE_ID } from '#lib/signature/signature.constants.js';
import type { LiveBannerType, LiveRecordType } from '#lib/signature/signature.types.js';
import type { ClaimsActorType, ClaimsType } from './db/claims';
import { signatureLive } from './db/schema';

/** A live record with its id, the `<signature>` of its go addresses. */
export type LiveRowType = LiveRecordType & { id: string };

/**
 * What a write gives a live record: the made photo's file and its own banner (`null`: it has none of its own). A part
 * left out stays as it is, so a picture that could not be made just now never blanks an email already sent.
 */
export type LivePicturesType = { photo?: string; banner?: LiveBannerType | null };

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

function isSame(left: LiveBannerType | null, right: LiveBannerType | null) {
	return left?.file === right?.file && left?.link === right?.link;
}

/**
 * Writes a signature's live record as `actor`, for `owner` (`team:<Team record id>` or `mailbox:<slug>`): made with a
 * new id the first time, and from then on changed only where `pictures` differ. `isChanged` says a record already
 * there now shows something else, which is when its live addresses are reset.
 */
export async function writeLive(
	claims: ClaimsType,
	actor: ClaimsActorType,
	owner: string,
	pictures: LivePicturesType
): Promise<{ record: LiveRowType; isChanged: boolean }> {
	const organizationId = actor.organizationId;
	if (!organizationId) throw new Error('A live record is written for an organization.');
	// Anyone may read any record, so its organization is named here, not left to Row Level Security.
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
				banner: pictures.banner ?? null
			})
			.onConflictDoNothing({ target: [signatureLive.organizationId, signatureLive.owner] })
			.returning(COLUMNS);
		if (made) return { record: made, isChanged: false };

		const [kept] = await tx.select(COLUMNS).from(signatureLive).where(isTheirs);
		const photo = pictures.photo ?? kept.photo;
		const banner = pictures.banner === undefined ? kept.banner : pictures.banner;
		if (photo === kept.photo && isSame(banner, kept.banner)) {
			return { record: kept, isChanged: false };
		}
		await tx
			.update(signatureLive)
			.set({ photo, banner, updatedAt: new Date(), deletedAt: null })
			.where(isTheirs);
		return { record: { ...kept, photo, banner }, isChanged: true };
	});
}
