// Email signatures (#354): one signature as the screen shows and copies it, and the photo and banner a person picks or
// uploads for it. A person's comes from their Team record, with the signature Sheets (sheets.ts) filling in what the
// app does not hold yet; a shared mailbox's comes from its Sheet row. Who may open and change which is the one
// permission check (`checkSignature`). Loaded only by /api/signature, its own Vercel function, because its pictures
// are made with sharp (picture.ts: each one copied once into the file store as a small PNG, named by a hash of what
// it was made from).
//
// The icons and logos are at clean addresses on the go address (#624), on GO_ORIGIN when it is set, else the app's
// own: the shared static folder's email pictures at `/email/<file>` (lib/app/server/go.ts answers them) and its logo at
// its own address. A photo or banner that cannot be read or made is left out: the company logo shows instead of a
// photo, and no banner.
//
// The photo and the banner are Live pictures (#605): the signature points at addresses with its clean name in them
// (#624: `/team/chris-fox/signature.png`, `/team/chris-fox/banner.png`, `/team/chris-fox/banner`; a group's under
// `/email/groups/<name>/`), which never change, and its live record (lib/app/server/live.ts) says which made files they
// show. The name is made from the Team record's name, or the group's short name, when the record is written. Each
// time a signature is opened or saved its pictures are made first, then its live record is written; a record that
// changed resets its addresses under every name it has had on Cloudflare (lib/app/server/purge.ts), so emails already sent
// show the new picture. The answer also says what each live address shows now, at the made picture's own address
// (`shown`), which the Preview draws, and the Campaign whose banner it shows now (`running`, #608), which anyone who
// may open the signature is told, an Admin or not.
//
// The Banner library (#625, banner.ts) is offered to everyone before the Drive banners, which still list and still
// work; an Admin is sent the library itself, and opening any signature as an Admin copies in the approved Drive banners
// not copied yet (`fillBanners`).
import { randomUUID } from 'node:crypto';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { cleanEdit } from '#lib/app/photo/photo.edit.js';
import { COMPANY_LOGO, MAX_UPLOADS, BANNER_HOME } from '#lib/app/signature/signature.constants.js';
import { toCampaignRunning } from '#lib/app/signature/signature.campaign.js';
import type {
	CampaignRunningType,
	GroupEmailType,
	PanelPictureType,
	SignatureAnswerType,
	SignatureAskType,
	SignatureBannerType,
	SignaturePhotoType,
	SignatureSaveType
} from '#lib/app/signature/signature.types.js';
import {
	type LiveLookType,
	toGoIcons,
	toLiveEveryAddress,
	toLiveLook,
	toLiveOwner
} from '#lib/app/signature/signature.live.js';
import {
	type MadeLookType,
	type MadePictureType,
	type SavedPicksType,
	type SheetsType,
	type SignatureLookType,
	toBannerPanel,
	toEmailKey,
	toGroupChoices,
	toGroupEmails,
	toSignatureLink,
	toMailboxLook,
	toMailboxSignature,
	toPersonBanner,
	toPersonLook,
	toPersonParts,
	toPersonPhoto,
	toPersonSignature,
	toPhotoLink,
	toPhotoPanel
} from '#lib/app/signature/signature.utils.js';
import {
	type CoverType,
	giveCover,
	readCampaignParts,
	readCompanyBanner,
	readCover
} from './campaign';
import { fillBanners, readBanners } from './banner';
import type { ActorType, ClaimsType } from './db/claims';
import { groupEmail, signature as signatures, team } from './db/schema';
import { readFile } from './files';
import { writeLive } from './live';
import { checkCampaign, checkSignature } from './permission';
import { keepUpload, type SignatureRequestType, toGoOrigin, toMadePicture } from './picture';
import { resetGo } from './purge';
import { readSheets } from './sheets';
import type { FileStoreType } from './store';

type SignatureServerType = { claims: ClaimsType; store: FileStoreType };

// The request, able to read the app's own files as `actor`.
function withFiles(
	server: SignatureServerType,
	actor: ActorType,
	request: SignatureRequestType
): SignatureRequestType {
	return {
		...request,
		readFile: async (id) => {
			const found = await readFile(server.claims, actor, id);
			return found ? server.store.read(found.path) : undefined;
		}
	};
}

/** A signature's pictures as they were made: its photo and its one banner, and its icons' and logos' addresses. */
type MadeType = {
	photo?: MadePictureType;
	banner?: MadePictureType;
	icons: MadeLookType['icons'];
};

// Every picture a signature shows: the photo made (the company logo's when it cannot be made), its one banner made,
// and the icons and logos at their clean addresses on the go address (#624), which are files and need no making.
async function makeLook(
	store: FileStoreType,
	look: SignatureLookType,
	request: SignatureRequestType
): Promise<MadeType> {
	const [photo, banner] = await Promise.all([
		toMadePicture(store, look.photo, request).then(
			(picture) => picture ?? toMadePicture(store, { source: COMPANY_LOGO, kind: 'photo' }, request)
		),
		toMadePicture(store, look.banners[0]?.picture, request)
	]);
	return { photo, banner, icons: toGoIcons(toGoOrigin(request)) };
}

/**
 * Writes a signature's live record as its pictures were just made, with its name made from `given.nameFrom` (#624),
 * and resets its two live addresses under every name it has had on Cloudflare when a record already there now shows
 * something else (#605). `owner` is whose signature it is: `team:<Team record id>` or `mailbox:<slug>`. The record is also given the company banner as made (`cover.companyLive`, #606), which it
 * shows with no banner of its own, and the Campaigns that cover it (`cover.covering`, #607), so a signature first
 * opened after a Campaign was added gets it too. Answers the live addresses the signature points at and what each
 * shows now (`look`), and the Campaign its banner shows now, for the note whoever opened it reads (`running`, #608).
 * A campaign saved since `given.cover` was read is never put back: the Campaigns are read again for the write
 * (`giveCover`, campaign.ts), and the cover the record was written with is answered too (`cover`), for the rest of
 * the answer to be made from.
 */
async function keepLive(
	server: SignatureServerType,
	actor: ActorType,
	owner: string,
	look: SignatureLookType,
	made: MadeType,
	given: { sheets: SheetsType; cover: CoverType; nameFrom: string },
	request: SignatureRequestType
): Promise<{
	look: LiveLookType;
	running?: Omit<CampaignRunningType, 'isOwn'>;
	cover: CoverType;
}> {
	const [banner] = look.banners;
	const { cover, written } = await giveCover(
		server,
		actor,
		given.sheets,
		request,
		given.cover,
		(current) =>
			writeLive(server.claims, actor, owner, {
				photo: made.photo?.file,
				// With no banner of its own it follows the company banner; one that could not be made just now is left as
				// it is, so a banner in emails already sent is never blanked by a failed read.
				banner: banner ? made.banner && { file: made.banner.file, link: banner.href } : null,
				company: current.companyLive,
				campaigns: current.covering,
				isCurrent: current.isCurrent,
				nameFrom: given.nameFrom
			})
	);
	const { record, isChanged } = written;
	const origin = toGoOrigin(request);
	if (isChanged) {
		const every = toLiveEveryAddress(origin, record);
		await resetGo(
			request.go,
			every.flatMap((each) => [each.photo, each.banner]),
			request.fetch
		);
	}
	const now = new Date();
	return {
		look: toLiveLook(record, origin, now),
		running: toCampaignRunning(record, cover.scheduled, now),
		cover
	};
}

const RECORD_COLUMNS = {
	id: team.id,
	userId: team.userId,
	name: team.name,
	title: team.title,
	phone: team.phone,
	email: team.email,
	link: team.link,
	photo: team.photo
};

// The Team record asked for, or the User's own; for an Admin with none of their own, the first on the Team page.
async function findRecord(
	claims: ClaimsType,
	actor: ActorType,
	person: string | undefined,
	isAdmin: boolean
) {
	return claims.run(actor, async (tx) => {
		const isKept = isNull(team.deletedAt);
		const order = [asc(team.rank), asc(team.name)];
		const select = () => tx.select(RECORD_COLUMNS).from(team);
		if (person) return (await select().where(and(isKept, eq(team.id, person))))[0];
		const [own] = await select().where(and(isKept, eq(team.userId, actor.userId)));
		if (own || !isAdmin) return own;
		return (
			await select()
				.where(isKept)
				.orderBy(...order)
				.limit(1)
		)[0];
	});
}

type RecordType = NonNullable<Awaited<ReturnType<typeof findRecord>>>;

// What the person saved for their signature; nothing when they never did.
async function readPicks(claims: ClaimsType, actor: ActorType, teamId: string) {
	const [row] = await claims.run(actor, (tx) =>
		tx
			.select({
				photo: signatures.photo,
				photoEdit: signatures.photoEdit,
				photoLink: signatures.photoLink,
				banner: signatures.banner,
				banners: signatures.banners,
				photoList: signatures.photoList,
				bannerList: signatures.bannerList,
				groupEmails: signatures.groupEmails
			})
			.from(signatures)
			.where(and(eq(signatures.teamId, teamId), isNull(signatures.deletedAt)))
	);
	return (row ?? {}) as SavedPicksType;
}

// The group emails an Admin added in the app, for everyone to pick.
async function readGroups(claims: ClaimsType, actor: ActorType): Promise<GroupEmailType[]> {
	return claims.run(actor, (tx) =>
		tx
			.select({ email: groupEmail.email, name: groupEmail.name })
			.from(groupEmail)
			.where(isNull(groupEmail.deletedAt))
			.orderBy(asc(groupEmail.createdAt))
	);
}

// A person's signature, with its photo, banner and group emails to edit.
async function answerPerson(
	server: SignatureServerType,
	actor: ActorType,
	record: RecordType,
	sheets: SheetsType,
	cover: CoverType,
	request: SignatureRequestType
) {
	const [picks, added] = await Promise.all([
		readPicks(server.claims, actor, record.id),
		readGroups(server.claims, actor)
	]);
	const look = toPersonLook(record, sheets, picks, cover.library);
	const made = await makeLook(server.store, look, withFiles(server, actor, request));
	const owner = toLiveOwner('team', record.id);
	const given = { sheets, cover, nameFrom: record.name };
	const kept = await keepLive(server, actor, owner, look, made, given, request);
	const { look: live, running } = kept;
	return {
		cover: kept.cover,
		answer: {
			signature: toPersonSignature(record, sheets, look, { ...live, icons: made.icons }, picks),
			shown: live.shown,
			parts: toPersonParts(record, sheets, picks, added, kept.cover.company, kept.cover.library),
			...(running ? { running: { ...running, isOwn: record.userId === actor.userId } } : {})
		}
	};
}

function toMailboxes(sheets: SheetsType, isAdmin: boolean) {
	return isAdmin ? sheets.mailboxes.map(({ slug, name, email }) => ({ slug, name, email })) : [];
}

/**
 * One email signature, as `actor` may see it, with the shared mailboxes and the Campaigns for an Admin and a person's
 * choices.
 */
export async function readSignature(
	server: SignatureServerType,
	actor: ActorType,
	ask: SignatureAskType,
	request: SignatureRequestType
): Promise<SignatureAnswerType> {
	const isAdmin = checkSignature(actor, { isOwn: false }).isAllowed;
	if (ask.mailbox) {
		const verdict = checkSignature(actor, { isOwn: false, isMailbox: true });
		if (!verdict.isAllowed) return verdict;
	}
	const sheets = await readSheets(request.fetch);
	const mailboxes = toMailboxes(sheets, isAdmin);
	// An Admin's Banners hold the library, with the approved Drive banners copied in first.
	const library = checkCampaign(actor).isAllowed
		? { library: await fillBanners(server, actor, sheets, request) }
		: {};

	if (ask.mailbox) {
		const mailbox = sheets.mailboxes.find((each) => each.slug === ask.mailbox);
		if (!mailbox) return { isAllowed: false, reason: 'That shared mailbox is not in the Sheet.' };
		const look = toMailboxLook(mailbox, sheets);
		const [made, first] = await Promise.all([
			makeLook(server.store, look, request),
			readCover(server, actor, sheets, request)
		]);
		const owner = toLiveOwner('mailbox', mailbox.slug);
		// A group's name is its short name, as the Sheet gives it.
		const given = { sheets, cover: first, nameFrom: mailbox.name };
		const kept = await keepLive(server, actor, owner, look, made, given, request);
		const { look: live, running, cover } = kept;
		return {
			isAllowed: true,
			signature: toMailboxSignature(mailbox, sheets, look, { ...live, icons: made.icons }),
			shown: live.shown,
			mailboxes,
			...library,
			...(await readCampaignParts(server.claims, actor, sheets, cover)),
			// A shared mailbox is nobody's own.
			...(running ? { running: { ...running, isOwn: false } } : {})
		};
	}

	const found = await findAllowed(server, actor, ask.person, isAdmin);
	if (!found.isAllowed) return found;
	const first = await readCover(server, actor, sheets, request);
	const person = await answerPerson(server, actor, found.record, sheets, first, request);
	const campaigns = await readCampaignParts(server.claims, actor, sheets, person.cover);
	return { isAllowed: true, ...person.answer, mailboxes, ...library, ...campaigns };
}

// The Team record asked for, when `actor` may open and change its signature.
async function findAllowed(
	server: SignatureServerType,
	actor: ActorType,
	person: string | undefined,
	isAdmin: boolean
): Promise<{ isAllowed: true; record: RecordType } | { isAllowed: false; reason: string }> {
	const record = await findRecord(server.claims, actor, person, isAdmin);
	if (!record) {
		return {
			isAllowed: false,
			reason: person
				? 'That Team record is not there.'
				: 'You have no Team record yet. An Admin can add you on the Team page.'
		};
	}
	const verdict = checkSignature(actor, { isOwn: record.userId === actor.userId });
	return verdict.isAllowed ? { isAllowed: true, record } : verdict;
}

// Keeps what a person saved, the parts given (`undefined` leaves one as it is).
async function writePicks(
	claims: ClaimsType,
	actor: ActorType,
	teamId: string,
	picks: SavedPicksType
) {
	const organizationId = actor.organizationId;
	if (!organizationId) return;
	const changed = Object.fromEntries(
		Object.entries({
			photo: picks.photo,
			photoEdit: picks.photoEdit,
			photoLink: picks.photoLink,
			banners: picks.banners,
			photoList: picks.photoList,
			bannerList: picks.bannerList,
			groupEmails: picks.groupEmails
		}).filter(([, value]) => value !== undefined)
	);
	await claims.run(actor, (tx) =>
		tx
			.insert(signatures)
			.values({ id: randomUUID(), organizationId, teamId, ...changed })
			.onConflictDoUpdate({
				target: [signatures.organizationId, signatures.teamId],
				set: { ...changed, updatedAt: new Date(), deletedAt: null }
			})
	);
}

// The photo as it is kept: each part the same as the Sheet and the defaults give is kept empty, so it follows them.
function toSavedPhoto(
	photo: SignaturePhotoType | null,
	defaults: { source: string; link: string }
): Pick<SavedPicksType, 'photo' | 'photoEdit' | 'photoLink'> {
	if (!photo) return { photo: null, photoEdit: null, photoLink: null };
	const edit = cleanEdit(photo.edit ?? {}) ?? null;
	const isDefault = photo.source === defaults.source && !edit;
	return {
		photo: isDefault ? null : photo.source,
		photoEdit: isDefault ? null : edit,
		photoLink: photo.link === defaults.link ? null : photo.link
	};
}

function sameBanner(left: SignatureBannerType, right: SignatureBannerType) {
	const plain = ({ source, edit, link }: SignatureBannerType) =>
		JSON.stringify({ source, edit: edit ?? null, link });
	return plain(left) === plain(right);
}

// A panel's new order and edits, when every picture is one already in it (a deleted upload is left out).
function toSavedList(given: PanelPictureType[], panel: PanelPictureType[]) {
	const known = new Set(panel.map((each) => each.source));
	if (given.some((each) => !known.has(each.source))) return undefined;
	return given.map(({ source, edit }) => {
		const clean = cleanEdit(edit ?? {});
		return clean ? { source, edit: clean } : { source };
	});
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Keeps what is saved for a person's signature (the User's own with no `person`), each part given whole: the photo
 * and the one banner, each a picture of its panel with an address for its link; the panels' order and edits, every
 * picture one already there; the group emails, each one offered. `null` follows the Sheet and the defaults again.
 * An Admin's new group email is added for everyone first. Answers the signature as it is now.
 */
export async function saveSignature(
	server: SignatureServerType,
	actor: ActorType,
	save: SignatureSaveType,
	request: SignatureRequestType
): Promise<SignatureAnswerType> {
	const isAdmin = checkSignature(actor, { isOwn: false }).isAllowed;
	const found = await findAllowed(server, actor, save.person, isAdmin);
	if (!found.isAllowed) return found;
	const { record } = found;
	const [sheets, saved, library] = await Promise.all([
		readSheets(request.fetch),
		readPicks(server.claims, actor, record.id),
		readBanners(server.claims, actor)
	]);
	const picks: SavedPicksType = {};

	if (save.photos) {
		const list = toSavedList(save.photos, toPhotoPanel(record, sheets, saved));
		if (!list) return { isAllowed: false, reason: 'That photo is not one to pick.' };
		picks.photoList = list;
	}
	if (save.banners) {
		const list = toSavedList(save.banners, toBannerPanel(record, sheets, saved, library));
		if (!list) return { isAllowed: false, reason: 'That banner is not one to pick.' };
		picks.bannerList = list;
	}

	if (save.photo !== undefined) {
		if (save.photo) {
			const photos = picks.photoList ?? toPhotoPanel(record, sheets, saved);
			if (!photos.some((each) => each.source === save.photo?.source)) {
				return { isAllowed: false, reason: 'That photo is not one to pick.' };
			}
			const link = toSignatureLink(save.photo.link);
			if (link === undefined)
				return { isAllowed: false, reason: 'That photo link is not an address.' };
			save.photo = { ...save.photo, link };
		}
		const defaults = toPersonPhoto(record, sheets, {});
		Object.assign(
			picks,
			toSavedPhoto(save.photo, { source: defaults.source, link: toPhotoLink(record, sheets) })
		);
	}

	if (save.banner !== undefined) {
		if (save.banner) {
			const banners = picks.bannerList ?? toBannerPanel(record, sheets, saved, library);
			if (!banners.some((each) => each.source === save.banner?.source)) {
				return { isAllowed: false, reason: 'That banner is not one to pick.' };
			}
			const link = toSignatureLink(save.banner.link);
			if (link === undefined) {
				return { isAllowed: false, reason: 'That banner link is not an address.' };
			}
			const edit = cleanEdit(save.banner.edit ?? {});
			const banner = {
				id: save.banner.id,
				source: save.banner.source,
				...(edit ? { edit } : {}),
				link
			};
			// The same as they would show with no pick, the company banner included, is kept empty, so it follows that.
			const company = await readCompanyBanner(server.claims, actor, sheets);
			const defaults = toPersonBanner(record, sheets, { banner: saved.banner }, company);
			picks.banners = sameBanner(banner, defaults) ? null : [banner];
		} else picks.banners = null;
	}

	let added: GroupEmailType[] | undefined;
	if (save.addGroup) {
		if (!isAdmin) return { isAllowed: false, reason: 'Only an Admin adds a group email.' };
		const email = save.addGroup.email.trim();
		if (!EMAIL.test(email)) return { isAllowed: false, reason: 'That is not an email address.' };
		added = await readGroups(server.claims, actor);
		const isKnown = toGroupChoices(sheets, added).some(
			(each) => toEmailKey(each.email) === toEmailKey(email)
		);
		const organizationId = actor.organizationId;
		if (!isKnown && organizationId) {
			const name = save.addGroup.name.trim() || email;
			await server.claims.run(actor, (tx) =>
				tx
					.insert(groupEmail)
					.values({ id: randomUUID(), organizationId, email, name })
					.onConflictDoNothing()
			);
			added = [...added, { email, name }];
		}
	}

	if (save.groupEmails !== undefined) {
		if (save.groupEmails) {
			const offered = toGroupChoices(sheets, added ?? (await readGroups(server.claims, actor)));
			const emails: string[] = [];
			for (const email of save.groupEmails) {
				const group = offered.find((each) => toEmailKey(each.email) === toEmailKey(email));
				if (!group) return { isAllowed: false, reason: 'That group email is not one to pick.' };
				if (!emails.includes(group.email)) emails.push(group.email);
			}
			const defaults = toGroupEmails(record, sheets, {});
			picks.groupEmails = JSON.stringify(emails) === JSON.stringify(defaults) ? null : emails;
		} else picks.groupEmails = null;
	}

	await writePicks(server.claims, actor, record.id, picks);
	return readSignature(server, actor, { person: record.id }, request);
}

/**
 * Keeps a picture uploaded for a person's signature as its photo or banner: the file as it came, in the files
 * bucket, and its signature picture made at once, so one that cannot be read is refused here.
 */
export async function uploadSignature(
	server: SignatureServerType,
	actor: ActorType,
	upload: { person?: string; kind: 'photo' | 'banner'; type: string; bytes: Uint8Array },
	request: SignatureRequestType
): Promise<SignatureAnswerType> {
	const isAdmin = checkSignature(actor, { isOwn: false }).isAllowed;
	const found = await findAllowed(server, actor, upload.person, isAdmin);
	if (!found.isAllowed) return found;
	const kept = await keepUpload(server.store, upload);
	if (!kept.isAllowed) return kept;
	const { source } = kept;

	// It joins the end of its panel and is the one in use: a photo keeping its link, a banner going to the website
	// until it is given a link of its own.
	const { record } = found;
	const [saved, sheets, library] = await Promise.all([
		readPicks(server.claims, actor, record.id),
		readSheets(request.fetch),
		readBanners(server.claims, actor)
	]);
	const panel =
		upload.kind === 'photo'
			? toPhotoPanel(record, sheets, saved)
			: toBannerPanel(record, sheets, saved, library);
	if (panel.filter((each) => each.isOwn).length >= MAX_UPLOADS) {
		return { isAllowed: false, reason: `Up to ${MAX_UPLOADS} uploads. Delete one first.` };
	}
	const list = panel.map(({ source, edit }) => (edit ? { source, edit } : { source }));
	if (!list.some((each) => each.source === source)) list.push({ source });
	if (upload.kind === 'photo') {
		await writePicks(server.claims, actor, record.id, {
			photo: source,
			photoEdit: null,
			photoList: list
		});
	} else {
		const banner = { id: randomUUID(), source, link: BANNER_HOME };
		await writePicks(server.claims, actor, record.id, { banners: [banner], bannerList: list });
	}
	return readSignature(server, actor, { person: record.id }, request);
}
