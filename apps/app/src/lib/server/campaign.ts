// The company banner (#603, #606): the banner and link every email signature shows when it has no banner of its own,
// kept as the `default` row of the `signature_campaign` table (db/signature-campaign.schema.ts), which the scheduled
// Campaigns share (#607). With no row it is the Trident Cubed map. Only an Admin changes it (the one permission
// check, `checkSignature`'s campaign rule).
//
// Every live record keeps a copy of it (`fallback`, live.ts), which is what a reader's mail app is answered from. So
// a signature opened or saved is given it (`readCover`), and an Admin's change makes the new banner's picture first,
// then keeps the row, rewrites every live record of the organization and resets on Cloudflare, in one go, the Live
// banner of each signature that follows it: emails already sent show the new banner with nobody pasting again. A
// banner that cannot be made changes nothing. Loaded only by /api/signature, since it makes pictures (picture.ts).
import { randomUUID } from 'node:crypto';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { toCampaignBanners, toCampaignChoice } from '#lib/signature/signature.campaign.js';
import { UPLOAD, UPLOAD_FILE } from '#lib/signature/signature.constants.js';
import { toLiveAddresses } from '#lib/signature/signature.live.js';
import type {
	CampaignSaveType,
	CampaignUploadAnswerType,
	LiveBannerType,
	SignatureBannerType
} from '#lib/signature/signature.types.js';
import {
	type KeptBannerType,
	type SheetsType,
	toCompanyBanner,
	toLookBanner,
	toSignatureLink
} from '#lib/signature/signature.utils.js';
import type { ActorType, ClaimsType } from './db/claims';
import { signatureCampaign } from './db/schema';
import { rewriteLive } from './live';
import { checkSignature, type VerdictType } from './permission';
import { keepUpload, type SignatureRequestType, toGoOrigin, toMadePicture } from './picture';
import { resetGo } from './purge';
import { readSheets } from './sheets';
import type { FileStoreType } from './store';

type CampaignServerType = { claims: ClaimsType; store: FileStoreType };

// The company banner's row: the one of its kind not deleted, which the table's index keeps to one an organization.
const COMPANY = 'default';
const IS_COMPANY = sql`kind = 'default' and deleted_at is null`;

// The company banner as an Admin set it; none when nobody has.
async function readKept(claims: ClaimsType, actor: ActorType): Promise<KeptBannerType | undefined> {
	const [row] = await claims.run(actor, (tx) =>
		tx
			.select({ banner: signatureCampaign.banner, link: signatureCampaign.link })
			.from(signatureCampaign)
			.where(and(eq(signatureCampaign.kind, COMPANY), isNull(signatureCampaign.deletedAt)))
	);
	return row;
}

/** The company banner of `actor`'s organization: the one an Admin set, else the Trident Cubed map. */
export async function readCompanyBanner(
	claims: ClaimsType,
	actor: ActorType,
	sheets: SheetsType
): Promise<SignatureBannerType> {
	return toCompanyBanner(sheets, await readKept(claims, actor));
}

// A banner made into the file store, as a live record keeps it; none when its picture cannot be read or made.
async function makeBanner(
	store: FileStoreType,
	banner: SignatureBannerType,
	sheets: SheetsType,
	request: SignatureRequestType
): Promise<LiveBannerType | undefined> {
	const made = await toMadePicture(store, toLookBanner(banner, sheets).picture, request);
	return made && { file: made.file, link: banner.link };
}

/**
 * What the Campaigns give every signature of the organization: the company banner, and that banner made, as a live
 * record keeps it (`fallback`; none when its picture cannot be made just now, which leaves a record's as it is).
 */
export type CoverType = { company: SignatureBannerType; fallback?: LiveBannerType };

/** What a signature being opened or saved is given by the Campaigns, the company banner's picture made if need be. */
export async function readCover(
	server: CampaignServerType,
	actor: ActorType,
	sheets: SheetsType,
	request: SignatureRequestType
): Promise<CoverType> {
	const company = await readCompanyBanner(server.claims, actor, sheets);
	return { company, fallback: await makeBanner(server.store, company, sheets, request) };
}

function isUpload(source: string) {
	return source.startsWith(UPLOAD) && UPLOAD_FILE.test(source.slice(UPLOAD.length));
}

/**
 * Keeps an Admin's change to the Campaigns: for now the company banner, as one of the banners offered (the Email
 * Banners folder's, the one set now, or a picture uploaded for it) and a link that is an address. Its picture is made
 * first; then every live record is given it, and the Live banner of each signature that now shows something else is
 * reset on Cloudflare, all in one call.
 */
export async function saveCampaign(
	server: CampaignServerType,
	actor: ActorType,
	save: CampaignSaveType,
	request: SignatureRequestType
): Promise<VerdictType> {
	const verdict = checkSignature(actor, { isOwn: false, isCampaign: true });
	const organizationId = actor.organizationId;
	if (!verdict.isAllowed || !organizationId) return verdict;
	const link = toSignatureLink(save.link);
	if (link === undefined)
		return { isAllowed: false, reason: 'That banner link is not an address.' };
	const [sheets, kept] = await Promise.all([
		readSheets(request.fetch),
		readKept(server.claims, actor)
	]);
	const offered = toCampaignBanners(sheets, kept ? [kept.banner] : []);
	if (!isUpload(save.banner) && !offered.some((each) => each.source === save.banner)) {
		return { isAllowed: false, reason: 'That banner is not one to pick.' };
	}

	const company = toCompanyBanner(sheets, { banner: save.banner, link });
	const fallback = await makeBanner(server.store, company, sheets, request);
	if (!fallback) {
		return { isAllowed: false, reason: 'That banner could not be read. Try another one.' };
	}
	await server.claims.run(actor, (tx) =>
		tx
			.insert(signatureCampaign)
			.values({ id: randomUUID(), organizationId, kind: COMPANY, banner: save.banner, link })
			.onConflictDoUpdate({
				target: signatureCampaign.organizationId,
				targetWhere: IS_COMPANY,
				set: { banner: save.banner, link, updatedAt: new Date() }
			})
	);
	const changed = await rewriteLive(server.claims, actor, fallback);
	const origin = toGoOrigin(request);
	await resetGo(
		request.go,
		changed.map((each) => toLiveAddresses(origin, each.id).banner),
		request.fetch
	);
	return { isAllowed: true };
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
	const verdict = checkSignature(actor, { isOwn: false, isCampaign: true });
	if (!verdict.isAllowed) return verdict;
	const kept = await keepUpload(server.store, { ...upload, kind: 'banner' });
	if (!kept.isAllowed) return kept;
	return { isAllowed: true, banner: toCampaignChoice(kept.source) };
}
