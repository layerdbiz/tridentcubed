// Live records (#603, #605): what each email signature's Live pictures show, kept in the database because it changes
// (the file store's CDN may answer an overwritten file stale, so nothing that changes is kept there under one name).
// A record is made the first time its signature is opened, with an id that never changes. The organization writes it,
// as whoever opens or saves the signature; anyone reads one by the name in its go addresses, as nobody, because a
// reader's mail app is signed out (the table's own select policy, db/signature-live.schema.ts). No picture is made
// here, so the public routes load this without sharp.
//
// The name (#624, signature.name.ts) is made by a write that is given the words it comes from (a person's Team record
// name, a group's short name), and kept: a record with none, one made before names, gets it on its next write, and a
// write whose words now give another name adds a new one, every earlier name still finding the record. A name is one
// record's in the whole table, now or before, since the go address names no organization: a write that makes a new
// name takes one more lock, the same for every organization, so two writes never pick one name at once, and the
// table's unique index stands behind it.
//
// A record also keeps the company banner (`company`, #606), which it shows when it has no banner of its own, and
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
import { and, arrayContains, eq, isNull, like, ne, or, sql } from 'drizzle-orm';
import { LIVE_NAME } from '#lib/app/signature/signature.constants.js';
import {
	toLiveBanner,
	toLiveSwitch,
	type LiveOwnerType
} from '#lib/app/signature/signature.live.js';
import { toSignatureName, toSignatureNames } from '#lib/app/signature/signature.name.js';
import type {
	LiveBannerType,
	LiveCampaignType,
	LiveNamesType,
	LiveRecordType
} from '#lib/app/signature/signature.types.js';
import type { ClaimsActorType, ClaimsType, TransactionType } from './db/claims';
import { signatureLive } from './db/schema';

/**
 * A live record with its id, whose signature it is (`team:<Team record id>`, `mailbox:<slug>`) and the names its go
 * addresses are at, now and before.
 */
export type LiveRowType = LiveRecordType & LiveNamesType & { id: string; owner: string };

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
 * What live records are given from the Campaigns: the company banner (`company`), the Campaigns that cover each
 * one, and the check that both are still what is kept (`isCurrent`; with none, they are taken as they are).
 */
export type LiveGivenType = {
	company?: LiveBannerType;
	campaigns?: LiveCoverType;
	isCurrent?: LiveCheckType;
};

/**
 * What a write gives a live record: the made photo's file, its own banner (`null`: it has none of its own), what the
 * Campaigns give it, and the words its name is made from (`nameFrom`, #624). A part left out stays as it is, so a
 * picture that could not be made just now never blanks an email already sent.
 */
export type LivePicturesType = LiveGivenType & {
	photo?: string;
	banner?: LiveBannerType | null;
	nameFrom?: string;
};

/** A live record as a write left it, and whether it now shows something else or switches at another time. */
export type LiveWrittenType = { record: LiveRowType; isChanged: boolean };

// Nobody: no User and no organization, which only the table's read-by-anyone policy lets through.
const NOBODY: ClaimsActorType = { userId: '', organizationId: null };

const COLUMNS = {
	id: signatureLive.id,
	owner: signatureLive.owner,
	photo: signatureLive.photo,
	banner: signatureLive.banner,
	company: signatureLive.company,
	campaigns: signatureLive.campaigns,
	name: signatureLive.name,
	earlierNames: signatureLive.earlierNames
};

// Whether a record is found by a name: the one it has now, or one it had before.
function isNamed(name: string) {
	return or(eq(signatureLive.name, name), arrayContains(signatureLive.earlierNames, [name]));
}

/**
 * A live record by the name in its go addresses, now or before, among a person's (`team`) or a group's (`mailbox`),
 * read with no one signed in; nothing for a name no record has.
 */
export async function readLive(
	claims: ClaimsType,
	kind: LiveOwnerType['kind'],
	name: string
): Promise<LiveRowType | undefined> {
	if (!LIVE_NAME.test(name)) return undefined;
	const [row] = await claims.run(NOBODY, (tx) =>
		tx
			.select(COLUMNS)
			.from(signatureLive)
			.where(
				and(isNamed(name), like(signatureLive.owner, `${kind}:%`), isNull(signatureLive.deletedAt))
			)
	);
	return row;
}

const UNNAMED: LiveNamesType = { name: null, earlierNames: [] };

// The names a record keeps after a write given words (`nameFrom`): as they are while the words still give them, else
// a new one no other record holds, now or before. Every record of every organization is read here, through the
// table's read-by-anyone policy, under the one lock every write that makes a name takes.
async function toNames(
	tx: TransactionType,
	organizationId: string,
	owner: string,
	kept: LiveNamesType,
	nameFrom: string | undefined
): Promise<LiveNamesType> {
	if (nameFrom === undefined) return kept;
	const asIs = toSignatureNames(kept, nameFrom, new Set());
	if (asIs === kept) return kept;
	await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('signature_live:names', 0))`);
	// A name is made from lowercase letters, digits and dashes only, so it says nothing to `like`.
	const starts = `${toSignatureName(nameFrom)}%`;
	const others = await tx
		.select({ name: signatureLive.name, earlierNames: signatureLive.earlierNames })
		.from(signatureLive)
		.where(
			and(
				// Every other record: another organization's, or another signature of this one.
				or(ne(signatureLive.organizationId, organizationId), ne(signatureLive.owner, owner)),
				or(
					like(signatureLive.name, starts),
					sql`exists (select 1 from unnest(${signatureLive.earlierNames}) as earlier where earlier like ${starts})`
				)
			)
		);
	const taken = new Set(others.flatMap((each) => [each.name ?? '', ...each.earlierNames]));
	return toSignatureNames(kept, nameFrom, taken);
}

function isSame(left: LiveBannerType | null | undefined, right: LiveBannerType | null | undefined) {
	return left?.file === right?.file && left?.link === right?.link;
}

// Whether two records keep the same things, whatever they show now.
function isKept(before: LiveRecordType, after: LiveRecordType) {
	return (
		before.photo === after.photo &&
		isSame(before.banner, after.banner) &&
		isSame(before.company, after.company) &&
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
 * new id the first time, and from then on changed only where `pictures` differ, its name made or made anew from
 * `pictures.nameFrom`. `isChanged` says a record already there shows something else at `now` than it did, or
 * switches at another time, which is when its live addresses are reset; a new name alone is not a change, since its
 * addresses are new to Cloudflare and the earlier ones still show the same. Nothing is written, and nothing answered, when what it was given from the Campaigns is out of date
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
		const [found] = await tx.select(COLUMNS).from(signatureLive).where(isTheirs);
		const names = await toNames(tx, organizationId, owner, found ?? UNNAMED, pictures.nameFrom);
		if (!found) {
			// The organization's lock lets one write through at a time, so the first open makes the one record.
			const [made] = await tx
				.insert(signatureLive)
				.values({
					id: randomUUID(),
					organizationId,
					owner,
					photo: pictures.photo ?? null,
					banner: pictures.banner ?? null,
					company: pictures.company ?? null,
					campaigns: pictures.campaigns?.(owner, []) ?? [],
					...names
				})
				.returning(COLUMNS);
			return { record: made, isChanged: false };
		}

		const kept = found;
		const record = {
			...kept,
			...names,
			photo: pictures.photo ?? kept.photo,
			banner: pictures.banner === undefined ? kept.banner : pictures.banner,
			company: pictures.company ?? kept.company,
			campaigns: pictures.campaigns?.(owner, kept.campaigns) ?? kept.campaigns
		};
		if (isKept(kept, record) && names === kept) return { record: kept, isChanged: false };
		const { photo, banner, company, campaigns, name, earlierNames } = record;
		await tx
			.update(signatureLive)
			.set({
				photo,
				banner,
				company,
				campaigns,
				name,
				earlierNames,
				updatedAt: new Date(),
				deletedAt: null
			})
			.where(isTheirs);
		const isChanged = kept.photo !== record.photo || isBannerChanged(kept, record, now);
		return { record, isChanged };
	});
}

/**
 * Gives every live record of `actor`'s organization a new company banner (`company`, #606), the Campaigns that now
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
		const kept = await tx.select(COLUMNS).from(signatureLive).where(isTheirs);
		const rewritten = kept
			.map((before) => ({
				before,
				after: {
					...before,
					company: change.company ?? before.company,
					campaigns: change.campaigns?.(before.owner, before.campaigns) ?? before.campaigns
				}
			}))
			.filter(({ before, after }) => !isKept(before, after));
		for (const { after } of rewritten) {
			const { id, company, campaigns } = after;
			await tx
				.update(signatureLive)
				.set({ company, campaigns, updatedAt: new Date() })
				.where(and(isTheirs, eq(signatureLive.id, id)));
		}
		return rewritten
			.filter(({ before, after }) => isBannerChanged(before, after, now))
			.map(({ after }) => after);
	});
}
