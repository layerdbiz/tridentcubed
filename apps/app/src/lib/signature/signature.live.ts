// Live pictures (#603, #605): the plain rules, tested beside. A pasted signature points at addresses that never
// change (`/live/<signature>/photo.png`, `/live/<signature>/banner.png`, `/visit/<signature>`), and its live record
// says what each shows. Which banner shows is one rule of the record and the time: the first Campaign in its list
// running now, else its own banner, else the company banner. A Campaign's days run midnight to midnight on the team's
// clock (`LIVE_CLOCK`), so the next switch is always a Central midnight, and an answer is never kept past it.
import {
	FIXED_PICTURES,
	LIVE_CLOCK,
	LIVE_KEPT,
	LIVE_KEPT_CLOUDFLARE,
	LIVE_PICTURES,
	LIVE_VISIT
} from './signature.constants';
import type { LiveBannerType, LiveCampaignType, LiveRecordType } from './signature.types';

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

// The day after a day, both `YYYY-MM-DD`.
function toNextDay(day: string) {
	const [year, month, date] = day.split('-').map(Number);
	return new Date(Date.UTC(year, month - 1, date + 1)).toISOString().slice(0, 10);
}

// The moment a day starts on the team's clock: five or six hours after UTC's midnight, whichever reads midnight
// there (the clocks change at two in the morning, so a day always has one).
function toMidnight(day: string) {
	const [year, month, date] = day.split('-').map(Number);
	const utc = Date.UTC(year, month - 1, date);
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

/**
 * Whether a Campaign runs on a day (`YYYY-MM-DD`): from its first day to its last. A yearly one compares the month
 * and day only, and one whose last day comes before its first in the year runs over New Year.
 */
export function isLiveRunning(
	campaign: Pick<LiveCampaignType, 'kind' | 'start' | 'end'>,
	day: string
) {
	if (campaign.kind === 'once') return campaign.start <= day && day <= campaign.end;
	const [start, end, on] = [campaign.start, campaign.end, day].map((each) => each.slice(5));
	return start <= end ? start <= on && on <= end : on >= start || on <= end;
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
 * shorter when the next switch comes sooner. Never `s-maxage`, so Vercel keeps nothing.
 */
export function toLiveCaching(now: Date, switchAt?: Date) {
	const left = switchAt
		? Math.max(0, Math.floor((switchAt.getTime() - now.getTime()) / 1000))
		: Infinity;
	return {
		'cache-control': `public, max-age=${Math.min(LIVE_KEPT, left)}`,
		'cloudflare-cdn-cache-control': `public, max-age=${Math.min(LIVE_KEPT_CLOUDFLARE, left)}`
	};
}

/** A signature's go addresses, on `origin`: its Live photo and banner, and its banner's link. They never change. */
export function toLiveAddresses(origin: string, id: string) {
	return {
		photo: new URL(`${LIVE_PICTURES}${id}/photo.png`, origin).href,
		banner: new URL(`${LIVE_PICTURES}${id}/banner.png`, origin).href,
		visit: new URL(`${LIVE_VISIT}${id}`, origin).href
	};
}

/** What a signature points at for its photo and banner, and what those addresses show now. */
export type LiveLookType = {
	/** The Live photo's address; none when no photo was ever made. */
	photo?: string;
	/** The Live banner's address and its link; none when the record has no banner to show, now or later. */
	banner?: { src: string; href: string };
	/** Each live address to the Fixed picture it shows now. */
	shown: Record<string, string>;
};

// A made picture's Fixed address on `origin`: `<origin>/fixed/<name>.<file>`.
function toFixed(origin: string, name: string, file: string) {
	return new URL(`${FIXED_PICTURES}${name}.${file}`, origin).href;
}

/**
 * The live addresses a signature copies, from its live record, with what each shows at `now` as a Fixed picture
 * (`<origin>/fixed/photo.<file>`), which the Preview draws. The banner is left out when the record has neither its
 * own, nor a company banner, nor a Campaign: its address would answer nothing, a broken picture in an email.
 */
export function toLiveLook(
	record: LiveRecordType & { id: string },
	origin: string,
	now: Date
): LiveLookType {
	const addresses = toLiveAddresses(origin, record.id);
	const look: LiveLookType = { shown: {} };
	if (record.photo) {
		look.photo = addresses.photo;
		look.shown[addresses.photo] = toFixed(origin, 'photo', record.photo);
	}
	if (record.banner || record.company || record.campaigns.length) {
		look.banner = { src: addresses.banner, href: addresses.visit };
		const banner = toLiveBanner(record, now);
		if (banner) look.shown[addresses.banner] = toFixed(origin, 'banner', banner.file);
	}
	return look;
}

/** A signature's HTML with each live address swapped for the picture it shows now: what the Preview draws. */
export function toLiveShownHtml(html: string, shown: Record<string, string>) {
	let drawn = html;
	for (const [live, fixed] of Object.entries(shown)) drawn = drawn.replaceAll(live, fixed);
	return drawn;
}
