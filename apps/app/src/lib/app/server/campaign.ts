// Campaigns and the company banner (#603, #606, #607): the banners an Admin sets for email signatures, kept in the
// `signature_campaign` table (db/signature-campaign.schema.ts). The company banner is its `default` row: the banner
// and link every signature shows when it has no banner of its own; with no row it is the Trident Cubed map. A
// Campaign is a `once` or `yearly` row: a banner scheduled over the signatures it is for, from its first day to its
// last. Only an Admin changes either (the one permission check, `checkCampaign`).
//
// Every live record keeps a copy of both (`company` and `campaigns`, live.ts), which is what a reader's mail app is
// answered from. So a signature opened or saved is given them (`readCover`), and an Admin's change makes the new
// banner's picture first, then keeps the row, rewrites every live record of the organization and resets on
// Cloudflare, in one go, the Live banner of each signature that now shows something else or switches at another
// time: emails already sent show the new banner with nobody pasting again. A banner that cannot be made changes
// nothing. Nothing runs on a timer: which Campaign shows is read from the live record each time its banner is
// asked for, and no answer is kept past the next switch (signature.live.ts). Loaded only by /api/signature, since it
// makes pictures (picture.ts).
//
// The Campaigns are read, and their pictures made, before live records are written with them, and another save may
// land in between: a signature opened while an Admin saves, or two Admins saving at once. Every such write goes
// through `giveCover`, which reads the Campaigns again when they changed meanwhile, so no write puts back what a
// save just changed (the lock and the check are live.ts's).
//
// A campaign or the company banner may be set to a banner of the Banner library (#625, banner.ts), offered before the
// Drive banners and made from its kept upload; so the library is read with the Campaigns.
import { randomUUID } from 'node:crypto';
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import {
	toCampaignBanners,
	toCampaignChoice,
	toCampaignLive,
	toCampaignParts,
	toCampaignProblem,
	toCampaignRanks
} from '#lib/app/signature/signature.campaign.js';
import { CAMPAIGN_COMPANY, UPLOAD, UPLOAD_FILE } from '#lib/app/signature/signature.constants.js';
import {
	toLiveEveryAddress,
	toLiveOwner,
	toLiveOwnerParts
} from '#lib/app/signature/signature.live.js';
import type {
	CampaignPartsType,
	CampaignSaveType,
	CampaignScheduleType,
	CampaignSignatureType,
	CampaignType,
	CampaignUploadAnswerType,
	CompanyBannerSaveType,
	LibraryBannerType,
	LiveBannerType,
	SignatureBannerType
} from '#lib/app/signature/signature.types.js';
import {
	type KeptBannerType,
	type SheetsType,
	toCompanyBanner,
	toLookBanner,
	toSignatureLink
} from '#lib/app/signature/signature.utils.js';
import { readBanners } from './banner';
import type { ActorType, ClaimsType, TransactionType } from './db/claims';
import { signatureCampaign, team } from './db/schema';
import { type LiveCheckType, type LiveCoverType, rewriteLive } from './live';
import { checkCampaign, type VerdictType } from './permission';
import { keepUpload, type SignatureRequestType, toGoOrigin, toMadePicture } from './picture';
import { resetGo } from './purge';
import { isSheetsRead, readSheets } from './sheets';
import type { FileStoreType } from './store';

type CampaignServerType = { claims: ClaimsType; store: FileStoreType };

// The company banner's row: the one of its kind not deleted, which the table's index keeps to one an organization
// (db/signature-campaign.schema.ts, whose index names the same rows by the same stored value).
const IS_COMPANY = sql.raw(`kind = '${CAMPAIGN_COMPANY}' and deleted_at is null`);
const SCHEDULED = ['once', 'yearly'];

/**
 * What an Admin set: the company banner, none when nobody has, and the Campaigns in the order they were added.
 * `isCurrent` says whether the table still keeps exactly the rows this was read from.
 */
type KeptType = { company?: KeptBannerType; scheduled: CampaignType[]; isCurrent: LiveCheckType };

// Every row of the acting organization not deleted, as it is kept: a change to any of them changes this.
async function readRows(tx: TransactionType) {
	return tx
		.select()
		.from(signatureCampaign)
		.where(isNull(signatureCampaign.deletedAt))
		.orderBy(asc(signatureCampaign.createdAt), asc(signatureCampaign.id));
}

// Every row of the organization not deleted, read at once.
async function readKept(claims: ClaimsType, actor: ActorType): Promise<KeptType> {
	const rows = await claims.run(actor, readRows);
	const company = rows.find((each) => each.kind === CAMPAIGN_COMPANY);
	const read = JSON.stringify(rows);
	return {
		isCurrent: async (tx) => JSON.stringify(await readRows(tx)) === read,
		company: company && { banner: company.banner, link: company.link },
		scheduled: rows.flatMap((row): CampaignType[] =>
			row.kind === 'once' || row.kind === 'yearly'
				? [
						{
							id: row.id,
							kind: row.kind,
							name: row.name,
							banner: row.banner,
							link: row.link,
							start: row.startsOn ?? '',
							end: row.endsOn ?? '',
							isEveryone: row.isEveryone,
							picked: row.picked,
							leftOut: row.leftOut,
							rank: row.rank
						}
					]
				: []
		)
	};
}

/** The company banner of `actor`'s organization: the one an Admin set, else the Trident Cubed map. */
export async function readCompanyBanner(
	claims: ClaimsType,
	actor: ActorType,
	sheets: SheetsType
): Promise<SignatureBannerType> {
	return toCompanyBanner(sheets, (await readKept(claims, actor)).company);
}

// A banner made into the file store, as a live record keeps it; none when its picture cannot be read or made.
async function makeBanner(
	store: FileStoreType,
	banner: SignatureBannerType,
	sheets: SheetsType,
	request: SignatureRequestType,
	library: LibraryBannerType[]
): Promise<LiveBannerType | undefined> {
	const made = await toMadePicture(store, toLookBanner(banner, sheets, library).picture, request);
	return made && { file: made.file, link: banner.link };
}

/**
 * What the Campaigns give every signature of the organization: the company banner, that banner made, as a live
 * record keeps it (`companyLive`; none when its picture cannot be made just now, which leaves a record's as it is), the
 * scheduled Campaigns, and the ones that cover a signature, in the order they win, each with its banner made
 * (`covering`, what a live record is given). `isCurrent` says, inside a write of live records, whether the Campaigns
 * are still as this was read from them. `library` is the Banner library they were made with (#625).
 */
export type CoverType = {
	company: SignatureBannerType;
	library: LibraryBannerType[];
	companyLive?: LiveBannerType;
	scheduled: CampaignType[];
	covering: LiveCoverType;
	isCurrent: LiveCheckType;
};

// What is kept, with every banner's picture made if need be.
async function makeCover(
	store: FileStoreType,
	kept: KeptType,
	sheets: SheetsType,
	request: SignatureRequestType,
	library: LibraryBannerType[]
): Promise<CoverType> {
	const company = toCompanyBanner(sheets, kept.company);
	const [companyLive, ...banners] = await Promise.all([
		makeBanner(store, company, sheets, request, library),
		...kept.scheduled.map(({ id, banner, link }) =>
			makeBanner(store, { id, source: banner, link }, sheets, request, library)
		)
	]);
	const made = kept.scheduled.map((each, index) => ({ ...each, file: banners[index]?.file }));
	return {
		company,
		library,
		companyLive,
		scheduled: kept.scheduled,
		covering: (owner, before) => toCampaignLive(made, owner, before),
		isCurrent: kept.isCurrent
	};
}

/** What a signature being opened or saved is given by the Campaigns, each banner's picture made if need be. */
export async function readCover(
	server: CampaignServerType,
	actor: ActorType,
	sheets: SheetsType,
	request: SignatureRequestType
): Promise<CoverType> {
	const [kept, library] = await Promise.all([
		readKept(server.claims, actor),
		readBanners(server.claims, actor)
	]);
	return makeCover(server.store, kept, sheets, request, library);
}

// How many times the Campaigns are read for one write of live records, before it gives up.
const COVER_READS = 5;

/**
 * Writes live records with what the Campaigns give them, so that a campaign saved meanwhile is never put back.
 * `write` is handed the cover and writes with it under the organization's lock (live.ts), passing on its check
 * (`cover.isCurrent`); it answers nothing when a campaign was saved since the cover was read. The Campaigns are then
 * read again, their pictures made, and the write tried again. Answers what was written and the cover it was written
 * with, the first one handed in (`cover`) unless it was out of date.
 */
export async function giveCover<Written>(
	server: CampaignServerType,
	actor: ActorType,
	sheets: SheetsType,
	request: SignatureRequestType,
	cover: CoverType,
	write: (cover: CoverType) => Promise<Written | undefined>
): Promise<{ cover: CoverType; written: Written }> {
	let current = cover;
	for (let reads = 1; ; reads += 1) {
		const written = await write(current);
		if (written !== undefined) return { cover: current, written };
		if (reads === COVER_READS) throw new Error('The campaigns kept changing. Try again.');
		current = await readCover(server, actor, sheets, request);
	}
}

// Every signature a Campaign can cover: each Team record's, in the Team page's order, then each shared mailbox's.
async function readSignatures(
	claims: ClaimsType,
	actor: ActorType,
	sheets: SheetsType
): Promise<CampaignSignatureType[]> {
	const people = await claims.run(actor, (tx) =>
		tx
			.select({ id: team.id, name: team.name })
			.from(team)
			.where(isNull(team.deletedAt))
			.orderBy(asc(team.rank), asc(team.name))
	);
	return [
		...people.map(({ id, name }) => ({ owner: toLiveOwner('team', id), name, isMailbox: false })),
		...sheets.mailboxes.map(({ slug, name }) => ({
			owner: toLiveOwner('mailbox', slug),
			name,
			isMailbox: true
		}))
	];
}

/**
 * The Campaigns as an Admin sees and changes them, sent with any signature they open: the scheduled ones, every
 * signature one can cover, the company banner and the banners to pick. Nothing for anyone else.
 */
export async function readCampaignParts(
	claims: ClaimsType,
	actor: ActorType,
	sheets: SheetsType,
	cover: CoverType
): Promise<{ campaigns?: CampaignPartsType }> {
	if (!checkCampaign(actor).isAllowed) return {};
	const signatures = await readSignatures(claims, actor, sheets);
	const { company, scheduled, library } = cover;
	return { campaigns: toCampaignParts(sheets, company, scheduled, signatures, library) };
}

function isUpload(source: string) {
	return source.startsWith(UPLOAD) && UPLOAD_FILE.test(source.slice(UPLOAD.length));
}

// Whether a banner is one a campaign or the company banner can be set to: an upload, a library banner, a banner in the
// Email Banners folder, or one already in use.
function isOffered(
	source: string,
	sheets: SheetsType,
	kept: KeptType,
	library: LibraryBannerType[]
) {
	const inUse = [
		...(kept.company ? [kept.company.banner] : []),
		...kept.scheduled.map((each) => each.banner)
	];
	return (
		isUpload(source) ||
		toCampaignBanners(sheets, inUse, library).some((each) => each.source === source)
	);
}

const REFUSED = {
	link: { isAllowed: false, reason: 'That banner link is not an address.' },
	banner: { isAllowed: false, reason: 'That banner is not one to pick.' },
	unread: { isAllowed: false, reason: 'That banner could not be read. Try another one.' },
	gone: { isAllowed: false, reason: 'That campaign is not there any more.' },
	mailboxes: {
		isAllowed: false,
		reason: 'The shared mailboxes could not be read just now. Try again in a minute.'
	}
} as const;

function isMailbox(owner: string) {
	return toLiveOwnerParts(owner)?.kind === 'mailbox';
}

/**
 * Every signature a save may name, to check its picks against: the ones there are, and, while the Sheets cannot be
 * read and so list no shared mailbox, each mailbox the Campaign already picked or left out (`before`, as it is
 * kept). A mailbox it had is then kept and never dropped by a failed read; one it did not have cannot be checked.
 */
function toListed(
	signatures: CampaignSignatureType[],
	sheets: SheetsType,
	before?: CampaignType
): CampaignSignatureType[] {
	if (isSheetsRead(sheets) || !before) return signatures;
	const had = [...new Set([...before.picked, ...before.leftOut])].filter(isMailbox);
	return [...signatures, ...had.map((owner) => ({ owner, name: owner, isMailbox: true }))];
}

// The owners among `owners` that are listed, in the list's order: someone not there is never kept.
function toKnown(owners: string[], listed: CampaignSignatureType[]) {
	return listed.map((each) => each.owner).filter((owner) => owners.includes(owner));
}

// Gives every live record what is kept now, and resets on Cloudflare, in one call, the Live banner of each
// signature that shows something else or switches at another time.
async function spread(
	server: CampaignServerType,
	actor: ActorType,
	sheets: SheetsType,
	request: SignatureRequestType
) {
	const first = await readCover(server, actor, sheets, request);
	const { written: changed } = await giveCover(server, actor, sheets, request, first, (cover) =>
		rewriteLive(server.claims, actor, {
			company: cover.companyLive,
			campaigns: cover.covering,
			isCurrent: cover.isCurrent
		})
	);
	const origin = toGoOrigin(request);
	// Under every name each has had (#624): an earlier name still answers, and Cloudflare may keep its copy.
	const banners = changed.flatMap((each) =>
		toLiveEveryAddress(origin, each).map((address) => address.banner)
	);
	await resetGo(request.go, banners, request.fetch);
}

// Keeps the company banner: one of the banners offered and a link that is an address, its picture made first.
async function saveCompany(
	server: CampaignServerType,
	actor: ActorType,
	organizationId: string,
	save: CompanyBannerSaveType,
	request: SignatureRequestType
): Promise<VerdictType> {
	const link = toSignatureLink(save.link);
	if (link === undefined) return REFUSED.link;
	const [sheets, kept, library] = await Promise.all([
		readSheets(request.fetch),
		readKept(server.claims, actor),
		readBanners(server.claims, actor)
	]);
	if (!isOffered(save.banner, sheets, kept, library)) return REFUSED.banner;
	const company = toCompanyBanner(sheets, { banner: save.banner, link });
	if (!(await makeBanner(server.store, company, sheets, request, library))) return REFUSED.unread;
	await server.claims.run(actor, (tx) =>
		tx
			.insert(signatureCampaign)
			.values({
				id: randomUUID(),
				organizationId,
				kind: CAMPAIGN_COMPANY,
				banner: save.banner,
				link
			})
			.onConflictDoUpdate({
				target: signatureCampaign.organizationId,
				targetWhere: IS_COMPANY,
				set: { banner: save.banner, link, updatedAt: new Date() }
			})
	);
	await spread(server, actor, sheets, request);
	return { isAllowed: true };
}

// Keeps a Campaign, new or changed: its name, one of the banners offered with its picture made first, a link that
// is an address, real days, and the signatures it is for, out of the ones there are. Where it clashes with others
// of its kind it wins, but over those the Admin picked: the ranks of its kind are set so the pick holds. While the
// Sheets cannot be read it keeps the shared mailboxes it had, and is refused when it names another, which cannot be
// checked: a mailbox is never dropped without a word.
async function saveScheduled(
	server: CampaignServerType,
	actor: ActorType,
	organizationId: string,
	save: CampaignScheduleType,
	request: SignatureRequestType
): Promise<VerdictType> {
	const link = toSignatureLink(save.link);
	if (link === undefined) return REFUSED.link;
	const [sheets, kept, library] = await Promise.all([
		readSheets(request.fetch),
		readKept(server.claims, actor),
		readBanners(server.claims, actor)
	]);
	const before = kept.scheduled.find((each) => each.id === save.id);
	if (save.id && !before) return REFUSED.gone;
	const signatures = toListed(await readSignatures(server.claims, actor, sheets), sheets, before);
	const named = [...save.picked, ...save.leftOut].filter(isMailbox);
	if (!isSheetsRead(sheets) && toKnown(named, signatures).length < new Set(named).size) {
		return REFUSED.mailboxes;
	}
	const id = save.id ?? randomUUID();
	const campaign = {
		...save,
		id,
		name: save.name.trim(),
		link,
		picked: toKnown(save.picked, signatures),
		leftOut: toKnown(save.leftOut, signatures)
	};
	const reason = toCampaignProblem(campaign);
	if (reason) return { isAllowed: false, reason };
	if (!isOffered(campaign.banner, sheets, kept, library)) return REFUSED.banner;
	const banner = { id, source: campaign.banner, link };
	if (!(await makeBanner(server.store, banner, sheets, request, library))) return REFUSED.unread;

	const ranks = toCampaignRanks(campaign, kept.scheduled, signatures);
	const moved = kept.scheduled.filter(
		(each) => each.id !== id && ranks[each.id] !== undefined && ranks[each.id] !== each.rank
	);
	const values = {
		kind: campaign.kind,
		name: campaign.name,
		banner: campaign.banner,
		link,
		startsOn: campaign.start,
		endsOn: campaign.end,
		isEveryone: campaign.isEveryone,
		picked: campaign.picked,
		leftOut: campaign.leftOut,
		rank: ranks[id]
	};
	await server.claims.run(actor, async (tx) => {
		await tx
			.insert(signatureCampaign)
			.values({ id, organizationId, ...values })
			.onConflictDoUpdate({
				target: signatureCampaign.id,
				set: { ...values, updatedAt: new Date() }
			});
		for (const each of moved) {
			await tx
				.update(signatureCampaign)
				.set({ rank: ranks[each.id], updatedAt: new Date() })
				.where(eq(signatureCampaign.id, each.id));
		}
	});
	await spread(server, actor, sheets, request);
	return { isAllowed: true };
}

// Deletes a Campaign: its row keeps its deleted time, and every signature it covered shows its next banner in line.
async function removeScheduled(
	server: CampaignServerType,
	actor: ActorType,
	id: string,
	request: SignatureRequestType
): Promise<VerdictType> {
	const removed = await server.claims.run(actor, (tx) =>
		tx
			.update(signatureCampaign)
			.set({ deletedAt: new Date(), updatedAt: new Date() })
			.where(
				and(
					eq(signatureCampaign.id, id),
					inArray(signatureCampaign.kind, SCHEDULED),
					isNull(signatureCampaign.deletedAt)
				)
			)
			.returning({ id: signatureCampaign.id })
	);
	if (!removed.length) return REFUSED.gone;
	await spread(server, actor, await readSheets(request.fetch), request);
	return { isAllowed: true };
}

/**
 * Keeps an Admin's change to the Campaigns: the company banner (`CAMPAIGN_COMPANY`), a Campaign added or changed (`once`,
 * `yearly`) or one deleted (`delete`). A banner's picture is made first; then every live record is given what is
 * kept now, and the Live banner of each signature that shows something else, or switches at another time, is reset
 * on Cloudflare, all in one call.
 */
export async function saveCampaign(
	server: CampaignServerType,
	actor: ActorType,
	save: CampaignSaveType,
	request: SignatureRequestType
): Promise<VerdictType> {
	const verdict = checkCampaign(actor);
	const organizationId = actor.organizationId;
	if (!verdict.isAllowed || !organizationId) return verdict;
	if (save.kind === CAMPAIGN_COMPANY)
		return saveCompany(server, actor, organizationId, save, request);
	if (save.kind === 'delete') return removeScheduled(server, actor, save.id, request);
	return saveScheduled(server, actor, organizationId, save, request);
}

/**
 * Keeps a picture an Admin uploaded for a campaign or the company banner, and answers it as a banner to pick. It is
 * kept like any signature upload, but in no one's banner panel: it shows only where a campaign is set to it.
 */
export async function uploadCampaign(
	server: CampaignServerType,
	actor: ActorType,
	upload: { type: string; bytes: Uint8Array }
): Promise<CampaignUploadAnswerType> {
	const verdict = checkCampaign(actor);
	if (!verdict.isAllowed) return verdict;
	const kept = await keepUpload(server.store, { ...upload, kind: 'banner' });
	if (!kept.isAllowed) return kept;
	return { isAllowed: true, banner: toCampaignChoice(kept.source) };
}
