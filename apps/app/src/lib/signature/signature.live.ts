// Live pictures (#603, #605): the plain rules, tested beside. A pasted signature points at addresses that never
// change, by its clean name (#624: `/team/chris-fox/signature.png`, `/team/chris-fox/banner.png`,
// `/team/chris-fox/banner`), and its live record says what each shows. Which banner shows is one rule of the record
// and the time: the first Campaign in its list running now, else its own banner, else the company banner. A
// Campaign's days run midnight to midnight on the team's clock (`LIVE_CLOCK`), so the next switch is always a Central
// midnight, and an answer is never kept past it.
import {
	GO_ICONS,
	LIVE_CLOCK,
	LIVE_FILES,
	LIVE_GROUPS,
	LIVE_KEPT,
	LIVE_KEPT_CLOUDFLARE,
	LIVE_OWNER,
	LIVE_TEAM,
	SIGNATURE_PICTURES
} from './signature.constants';
import type {
	LiveBannerType,
	LiveCampaignType,
	LiveNamesType,
	LiveRecordType
} from './signature.types';

const HOUR_MS = 60 * 60 * 1000;
// How far ahead a switch is looked for: every day of a year comes round once, a leap day too.
const DAYS_AHEAD = 367;

const CLOCK = new Intl.DateTimeFormat('en-CA', {
	timeZone: LIVE_CLOCK,
	year: 'numeric',
	month: '2-digit',
	day: '2-digit',
	hour: '2-digit',
	hourCycle: 'h23'
});

// The team's clock at a moment: its day as `YYYY-MM-DD`, and its hour.
function toClock(at: Date) {
	const parts: Record<string, string> = {};
	for (const part of CLOCK.formatToParts(at)) parts[part.type] = part.value;
	return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}

// UTC's midnight on a day (`YYYY-MM-DD`), or so many days on from it, whatever its numbers say: a 30th of February
// runs on into March.
function toUtc(day: string, daysOn = 0) {
	const [year, month, date] = day.split('-').map(Number);
	return Date.UTC(year, month - 1, date + daysOn);
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A day (`YYYY-MM-DD`) as a date, when it is a real one (`2026-02-30` is none). */
export function toLiveDate(day: string) {
	if (!DAY.test(day)) return undefined;
	const at = new Date(toUtc(day));
	return at.toISOString().slice(0, 10) === day ? at : undefined;
}

// The day after a day, both `YYYY-MM-DD`.
function toNextDay(day: string) {
	return new Date(toUtc(day, 1)).toISOString().slice(0, 10);
}

// The moment a day starts on the team's clock: five or six hours after UTC's midnight, whichever reads midnight
// there (the clocks change at two in the morning, so a day always has one).
function toMidnight(day: string) {
	const utc = toUtc(day);
	for (const hours of [5, 6]) {
		const at = new Date(utc + hours * HOUR_MS);
		const clock = toClock(at);
		if (clock.day === day && clock.hour === 0) return at;
	}
	return new Date(utc + 6 * HOUR_MS);
}

/** The team's day at a moment, `YYYY-MM-DD`: a Campaign's days are read on it. */
export function toLiveDay(at: Date) {
	return toClock(at).day;
}

/** A Campaign's days: what kind it is, its first day and its last. */
export type LiveDaysType = Pick<LiveCampaignType, 'kind' | 'start' | 'end'>;

/**
 * A Campaign's days as stretches that can be compared, each a first and a last day: a one-time one's own days
 * (`YYYY-MM-DD`), a yearly one's month and day (`MM-DD`), cut in two where its last day comes before its first in
 * the year, which is how it runs over New Year.
 */
export function toLiveStretches({ kind, start, end }: LiveDaysType): [string, string][] {
	if (kind === 'once') return [[start, end]];
	const [from, to] = [start.slice(5), end.slice(5)];
	return from <= to
		? [[from, to]]
		: [
				[from, '12-31'],
				['01-01', to]
			];
}

/**
 * Whether a Campaign runs on a day (`YYYY-MM-DD`): from its first day to its last. A yearly one compares the month
 * and day only, over New Year too (`toLiveStretches`).
 */
export function isLiveRunning(campaign: LiveDaysType, day: string) {
	const on = campaign.kind === 'once' ? day : day.slice(5);
	return toLiveStretches(campaign).some(([from, to]) => from <= on && on <= to);
}

// The Campaign in a record's list that wins on a day: the first one running then.
function toWinner(record: LiveRecordType, day: string) {
	return record.campaigns.find((each) => isLiveRunning(each, day));
}

/**
 * The banner a live record shows at `now` (who wins): the first Campaign in its list running then, else its own
 * banner, else the company banner; none with nothing to show.
 */
export function toLiveBanner(record: LiveRecordType, now: Date): LiveBannerType | undefined {
	const banner = toWinner(record, toLiveDay(now)) ?? record.banner ?? record.company;
	return banner ? { file: banner.file, link: banner.link } : undefined;
}

/** The Campaign a live record shows now, the last day it shows, and the Campaign that takes over the day after. */
export type LiveRunningType = {
	campaign: LiveCampaignType;
	/** The last day it shows, `YYYY-MM-DD`: its own last day, or the day before another Campaign covers it. */
	until: string;
	/** The Campaign that shows the day after; none when the signature's own banner or the company's comes back. */
	next?: LiveCampaignType;
};

/**
 * The Campaign whose banner a live record shows at `now` (#608), and until when; none while its own banner or the
 * company banner shows.
 */
export function toLiveRunning(record: LiveRecordType, now: Date): LiveRunningType | undefined {
	let day = toLiveDay(now);
	const campaign = toWinner(record, day);
	if (!campaign) return undefined;
	for (let ahead = 0; ahead < DAYS_AHEAD; ahead += 1) {
		const after = toNextDay(day);
		const next = toWinner(record, after);
		if (next?.id !== campaign.id) return { campaign, until: day, ...(next ? { next } : {}) };
		day = after;
	}
	return { campaign, until: day };
}

// Which of a record's Campaigns run on a day, as one word to compare two days by.
function toRunning(record: LiveRecordType, day: string) {
	return record.campaigns.map((each) => isLiveRunning(each, day)).join();
}

/**
 * When a live record's banner may next change: the nearest Central midnight at which a Campaign in its list starts
 * or ends. Never, with no Campaign or none starting or ending within a year.
 */
export function toLiveSwitch(record: LiveRecordType, now: Date): Date | undefined {
	if (!record.campaigns.length) return undefined;
	let day = toLiveDay(now);
	const today = toRunning(record, day);
	for (let ahead = 0; ahead < DAYS_AHEAD; ahead += 1) {
		day = toNextDay(day);
		if (toRunning(record, day) !== today) return toMidnight(day);
	}
	return undefined;
}

/**
 * How long a Live picture's answer is kept, as its headers say it: an hour by a mail app, a day by Cloudflare, each
 * shorter when the next switch comes sooner, and never by Vercel. Vercel keeps a `public, max-age` answer by itself,
 * with or without `s-maxage`, and a changed record resets only Cloudflare's copy: Cloudflare would then fetch
 * Vercel's old copy and keep that for a day. So Vercel is told in its own header to keep nothing.
 */
export function toLiveCaching(now: Date, switchAt?: Date) {
	const left = switchAt
		? Math.max(0, Math.floor((switchAt.getTime() - now.getTime()) / 1000))
		: Infinity;
	return {
		'cache-control': `public, max-age=${Math.min(LIVE_KEPT, left)}`,
		'cloudflare-cdn-cache-control': `public, max-age=${Math.min(LIVE_KEPT_CLOUDFLARE, left)}`,
		'vercel-cdn-cache-control': 'no-store'
	};
}

/** Whose signature a live record is: a person's, by their Team record id, or a shared mailbox's, by its slug. */
export type LiveOwnerType = { kind: 'team' | 'mailbox'; id: string };

/** A signature's owner as its live record and a Campaign name it: `team:<Team record id>`, `mailbox:<slug>`. */
export function toLiveOwner(kind: LiveOwnerType['kind'], id: string) {
	return `${kind}:${id}`;
}

/** An owner's name read back as whose signature it is; nothing for what is not one. */
export function toLiveOwnerParts(owner: string): LiveOwnerType | undefined {
	const [, kind, id] = owner.match(LIVE_OWNER) ?? [];
	return kind === 'team' || kind === 'mailbox' ? { kind, id } : undefined;
}

/** A signature's three go addresses: its Live photo and banner, and its banner's link. */
export type LiveAddressesType = { photo: string; banner: string; link: string };

/**
 * A signature's go addresses under one of its names (`chris-fox`), on `origin`: a person's under `/team/<name>/`, a
 * group's under `/email/groups/<name>/`. They never change.
 */
export function toLiveAddresses(
	origin: string,
	kind: LiveOwnerType['kind'],
	name: string
): LiveAddressesType {
	const folder = `${kind === 'team' ? LIVE_TEAM : LIVE_GROUPS}${name}/`;
	return {
		photo: new URL(`${folder}${LIVE_FILES.photo}`, origin).href,
		banner: new URL(`${folder}${LIVE_FILES.banner}`, origin).href,
		link: new URL(`${folder}${LIVE_FILES.link}`, origin).href
	};
}

/**
 * A signature's go addresses under every name it has had (`owner` says whose it is): the one it has now first, then
 * each earlier one, which still answers; none while it has no name. What a change resets on Cloudflare.
 */
export function toLiveEveryAddress(
	origin: string,
	record: LiveNamesType & { owner: string }
): LiveAddressesType[] {
	const kind = toLiveOwnerParts(record.owner)?.kind;
	if (!kind || !record.name) return [];
	return [record.name, ...record.earlierNames].map((name) => toLiveAddresses(origin, kind, name));
}

/** What a signature points at for its photo and banner, and what those addresses show now. */
export type LiveLookType = {
	/** The Live photo's address; none when no photo was ever made. */
	photo?: string;
	/** The Live banner's address and its link; none when the record has no banner to show, now or later. */
	banner?: { src: string; href: string };
	/** Each live address to the made picture it shows now, at that picture's own address. */
	shown: Record<string, string>;
};

// A made picture at its own address on `origin`, `<origin>/signature/<file>`, which never changes what it shows.
function toMade(origin: string, file: string) {
	return new URL(`${SIGNATURE_PICTURES}${file}`, origin).href;
}

/**
 * The live addresses a signature copies, from its live record and under its name now, with what each shows at `now`
 * at the made picture's own address (`<origin>/signature/<file>`), which the Preview draws. The banner is left out
 * when the record has neither its own, nor a company banner, nor a Campaign: its address would answer nothing, a
 * broken picture in an email. A record with no name yet has no addresses.
 */
export function toLiveLook(
	record: LiveRecordType & { owner: string; name: string | null },
	origin: string,
	now: Date
): LiveLookType {
	const look: LiveLookType = { shown: {} };
	const [addresses] = toLiveEveryAddress(origin, { ...record, earlierNames: [] });
	if (!addresses) return look;
	if (record.photo) {
		look.photo = addresses.photo;
		look.shown[addresses.photo] = toMade(origin, record.photo);
	}
	if (record.banner || record.company || record.campaigns.length) {
		look.banner = { src: addresses.banner, href: addresses.link };
		const banner = toLiveBanner(record, now);
		if (banner) look.shown[addresses.banner] = toMade(origin, banner.file);
	}
	return look;
}

/**
 * The icons and logos every signature shows, on `origin` (#624): the email icons at `/email/<file>` and the logo at
 * the shared static folder's own address, kept a day by a mail app.
 */
export function toGoIcons(origin: string) {
	const icons = {} as Record<keyof typeof GO_ICONS, string>;
	for (const [name, path] of Object.entries(GO_ICONS)) {
		icons[name as keyof typeof GO_ICONS] = new URL(path, origin).href;
	}
	return icons;
}

/** A signature's HTML with each live address swapped for the picture it shows now: what the Preview draws. */
export function toLiveShownHtml(html: string, shown: Record<string, string>) {
	let drawn = html;
	for (const [live, fixed] of Object.entries(shown)) drawn = drawn.replaceAll(live, fixed);
	return drawn;
}
