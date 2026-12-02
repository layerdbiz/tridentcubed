// Live records (#603, #605): what each email signature's Live pictures show, kept in the database because it changes
// (the file store's CDN may answer an overwritten file stale, so nothing that changes is kept there under one name).
// A record is made the first time its signature is opened, and its id, the `<signature>` in the go addresses a pasted
// signature keeps, never changes. The organization writes it, as whoever opens or saves the signature; anyone reads
// one by its id, as nobody, because a reader's mail app is signed out (the table's own select policy,
// db/signature-live.schema.ts). No picture is made here, so the public routes load this without sharp.
//
// A record also keeps the company banner (`fallback`, #606), which it shows when it has no banner of its own, and
// the Campaigns that cover it, in the order they win (`campaigns`, #607): every write is given them, and a change to
// either is given to every record of the organization at once (`rewriteLive`). Both say which records now show
// something else, or switch at another time, since only those have a copy on Cloudflare to reset.
//
// What a record takes from the Campaigns is read before its pictures are made, which takes a while, and a campaign
// may be saved meanwhile. So every write first takes its organization's lock, which lets one write of its live
// records through at a time, and then asks whether what it was given is still what is kept (`isCurrent`). When it is
// not, nothing is written and the write says so: whoever asked reads the Campaigns again (`giveCover`, campaign.ts).
// A write therefore never puts back what a campaign save just changed.
import { randomUUID } from 'node:crypto';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { LIVE_ID } from '#lib/signature/signature.constants.js';
import { toLiveBanner, toLiveSwitch } from '#lib/signature/signature.live.js';
import type {
	LiveBannerType,
	LiveCampaignType,
	LiveRecordType
} from '#lib/signature/signature.types.js';
import type { ClaimsActorType, ClaimsType, TransactionType } from './db/claims';
import { signatureLive } from './db/schema';

/** A live record with its id, the `<signature>` of its go addresses. */
export type LiveRowType = LiveRecordType & { id: string };

/**
 * The Campaigns that cover a signature, in the order they win, asked for each record written: told whose it is
 * (`team:<Team record id>`, `mailbox:<slug>`) and the ones it lists now.
 */
export type LiveCoverType = (owner: string, kept: LiveCampaignType[]) => LiveCampaignType[];

/**
 * Asked inside a write, once its organization's live records are locked: whether what the write was given from the
 * Campaigns is still what is kept. It is handed the write's own transaction to read with.
 */
export type LiveCheckType = (tx: TransactionType) => Promise<boolean>;

/**
 * What live records are given from the Campaigns: the company banner (`fallback`), the Campaigns that cover each
 * one, and the check that both are still what is kept (`isCurrent`; with none, they are taken as they are).
 */
export type LiveGivenType = {
	fallback?: LiveBannerType;
	campaigns?: LiveCoverType;
	isCurrent?: LiveCheckType;
};

/**
 * What a write gives a live record: the made photo's file, its own banner (`null`: it has none of its own), and what
 * the Campaigns give it. A part left out stays as it is, so a picture that could not be made just now never blanks
 * an email already sent.
 */
export type LivePicturesType = LiveGivenType & {
	photo?: string;
	banner?: LiveBannerType | null;
};

/** A live record as a write left it, and whether it now shows something else or switches at another time. */
export type LiveWrittenType = { record: LiveRowType; isChanged: boolean };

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

// Whether two records keep the same things, whatever they show now.
function isKept(before: LiveRecordType, after: LiveRecordType) {
	return (
		before.photo === after.photo &&
		isSame(before.banner, after.banner) &&
		isSame(before.fallback, after.fallback) &&
		JSON.stringify(before.campaigns) === JSON.stringify(after.campaigns)
	);
}

// Whether a record's banner shows something else than it did at `now`, or a link that goes elsewhere, or switches at
// another time: the copy Cloudflare keeps of it is then wrong, or would be kept too long.
function isBannerChanged(before: LiveRecordType, after: LiveRecordType, now: Date) {
	return (
		!isSame(toLiveBanner(before, now), toLiveBanner(after, now)) ||
		toLiveSwitch(before, now)?.getTime() !== toLiveSwitch(after, now)?.getTime()
	);
}

// The organization a live record is written for. Anyone may read any record, so a write names its organization
// itself, never leaving it to Row Level Security.
function toOrganization(actor: ClaimsActorType) {
	if (!actor.organizationId) throw new Error('A live record is written for an organization.');
	return actor.organizationId;
}

// Lets one write of an organization's live records through at a time, until the write's transaction ends: the next
// one waits here, and then reads what this one left. Then says whether what the write was given from the Campaigns
// is still what is kept, which holds until the write is done, since a campaign save's own write waits here too.
async function isLockedCurrent(tx: TransactionType, organizationId: string, given: LiveGivenType) {
	const key = `signature_live:${organizationId}`;
	await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}::text, 0))`);
	return !given.isCurrent || given.isCurrent(tx);
}

/**
 * Writes a signature's live record as `actor`, for `owner` (`team:<Team record id>` or `mailbox:<slug>`): made with a
 * new id the first time, and from then on changed only where `pictures` differ. `isChanged` says a record already
 * there shows something else at `now` than it did, or switches at another time, which is when its live addresses are
 * reset. Nothing is written, and nothing answered, when what it was given from the Campaigns is out of date
 * (`pictures.isCurrent`).
 */
export function writeLive(
	claims: ClaimsType,
	actor: ClaimsActorType,
	owner: string,
	pictures: LivePicturesType & { isCurrent: LiveCheckType },
	now?: Date
): Promise<LiveWrittenType | undefined>;
export function writeLive(
	claims: ClaimsType,
	actor: ClaimsActorType,
	owner: string,
	pictures: LivePicturesType,
	now?: Date
): Promise<LiveWrittenType>;
export async function writeLive(
	claims: ClaimsType,
	actor: ClaimsActorType,
	owner: string,
	pictures: LivePicturesType,
	now = new Date()
): Promise<LiveWrittenType | undefined> {
	const organizationId = toOrganization(actor);
	const isTheirs = and(
		eq(signatureLive.organizationId, organizationId),
		eq(signatureLive.owner, owner)
	);
	return claims.run(actor, async (tx) => {
		if (!(await isLockedCurrent(tx, organizationId, pictures))) return undefined;
		// Two first opens at once make one record: the second insert does nothing and reads the first's.
		const [made] = await tx
			.insert(signatureLive)
			.values({
				id: randomUUID(),
				organizationId,
				owner,
				photo: pictures.photo ?? null,
				banner: pictures.banner ?? null,
				fallback: pictures.fallback ?? null,
				campaigns: pictures.campaigns?.(owner, []) ?? []
			})
			.onConflictDoNothing({ target: [signatureLive.organizationId, signatureLive.owner] })
			.returning(COLUMNS);
		if (made) return { record: made, isChanged: false };

		const [kept] = await tx.select(COLUMNS).from(signatureLive).where(isTheirs);
		const record = {
			...kept,
			photo: pictures.photo ?? kept.photo,
			banner: pictures.banner === undefined ? kept.banner : pictures.banner,
			fallback: pictures.fallback ?? kept.fallback,
			campaigns: pictures.campaigns?.(owner, kept.campaigns) ?? kept.campaigns
		};
		if (isKept(kept, record)) return { record: kept, isChanged: false };
		const { photo, banner, fallback, campaigns } = record;
		await tx
			.update(signatureLive)
			.set({ photo, banner, fallback, campaigns, updatedAt: new Date(), deletedAt: null })
			.where(isTheirs);
		const isChanged = kept.photo !== record.photo || isBannerChanged(kept, record, now);
		return { record, isChanged };
	});
}

/**
 * Gives every live record of `actor`'s organization a new company banner (`fallback`, #606), the Campaigns that now
 * cover it (`campaigns`, #607), or both, at once. Answers the records whose banner shows something else at `now`
 * than it did, or switches at another time, as they are now: the ones whose live banner address is reset. Nothing is
 * written, and nothing answered, when what it was given is out of date (`change.isCurrent`).
 */
export function rewriteLive(
	claims: ClaimsType,
	actor: ClaimsActorType,
	change: LiveGivenType & { isCurrent: LiveCheckType },
	now?: Date
): Promise<LiveRowType[] | undefined>;
export function rewriteLive(
	claims: ClaimsType,
	actor: ClaimsActorType,
	change: LiveGivenType,
	now?: Date
): Promise<LiveRowType[]>;
export async function rewriteLive(
	claims: ClaimsType,
	actor: ClaimsActorType,
	change: LiveGivenType,
	now = new Date()
): Promise<LiveRowType[] | undefined> {
	const organizationId = toOrganization(actor);
	const isTheirs = and(
		eq(signatureLive.organizationId, organizationId),
		isNull(signatureLive.deletedAt)
	);
	return claims.run(actor, async (tx) => {
		if (!(await isLockedCurrent(tx, organizationId, change))) return undefined;
		const kept = await tx
			.select({ ...COLUMNS, owner: signatureLive.owner })
			.from(signatureLive)
			.where(isTheirs);
		const rewritten = kept
			.map(({ owner, ...before }) => ({
				before,
				after: {
					...before,
					fallback: change.fallback ?? before.fallback,
					campaigns: change.campaigns?.(owner, before.campaigns) ?? before.campaigns
				}
			}))
			.filter(({ before, after }) => !isKept(before, after));
		for (const { after } of rewritten) {
			const { id, fallback, campaigns } = after;
			await tx
				.update(signatureLive)
				.set({ fallback, campaigns, updatedAt: new Date() })
				.where(and(isTheirs, eq(signatureLive.id, id)));
		}
		return rewritten
			.filter(({ before, after }) => isBannerChanged(before, after, now))
			.map(({ after }) => after);
	});
}
