// The Banner library (#625; Justin, 2026-12-03): the banners an Admin uploads and names in the app, kept in the
// `signature_banner` table (db/signature-banner.schema.ts), each under the file name the app builds
// (signature.banner.ts). Everyone in the organization picks from it; only an Admin adds to it (the one permission
// check, `checkCampaign`, as for the Campaigns). Anyone reads one banner by its folder and file name, as nobody, since a
// reader's mail app asks for its picture signed out (`readBanner`, which the go address answers with).
//
// The Google Drive banners Justin approved are copied in once (`fillBanners`), whenever an Admin's Banners are read,
// so production gets them with no step by hand: each from the bytes Drive gives, kept as an upload, so the library
// never reads Drive again. One Drive cannot give just now is skipped and copied on a later read; nothing here ever
// throws. Google Drive and the Sheet are still read as before for everything else.
//
// A picture is made here only when a banner is added or copied, so the picture code (sharp) is loaded then and not
// with the public route that reads one banner.
import { randomUUID } from 'node:crypto';
import { and, asc, eq, isNotNull, isNull } from 'drizzle-orm';
import {
	BANNER_COPIES,
	toBannerDate,
	toBannerFile,
	toBannerProblem
} from '#lib/app/signature/signature.banner.js';
import { BANNER_HOME } from '#lib/app/signature/signature.constants.js';
import type {
	BannerDraftType,
	BannerFolderType,
	LibraryBannerType
} from '#lib/app/signature/signature.types.js';
import {
	type SheetBannerType,
	type SheetsType,
	toFetchAddress,
	toSignatureLink
} from '#lib/app/signature/signature.utils.js';
import type { ActorType, ClaimsActorType, ClaimsType } from './db/claims';
import { signatureBanner } from './db/schema';
import { checkCampaign } from './permission';
import type { SignatureRequestType } from './picture';
import type { FileStoreType } from './store';

type BannerServerType = { claims: ClaimsType; store: FileStoreType };

/** A picture sent for a banner: its type, as the request says, and its bytes. */
export type BannerUploadType = { type: string; bytes: Uint8Array };

/** A banner added to the library, or why not. */
export type BannerAddedType =
	| { isAllowed: true; banner: LibraryBannerType }
	| { isAllowed: false; reason: string };

// Nobody: no User and no organization, which only the table's read-by-anyone policy lets through.
const NOBODY: ClaimsActorType = { userId: '', organizationId: null };

const COLUMNS = {
	id: signatureBanner.id,
	folder: signatureBanner.folder,
	name: signatureBanner.name,
	date: signatureBanner.eventDate,
	version: signatureBanner.version,
	file: signatureBanner.file,
	link: signatureBanner.link,
	source: signatureBanner.source
};

const FETCH_TIMEOUT_MS = 8000;

// The rows of a folder and file name, in any organization: one at most, since the go address names no organization.
async function readTaken(claims: ClaimsType, folder: string, file: string) {
	return claims.run(NOBODY, (tx) =>
		tx
			.select({
				folder: signatureBanner.folder,
				file: signatureBanner.file,
				made: signatureBanner.made
			})
			.from(signatureBanner)
			.where(
				and(
					eq(signatureBanner.folder, folder),
					eq(signatureBanner.file, file),
					isNull(signatureBanner.deletedAt)
				)
			)
	);
}

/** The library of `actor`'s organization, by folder and file name. */
export async function readBanners(
	claims: ClaimsType,
	actor: ActorType
): Promise<LibraryBannerType[]> {
	const rows = await claims.run(actor, (tx) =>
		tx
			.select(COLUMNS)
			.from(signatureBanner)
			.where(isNull(signatureBanner.deletedAt))
			.orderBy(asc(signatureBanner.folder), asc(signatureBanner.file))
	);
	return rows.map((row) => ({ ...row, folder: row.folder as BannerFolderType }));
}

/**
 * One library banner by its folder and file name, read with no one signed in: the made PNG it answers with. Nothing
 * for a folder and file no banner has.
 */
export async function readBanner(claims: ClaimsType, folder: string, file: string) {
	const [row] = await readTaken(claims, folder, file);
	return row && { made: row.made };
}

// Keeps a banner's picture and its row: the picture as it came, its made PNG at once (one that cannot be read is
// refused), then the row under the file name built for it. Refused when that name was taken meanwhile.
async function keepBanner(
	server: BannerServerType,
	actor: ActorType,
	draft: BannerDraftType & { copiedFrom?: string },
	upload: BannerUploadType
): Promise<BannerAddedType> {
	const organizationId = actor.organizationId;
	if (!organizationId) return { isAllowed: false, reason: 'Sign in first.' };
	const { keepUpload, toPictureName } = await import('./picture');
	const kept = await keepUpload(server.store, { ...upload, kind: 'banner' });
	if (!kept.isAllowed) return kept;
	const file = toBannerFile(draft);
	const link = toSignatureLink(draft.link) || BANNER_HOME;
	const [banner] = await server.claims.run(actor, (tx) =>
		tx
			.insert(signatureBanner)
			.values({
				id: randomUUID(),
				organizationId,
				folder: draft.folder,
				name: draft.name.trim(),
				eventDate: toBannerDate(draft),
				version: draft.version,
				file,
				link,
				source: kept.source,
				copiedFrom: draft.copiedFrom ?? null,
				made: toPictureName({ source: kept.source, kind: 'banner' })
			})
			.onConflictDoNothing()
			.returning(COLUMNS)
	);
	if (!banner)
		return { isAllowed: false, reason: toBannerProblem(draft, [{ folder: draft.folder, file }]) };
	return { isAllowed: true, banner: { ...banner, folder: draft.folder } };
}

/**
 * Adds a banner to the library, an Admin's: its folder, name, event date, version and link checked, its file name
 * built, a name taken in its folder refused, its picture kept and made at once.
 */
export async function addBanner(
	server: BannerServerType,
	actor: ActorType,
	draft: BannerDraftType,
	upload: BannerUploadType
): Promise<BannerAddedType> {
	const verdict = checkCampaign(actor);
	if (!verdict.isAllowed) return verdict;
	const taken = await readTaken(server.claims, draft.folder, toBannerFile(draft));
	const reason = toBannerProblem(draft, taken);
	if (reason) return { isAllowed: false, reason };
	return keepBanner(server, actor, draft, upload);
}

// A picture's type from its first bytes, whatever Drive's answer says: PNG, JPEG or WebP.
function toPictureType(bytes: Uint8Array) {
	if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
		return 'image/png';
	}
	if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'image/jpeg';
	const words = new TextDecoder().decode(bytes.slice(0, 12));
	return words.startsWith('RIFF') && words.endsWith('WEBP') ? 'image/webp' : '';
}

// Copies one approved Drive banner: its bytes from Drive, kept as an upload, under its approved name and with the
// link its Sheet row gives. Nothing when Drive cannot give it or the name is taken.
async function copyBanner(
	server: BannerServerType,
	actor: ActorType,
	copy: (typeof BANNER_COPIES)[number],
	row: SheetBannerType,
	request: SignatureRequestType
) {
	const draft = { ...copy, link: row.href, copiedFrom: copy.drive };
	if ((await readTaken(server.claims, copy.folder, toBannerFile(draft))).length) return;
	const response = await request.fetch(toFetchAddress(row.src), {
		signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
	});
	if (!response.ok) return;
	const bytes = new Uint8Array(await response.arrayBuffer());
	await keepBanner(server, actor, draft, { type: toPictureType(bytes), bytes });
}

/**
 * Copies into the library each approved Google Drive banner (`BANNER_COPIES`) not copied yet, when an Admin's
 * Banners are read: found by the file name the Sheet's banner tab gives it, its bytes read from Drive once. One Drive
 * cannot give is left for a later read. Never throws. Answers the library as it is then.
 */
export async function fillBanners(
	server: BannerServerType,
	actor: ActorType,
	sheets: SheetsType,
	request: SignatureRequestType
): Promise<LibraryBannerType[]> {
	if (checkCampaign(actor).isAllowed) {
		try {
			const copied = await server.claims.run(actor, (tx) =>
				tx
					.select({ from: signatureBanner.copiedFrom })
					.from(signatureBanner)
					.where(isNotNull(signatureBanner.copiedFrom))
			);
			const done = new Set(copied.map((each) => each.from));
			await Promise.allSettled(
				BANNER_COPIES.filter((copy) => !done.has(copy.drive)).flatMap((copy) => {
					const row = sheets.banners.find((each) => each.banner === copy.drive);
					return row ? [copyBanner(server, actor, copy, row, request)] : [];
				})
			);
		} catch {
			// The copies are tried again on the next read.
		}
	}
	return readBanners(server.claims, actor);
}
