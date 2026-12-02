// Campaigns (#603, #606, #607): the plain rules of what an Admin sees, picks and schedules, tested beside. The
// company banner is the banner and link every signature shows when it has no banner of its own (`toCompanyBanner`,
// signature.utils.ts). A Campaign is a banner scheduled over the signatures it is for: everyone but those left out,
// new people included, or only those picked. A signature's live record lists the ones that cover it in the order
// they win (`toCampaignLive`): a one-time Campaign before a yearly one, and between two of a kind the higher rank.
// Two of a kind clash when their days overlap and they share a signature (`toCampaignClashes`); the Admin picks
// which one wins, and the save turns the pick into ranks that keep every pick made before (`toCampaignRanks`). Which
// one runs on a day is the live record's rule (signature.live.ts); the one a signature shows now is told to whoever
// opens it as a short note (`toCampaignRunning`, `toCampaignNote`, #608), and where a desktop's page goes so that
// note shows under it (`toCampaignNotePlace`).
import { UPLOAD } from './signature.constants';
import { toLiveRunning } from './signature.live';
import type {
	CampaignPartsType,
	CampaignRunningType,
	CampaignScheduleType,
	CampaignSignatureType,
	CampaignType,
	ChoiceType,
	LiveCampaignType,
	LiveRecordType,
	SignatureBannerType
} from './signature.types';
import { type SheetsType, toBannerChoices, toOriginal, toPreview } from './signature.utils';

// How wide a banner's small picture is asked for, as the Email Banners folder's choices are.
const PREVIEW = 600;

/**
 * A banner in use that the Email Banners folder does not hold, as a choice: a picture uploaded for a campaign, or a
 * banner since taken out of the folder.
 */
export function toCampaignChoice(source: string): ChoiceType {
	return source.startsWith(UPLOAD)
		? { source, label: 'Uploaded banner', preview: toOriginal(source, PREVIEW) }
		: { source, label: 'Earlier banner', preview: toPreview(source, PREVIEW) };
}

/**
 * The banners a campaign or the company banner can be set to: every banner in the Email Banners folder, then each one
 * in use (`kept`) that the folder does not hold, so what is set always shows as a choice.
 */
export function toCampaignBanners(sheets: SheetsType, kept: string[] = []): ChoiceType[] {
	const banners = toBannerChoices(sheets);
	for (const source of kept) {
		if (!banners.some((each) => each.source === source)) banners.push(toCampaignChoice(source));
	}
	return banners;
}

/**
 * What an Admin sees of the Campaigns: the scheduled ones, each with its banner's small picture, every signature one
 * can cover, the company banner with its name and pictures, and the banners to pick from.
 */
export function toCampaignParts(
	sheets: SheetsType,
	company: SignatureBannerType,
	scheduled: CampaignType[] = [],
	signatures: CampaignSignatureType[] = []
): CampaignPartsType {
	const inUse = [company.source, ...scheduled.map((each) => each.banner)];
	const banners = toCampaignBanners(sheets, inUse);
	const previewOf = (source: string) =>
		banners.find((each) => each.source === source)?.preview ?? toOriginal(source, PREVIEW);
	const choice = banners.find((each) => each.source === company.source);
	return {
		scheduled: scheduled.map((each) => ({ ...each, preview: previewOf(each.banner) })),
		signatures,
		company: {
			source: company.source,
			link: company.link,
			label: choice?.label ?? 'Banner',
			preview: previewOf(company.source),
			original: toOriginal(company.source)
		},
		banners
	};
}

/** Who a Campaign is for, which is all that says whose signature it covers. */
type AudienceType = Pick<CampaignType, 'isEveryone' | 'picked' | 'leftOut'>;

/**
 * Whether a Campaign covers a signature (`team:<Team record id>`, `mailbox:<slug>`): one for everyone covers every
 * signature not left out, so new people join by themselves; one for those picked never covers anyone else.
 */
export function isCampaignFor(campaign: AudienceType, owner: string) {
	return campaign.isEveryone ? !campaign.leftOut.includes(owner) : campaign.picked.includes(owner);
}

/**
 * Campaigns in the order they win: a one-time Campaign before a yearly one, and the higher rank first between two
 * of a kind. The Campaigns list reads top to bottom in it, ending with the company banner.
 */
export function toCampaignOrder<Campaign extends Pick<CampaignType, 'kind' | 'rank'>>(
	campaigns: Campaign[]
): Campaign[] {
	return campaigns.toSorted(
		(left, right) =>
			Number(left.kind === 'yearly') - Number(right.kind === 'yearly') || right.rank - left.rank
	);
}

/**
 * The Campaigns a signature's live record lists: the ones that cover `owner`, in the order they win. Each carries
 * its banner as made (`file`); one whose banner could not be made just now keeps the picture the record had for it
 * (`kept`), and is left out when it never had one, so a failed read never blanks a banner in emails already sent.
 */
export function toCampaignLive(
	campaigns: (CampaignType & { file?: string })[],
	owner: string,
	kept: LiveCampaignType[] = []
): LiveCampaignType[] {
	return toCampaignOrder(campaigns)
		.filter((each) => isCampaignFor(each, owner))
		.flatMap(({ id, kind, start, end, link, file }) => {
			const made = file ?? kept.find((each) => each.id === id)?.file;
			return made ? [{ id, kind, start, end, file: made, link }] : [];
		});
}

type DaysType = Pick<CampaignType, 'kind' | 'start' | 'end'>;

// A Campaign's days as stretches that can be compared: a one-time one's own days, a yearly one's month and day,
// cut in two where it runs over New Year.
function toStretches({ kind, start, end }: DaysType) {
	if (kind === 'once') return [[start, end]];
	const [from, to] = [start.slice(5), end.slice(5)];
	return from <= to
		? [[from, to]]
		: [
				[from, '12-31'],
				['01-01', to]
			];
}

function isOverlapping(left: DaysType, right: DaysType) {
	return toStretches(left).some(([from, to]) =>
		toStretches(right).some(([start, end]) => from <= end && start <= to)
	);
}

// The signatures two Campaigns both cover; none unless they are of one kind and their days overlap.
function toShared(
	left: DaysType & AudienceType,
	right: DaysType & AudienceType,
	signatures: CampaignSignatureType[]
) {
	if (left.kind !== right.kind || !isOverlapping(left, right)) return [];
	return signatures.filter(
		(each) => isCampaignFor(left, each.owner) && isCampaignFor(right, each.owner)
	);
}

/** A Campaign that clashes with the one being saved, who they share, and which of the two wins as things stand. */
export type CampaignClashType = {
	campaign: CampaignType;
	/** The names of the signatures both cover. */
	names: string[];
	/** Whether the one being saved wins: yes to start with, and the pick made before for a clash it already had. */
	isWinning: boolean;
};

/**
 * The Campaigns that clash with the one being saved: each of its kind whose days overlap its own and that shares a
 * signature with it, out of `signatures`, with the names they share. `campaigns` is every Campaign as it is kept, the
 * one being saved included when it is not new.
 */
export function toCampaignClashes(
	saving: CampaignScheduleType,
	campaigns: CampaignType[],
	signatures: CampaignSignatureType[]
): CampaignClashType[] {
	const kept = campaigns.find((each) => each.id === saving.id);
	return campaigns.flatMap((campaign) => {
		if (campaign.id === saving.id) return [];
		const shared = toShared(saving, campaign, signatures);
		if (!shared.length) return [];
		const hasClashed = Boolean(kept && toShared(kept, campaign, signatures).length);
		const isWinning = kept && hasClashed ? kept.rank > campaign.rank : true;
		return [{ campaign, names: shared.map((each) => each.name), isWinning }];
	});
}

// How many names a clash spells out before it counts the rest.
const NAMED = 3;

/** The names two Campaigns share, as a sentence reads them: `Ann, Bob and Cat`, or `Ann, Bob, Cat and 4 more`. */
export function toCampaignNames(names: string[]) {
	const more = names.length - NAMED;
	const said = more > 0 ? [...names.slice(0, NAMED), `${more} more`] : names;
	return said.length > 1 ? `${said.slice(0, -1).join(', ')} and ${said.at(-1)}` : (said[0] ?? '');
}

/** A pick between two Campaigns that clash, by id: the first shows under the second. */
type PickType = [under: string, over: string];

// Whether a Campaign can take the next rank up: none of those still to place has to show under it.
function isFree(id: string, left: string[], picks: PickType[]) {
	return !picks.some(([under, over]) => over === id && left.includes(under));
}

/**
 * The ranks a save gives the Campaigns of the saved one's kind, by id, the higher winning: the one being saved goes
 * over every Campaign it clashes with, and under those the Admin picked to win (`losesTo`). Every pick made before
 * between two others that still clash holds: a Campaign lifted over the saved one takes those picked over it along.
 * Only where the picks cannot all hold (the saved one beats a Campaign that was picked over one it now loses to) do
 * the ones just made win. The rest keep their order, and the saved one goes as low as its picks allow.
 */
export function toCampaignRanks(
	saving: CampaignScheduleType & { id: string },
	campaigns: CampaignType[],
	signatures: CampaignSignatureType[]
): Record<string, number> {
	const others = campaigns
		.filter((each) => each.kind === saving.kind && each.id !== saving.id)
		.toSorted((left, right) => left.rank - right.rank);
	const clashing = toCampaignClashes(saving, campaigns, signatures).map((each) => each.campaign.id);
	const made = clashing.map((id): PickType =>
		saving.losesTo?.includes(id) ? [saving.id, id] : [id, saving.id]
	);
	// Each pair of the others that clash, the lower first: the pick the Admin made between them, or the order they
	// were added in.
	const before = others.flatMap((under, index) =>
		others
			.slice(index + 1)
			.filter((over) => toShared(under, over, signatures).length)
			.map((over): PickType => [under.id, over.id])
	);
	// From the bottom up: the lowest Campaign that nothing still to place must show under, the saved one first.
	let left = [saving.id, ...others.map((each) => each.id)];
	const ranked: string[] = [];
	while (left.length) {
		const next =
			left.find((id) => isFree(id, left, [...made, ...before])) ??
			left.find((id) => isFree(id, left, made)) ??
			left[0];
		ranked.push(next);
		left = left.filter((id) => id !== next);
	}
	return Object.fromEntries(ranked.map((id, index) => [id, index + 1]));
}

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

// A day as a date, when it is a real one (`2026-02-30` is none).
function toDate(day: string) {
	const [, year, month, date] = day.match(DAY) ?? [];
	if (!year) return undefined;
	const at = new Date(Date.UTC(Number(year), Number(month) - 1, Number(date)));
	return at.toISOString().slice(0, 10) === day ? at : undefined;
}

const MONTH_DAY = new Intl.DateTimeFormat('en-US', {
	timeZone: 'UTC',
	month: 'short',
	day: 'numeric'
});

/** A day as people read it, without its year: `Dec 25`. Nothing for what is not a day. */
export function toCampaignDay(day: string) {
	const at = toDate(day);
	return at ? MONTH_DAY.format(at) : '';
}

/**
 * A Campaign's days in plain words: `Dec 1 to Dec 25, every year` for a yearly one, `Dec 10 to Dec 12, 2026` for a
 * one-time one, each year named when it runs over New Year, and one day alone when it starts and ends on it.
 */
export function toCampaignDays({ kind, start, end }: DaysType) {
	const [from, to] = [toCampaignDay(start), toCampaignDay(end)];
	const [startYear, endYear] = [start.slice(0, 4), end.slice(0, 4)];
	if (kind === 'yearly') return `${from === to ? from : `${from} to ${to}`}, every year`;
	if (start === end) return `${from}, ${startYear}`;
	return startYear === endYear
		? `${from} to ${to}, ${endYear}`
		: `${from}, ${startYear} to ${to}, ${endYear}`;
}

/**
 * Who a Campaign is for, in a few words: `Everyone`, `Everyone but 2`, the one signature picked by its name, or
 * `3 signatures`. Only signatures still there are counted.
 */
export function toCampaignAudience(campaign: AudienceType, signatures: CampaignSignatureType[]) {
	if (campaign.isEveryone) {
		const out = signatures.filter((each) => campaign.leftOut.includes(each.owner)).length;
		return out ? `Everyone but ${out}` : 'Everyone';
	}
	const picked = signatures.filter((each) => campaign.picked.includes(each.owner));
	return picked.length === 1 ? picked[0].name : `${picked.length} signatures`;
}

/**
 * Why a Campaign cannot be saved as it is, in the order its window asks: its name, its banner, real days with the
 * last not before the first, less than a year for one that comes back every year, and at least one signature when it
 * is only for those picked. Nothing when it can.
 */
export function toCampaignProblem(save: CampaignScheduleType) {
	if (!save.name.trim()) return 'Give the campaign a name.';
	if (!save.banner) return 'Pick the campaign’s banner.';
	const [start, end] = [toDate(save.start), toDate(save.end)];
	if (!start || !end) return 'Pick the day it starts and the day it ends.';
	if (end < start) return 'It ends before it starts.';
	const aYearOn = new Date(start);
	aYearOn.setUTCFullYear(start.getUTCFullYear() + 1);
	if (save.kind === 'yearly' && end >= aYearOn) {
		return 'A campaign that comes back every year runs less than a year.';
	}
	if (!save.isEveryone && !save.picked.length) return 'Pick at least one signature.';
	return '';
}

// The name an Admin gave the Campaign with this id; none for one no longer kept.
function toName(campaigns: Pick<CampaignType, 'id' | 'name'>[], id?: string) {
	return campaigns.find((each) => each.id === id)?.name;
}

/**
 * The Campaign whose banner a signature's live record shows at `now` (#608), by the name the Admin gave it, with the
 * last day it shows and what comes back after. None while no Campaign runs for it, and none for one no longer kept.
 */
export function toCampaignRunning(
	record: LiveRecordType,
	campaigns: Pick<CampaignType, 'id' | 'name'>[],
	now: Date
): Omit<CampaignRunningType, 'isOwn'> | undefined {
	const running = toLiveRunning(record, now);
	const name = toName(campaigns, running?.campaign.id);
	if (!running || !name) return undefined;
	const next = toName(campaigns, running.next?.id);
	return {
		name,
		until: running.until,
		...(next ? { next } : {}),
		hasBanner: Boolean(record.banner)
	};
}

/**
 * The note a running Campaign's signature reads: `Christmas is showing until Dec 25. Your own banner comes back
 * after.` What comes back is the Campaign that follows, the signature's own banner, or the company banner.
 */
export function toCampaignNote(running: CampaignRunningType) {
	const owner = running.isOwn ? 'Your' : 'This signature’s';
	const after = running.next
		? `${running.next} shows after.`
		: running.hasBanner
			? `${owner} own banner comes back after.`
			: 'The company banner comes back after.';
	return `${running.name} is showing until ${toCampaignDay(running.until)}. ${after}`;
}

type PlaceType = { x: number; y: number; zoom: number };

/**
 * Where a desktop's fitted page goes so the note under it shows whole (#608). A page is fitted into the canvas's
 * `room`, which ends at the bar along the bottom, so under a page that fills the room the note was behind that bar.
 * `under` is the room the note takes below the page, on the screen. A page with that room below it stays where it
 * was `placed`; else it moves up just enough, and gets smaller only when moving up is not enough.
 */
export function toCampaignNotePlace(
	placed: PlaceType,
	page: { width: number; height: number },
	room: { x: number; y: number; width: number; height: number },
	under: number,
	isLeft = false
): PlaceType {
	const bottom = room.y + room.height - under;
	if (placed.y + page.height * placed.zoom <= bottom) return placed;
	const zoom = Math.min(placed.zoom, (room.height - under) / page.height);
	const spare = Math.max(0, room.width - page.width * zoom);
	return {
		x: zoom === placed.zoom ? placed.x : room.x + (isLeft ? 0 : spare / 2),
		y: bottom - page.height * zoom,
		zoom
	};
}
