// Live pictures (#603, #605): which banner a signature's live record shows at a given moment, when that next
// changes, how long its answer may be kept, and the addresses a signature points at, by its clean name (#624). Days
// run midnight to midnight on the team's own clock (America/Chicago), which is six hours behind UTC in winter and
// five in summer.
import { describe, expect, it } from 'vite-plus/test';
import type { LiveCampaignType, LiveRecordType } from './signature.types';
import {
	isLiveRunning,
	toGoIcons,
	toLiveAddresses,
	toLiveBanner,
	toLiveCaching,
	toLiveDay,
	toLiveEveryAddress,
	toLiveLook,
	toLiveOwner,
	toLiveOwnerParts,
	toLiveRunning,
	toLiveSwitch,
	toLiveShownHtml
} from './signature.live';

const OWN = { file: 'aaaaaaaaaaaaaaaaaaaaaaaa.png', link: 'https://own.example' };
const COMPANY = { file: 'bbbbbbbbbbbbbbbbbbbbbbbb.png', link: 'https://tridentcubed.com' };
const PHOTO = 'cccccccccccccccccccccccc.png';

function record(parts: Partial<LiveRecordType> = {}): LiveRecordType {
	return { photo: PHOTO, banner: OWN, company: COMPANY, campaigns: [], ...parts };
}

function campaign(parts: Partial<LiveCampaignType>): LiveCampaignType {
	return {
		id: 'expo',
		kind: 'once',
		start: '2026-12-10',
		end: '2026-12-12',
		file: 'dddddddddddddddddddddddd.png',
		link: 'https://expo.example',
		...parts
	};
}

const EXPO = campaign({});
const CHRISTMAS = campaign({
	id: 'christmas',
	kind: 'yearly',
	start: '2025-12-01',
	end: '2025-12-25',
	file: 'eeeeeeeeeeeeeeeeeeeeeeee.png',
	link: 'https://christmas.example'
});

function at(time: string) {
	return new Date(time);
}

describe('the banner a live record shows', () => {
	it('is its own, the company banner when it has none of its own, and none with neither', () => {
		const now = at('2026-06-01T12:00:00Z');

		expect(toLiveBanner(record(), now)).toEqual(OWN);
		expect(toLiveBanner(record({ banner: null }), now)).toEqual(COMPANY);
		expect(toLiveBanner(record({ banner: null, company: null }), now)).toBeUndefined();
	});

	it('is a campaign’s from midnight Central on its first day to midnight after its last', () => {
		const covered = record({ campaigns: [EXPO] });
		const shown = { file: EXPO.file, link: EXPO.link };

		expect(toLiveBanner(covered, at('2026-12-10T05:59:59Z'))).toEqual(OWN);
		expect(toLiveBanner(covered, at('2026-12-10T06:00:00Z'))).toEqual(shown);
		expect(toLiveBanner(covered, at('2026-12-13T05:59:59Z'))).toEqual(shown);
		expect(toLiveBanner(covered, at('2026-12-13T06:00:00Z'))).toEqual(OWN);
	});

	it('is the first campaign in its list that runs now, so a one-time event listed first covers a yearly one', () => {
		const covered = record({ campaigns: [EXPO, CHRISTMAS] });

		expect(toLiveBanner(covered, at('2026-12-11T18:00:00Z'))?.link).toBe('https://expo.example');
		expect(toLiveBanner(covered, at('2026-12-20T18:00:00Z'))?.link).toBe(
			'https://christmas.example'
		);
		expect(toLiveBanner(covered, at('2026-12-26T18:00:00Z'))).toEqual(OWN);
	});

	it('comes back every year for a yearly campaign, whatever year its dates were written in', () => {
		const covered = record({ campaigns: [CHRISTMAS] });

		expect(toLiveBanner(covered, at('2027-12-01T06:00:00Z'))?.link).toBe(
			'https://christmas.example'
		);
		expect(toLiveBanner(covered, at('2031-12-25T18:00:00Z'))?.link).toBe(
			'https://christmas.example'
		);
		expect(toLiveBanner(covered, at('2027-11-30T18:00:00Z'))).toEqual(OWN);
	});

	it('runs a yearly campaign over New Year', () => {
		const holidays = campaign({ kind: 'yearly', start: '2026-12-20', end: '2027-01-05' });
		const covered = record({ campaigns: [holidays] });

		expect(toLiveBanner(covered, at('2027-12-31T18:00:00Z'))?.link).toBe('https://expo.example');
		expect(toLiveBanner(covered, at('2028-01-05T18:00:00Z'))?.link).toBe('https://expo.example');
		expect(toLiveBanner(covered, at('2028-01-06T06:00:00Z'))).toEqual(OWN);
		expect(toLiveBanner(covered, at('2027-12-19T18:00:00Z'))).toEqual(OWN);
	});

	it('keeps the Central clock across a daylight-saving change', () => {
		// Clocks go forward on 2027-03-14: the day starts six hours behind UTC and ends five behind.
		const spring = record({ campaigns: [campaign({ start: '2027-03-14', end: '2027-03-14' })] });
		expect(toLiveBanner(spring, at('2027-03-14T05:59:59Z'))).toEqual(OWN);
		expect(toLiveBanner(spring, at('2027-03-14T06:00:00Z'))?.link).toBe('https://expo.example');
		expect(toLiveBanner(spring, at('2027-03-15T04:59:59Z'))?.link).toBe('https://expo.example');
		expect(toLiveBanner(spring, at('2027-03-15T05:00:00Z'))).toEqual(OWN);
		// A summer day starts five hours behind UTC.
		const summer = record({ campaigns: [campaign({ start: '2027-07-04', end: '2027-07-04' })] });
		expect(toLiveBanner(summer, at('2027-07-04T04:59:59Z'))).toEqual(OWN);
		expect(toLiveBanner(summer, at('2027-07-04T05:00:00Z'))?.link).toBe('https://expo.example');
	});
});

describe('the next switch of a live record', () => {
	it('is never, with no campaign in its list', () => {
		expect(toLiveSwitch(record(), at('2026-12-11T18:00:00Z'))).toBeUndefined();
	});

	it('is the midnight a campaign starts, then the midnight after its last day', () => {
		const covered = record({ campaigns: [EXPO] });

		expect(toLiveSwitch(covered, at('2026-12-01T18:00:00Z'))).toEqual(at('2026-12-10T06:00:00Z'));
		expect(toLiveSwitch(covered, at('2026-12-10T06:00:00Z'))).toEqual(at('2026-12-13T06:00:00Z'));
		expect(toLiveSwitch(covered, at('2026-12-13T06:00:00Z'))).toBeUndefined();
	});

	it('is the nearest start or end of any campaign in its list', () => {
		const covered = record({ campaigns: [EXPO, CHRISTMAS] });

		expect(toLiveSwitch(covered, at('2026-11-30T18:00:00Z'))).toEqual(at('2026-12-01T06:00:00Z'));
		expect(toLiveSwitch(covered, at('2026-12-01T18:00:00Z'))).toEqual(at('2026-12-10T06:00:00Z'));
		expect(toLiveSwitch(covered, at('2026-12-12T18:00:00Z'))).toEqual(at('2026-12-13T06:00:00Z'));
		expect(toLiveSwitch(covered, at('2026-12-13T18:00:00Z'))).toEqual(at('2026-12-26T06:00:00Z'));
		// After Christmas, the next one is next December's.
		expect(toLiveSwitch(covered, at('2026-12-26T18:00:00Z'))).toEqual(at('2027-12-01T06:00:00Z'));
	});

	it('falls on Central midnight in summer too, and across a daylight-saving change', () => {
		const summer = record({ campaigns: [campaign({ start: '2027-07-04', end: '2027-07-04' })] });
		expect(toLiveSwitch(summer, at('2027-07-01T12:00:00Z'))).toEqual(at('2027-07-04T05:00:00Z'));

		const spring = record({ campaigns: [campaign({ start: '2027-03-14', end: '2027-03-14' })] });
		expect(toLiveSwitch(spring, at('2027-03-14T12:00:00Z'))).toEqual(at('2027-03-15T05:00:00Z'));
	});
});

describe('how long a Live picture’s answer is kept', () => {
	const now = at('2026-12-09T18:00:00Z');

	it('is an hour by a mail app and a day by Cloudflare, with nothing for Vercel to keep', () => {
		const kept = toLiveCaching(now);

		expect(kept).toEqual({
			'cache-control': 'public, max-age=3600',
			'cloudflare-cdn-cache-control': 'public, max-age=86400',
			'vercel-cdn-cache-control': 'no-store'
		});
		expect(JSON.stringify(kept)).not.toContain('s-maxage');
	});

	it('is shorter when a switch comes sooner', () => {
		// Twelve hours to the switch: a mail app's hour stands, Cloudflare keeps it to the switch.
		expect(toLiveCaching(now, at('2026-12-10T06:00:00Z'))).toEqual({
			'cache-control': 'public, max-age=3600',
			'cloudflare-cdn-cache-control': 'public, max-age=43200',
			'vercel-cdn-cache-control': 'no-store'
		});
		// Ten minutes to the switch: both keep it only that long.
		expect(toLiveCaching(at('2026-12-10T05:50:00Z'), at('2026-12-10T06:00:00Z'))).toEqual({
			'cache-control': 'public, max-age=600',
			'cloudflare-cdn-cache-control': 'public, max-age=600',
			'vercel-cdn-cache-control': 'no-store'
		});
		expect(toLiveCaching(at('2026-12-10T06:00:01Z'), at('2026-12-10T06:00:00Z'))).toEqual({
			'cache-control': 'public, max-age=0',
			'cloudflare-cdn-cache-control': 'public, max-age=0',
			'vercel-cdn-cache-control': 'no-store'
		});
	});
});

describe('the addresses a signature points at', () => {
	const GO = 'https://go.tridentcubed.com';
	const now = at('2026-06-01T12:00:00Z');
	const CHRIS = { owner: 'team:83fa2adb-ad5b-5514-9713-f380a3cc4180', name: 'chris-fox' };

	it('are clean names that never change: a person’s photo, banner and banner’s link', () => {
		expect(toLiveAddresses(GO, 'team', 'chris-fox')).toEqual({
			photo: `${GO}/team/chris-fox/signature.png`,
			banner: `${GO}/team/chris-fox/banner.png`,
			link: `${GO}/team/chris-fox/banner`
		});
	});

	it('are a group’s under the email groups folder', () => {
		expect(toLiveAddresses(GO, 'mailbox', 'south-america')).toEqual({
			photo: `${GO}/email/groups/south-america/signature.png`,
			banner: `${GO}/email/groups/south-america/banner.png`,
			link: `${GO}/email/groups/south-america/banner`
		});
	});

	it('are under every name a signature has had, the one it has now first', () => {
		const every = toLiveEveryAddress(GO, {
			...CHRIS,
			earlierNames: ['christopher-fox', 'chris-fox-smith']
		});

		expect(every.map((each) => each.photo)).toEqual([
			`${GO}/team/chris-fox/signature.png`,
			`${GO}/team/christopher-fox/signature.png`,
			`${GO}/team/chris-fox-smith/signature.png`
		]);
		expect(toLiveEveryAddress(GO, { ...CHRIS, name: null, earlierNames: [] })).toEqual([]);
	});

	it('come with what each shows now, by the made picture’s own address, for the Preview to draw', () => {
		expect(toLiveLook({ ...CHRIS, ...record() }, GO, now)).toEqual({
			photo: `${GO}/team/chris-fox/signature.png`,
			banner: { src: `${GO}/team/chris-fox/banner.png`, href: `${GO}/team/chris-fox/banner` },
			shown: {
				[`${GO}/team/chris-fox/signature.png`]: `${GO}/signature/${PHOTO}`,
				[`${GO}/team/chris-fox/banner.png`]: `${GO}/signature/${OWN.file}`
			}
		});
	});

	it('show the campaign running now', () => {
		const look = toLiveLook(
			{ ...CHRIS, ...record({ campaigns: [EXPO] }) },
			GO,
			at('2026-12-11T18:00:00Z')
		);

		expect(look.shown[`${GO}/team/chris-fox/banner.png`]).toBe(`${GO}/signature/${EXPO.file}`);
	});

	it('leave the banner out when the record has none of its own, no company banner and no campaign', () => {
		const look = toLiveLook({ ...CHRIS, ...record({ banner: null, company: null }) }, GO, now);

		expect(look.banner).toBeUndefined();
		expect(Object.keys(look.shown)).toEqual([`${GO}/team/chris-fox/signature.png`]);
	});

	it('keep the banner’s place for a campaign yet to start, drawn in the Preview only once it shows', () => {
		const look = toLiveLook(
			{ ...CHRIS, ...record({ banner: null, company: null, campaigns: [EXPO] }) },
			GO,
			now
		);

		expect(look.banner?.src).toBe(`${GO}/team/chris-fox/banner.png`);
		expect(look.shown[`${GO}/team/chris-fox/banner.png`]).toBeUndefined();
	});

	it('leave the photo out when none was ever made', () => {
		const look = toLiveLook({ ...CHRIS, ...record({ photo: null }) }, GO, now);

		expect(look.photo).toBeUndefined();
	});

	it('are none for a record with no name yet, which no address finds', () => {
		expect(toLiveLook({ ...CHRIS, name: null, ...record() }, GO, now)).toEqual({ shown: {} });
	});

	it('are swapped for what they show in the Preview’s copy of the signature', () => {
		const html = `<img src="${GO}/team/chris-fox/signature.png" /><a href="${GO}/team/chris-fox/banner"><img src="${GO}/team/chris-fox/banner.png" /></a>`;
		const { shown } = toLiveLook({ ...CHRIS, ...record() }, GO, now);

		expect(toLiveShownHtml(html, shown)).toBe(
			`<img src="${GO}/signature/${PHOTO}" /><a href="${GO}/team/chris-fox/banner"><img src="${GO}/signature/${OWN.file}" /></a>`
		);
		expect(toLiveShownHtml(html, {})).toBe(html);
	});
});

describe('the icons and logos a signature shows', () => {
	it('are clean addresses on the go address: the email icons under email, the logo as the static folder names it', () => {
		expect(toGoIcons('https://go.tridentcubed.com')).toEqual({
			phone: 'https://go.tridentcubed.com/email/icon-phone.png',
			email: 'https://go.tridentcubed.com/email/icon-email.png',
			globe: 'https://go.tridentcubed.com/email/icon-globe.png',
			linkedin: 'https://go.tridentcubed.com/email/icon-linkedin.png',
			facebook: 'https://go.tridentcubed.com/email/icon-facebook.png',
			whatsapp: 'https://go.tridentcubed.com/email/icon-whatsapp.png',
			bbb: 'https://go.tridentcubed.com/email/bbb-logo.png',
			logo: 'https://go.tridentcubed.com/branding/logo-dark-horizontal.png'
		});
	});
});

describe('the campaign a live record is showing', () => {
	it('is none when no campaign in its list runs now', () => {
		expect(toLiveRunning(record(), at('2026-12-11T18:00:00Z'))).toBeUndefined();
		expect(
			toLiveRunning(record({ campaigns: [EXPO, CHRISTMAS] }), at('2026-11-30T18:00:00Z'))
		).toBeUndefined();
	});

	it('is the one that wins now, until its last day, with nothing after it but the signature’s own banner', () => {
		const covered = record({ campaigns: [CHRISTMAS] });

		expect(toLiveRunning(covered, at('2026-12-20T18:00:00Z'))).toEqual({
			campaign: CHRISTMAS,
			until: '2026-12-25'
		});
	});

	it('ends for a yearly campaign over New Year on its last day in the new year', () => {
		const holidays = campaign({
			id: 'holidays',
			kind: 'yearly',
			start: '2025-12-28',
			end: '2026-01-03'
		});
		const covered = record({ campaigns: [holidays] });

		expect(toLiveRunning(covered, at('2027-12-30T18:00:00Z'))?.until).toBe('2028-01-03');
		expect(toLiveRunning(covered, at('2028-01-02T18:00:00Z'))?.until).toBe('2028-01-03');
	});

	it('names the campaign that shows next when another takes over the day after, or sooner', () => {
		const covered = record({ campaigns: [EXPO, CHRISTMAS] });

		// The one-time event ends while Christmas still runs.
		expect(toLiveRunning(covered, at('2026-12-11T18:00:00Z'))).toEqual({
			campaign: EXPO,
			until: '2026-12-12',
			next: CHRISTMAS
		});
		// Christmas shows only until the event covers it.
		expect(toLiveRunning(covered, at('2026-12-05T18:00:00Z'))).toEqual({
			campaign: CHRISTMAS,
			until: '2026-12-09',
			next: EXPO
		});
	});
});

describe('a campaign’s days', () => {
	it('are read on the team’s clock, so a day starts at midnight Central', () => {
		expect(toLiveDay(at('2026-12-10T05:59:59Z'))).toBe('2026-12-09');
		expect(toLiveDay(at('2026-12-10T06:00:00Z'))).toBe('2026-12-10');
		expect(toLiveDay(at('2026-07-04T04:59:59Z'))).toBe('2026-07-03');
		expect(toLiveDay(at('2026-07-04T05:00:00Z'))).toBe('2026-07-04');
	});

	it('run from its first to its last, every year for a yearly one', () => {
		expect(isLiveRunning(EXPO, '2026-12-09')).toBe(false);
		expect(isLiveRunning(EXPO, '2026-12-10')).toBe(true);
		expect(isLiveRunning(EXPO, '2026-12-12')).toBe(true);
		expect(isLiveRunning(EXPO, '2027-12-11')).toBe(false);
		expect(isLiveRunning(CHRISTMAS, '2031-12-25')).toBe(true);
		expect(isLiveRunning(CHRISTMAS, '2031-12-26')).toBe(false);
	});
});

describe('whose signature a live record is', () => {
	it('names a person by their Team record id and a shared mailbox by its slug', () => {
		expect(toLiveOwner('team', '83fa2adb-ad5b-5514-9713-f380a3cc4180')).toBe(
			'team:83fa2adb-ad5b-5514-9713-f380a3cc4180'
		);
		expect(toLiveOwner('mailbox', 'project-group')).toBe('mailbox:project-group');
	});

	it('reads a name back as whose it is', () => {
		expect(toLiveOwnerParts('team:83fa2adb-ad5b-5514-9713-f380a3cc4180')).toEqual({
			kind: 'team',
			id: '83fa2adb-ad5b-5514-9713-f380a3cc4180'
		});
		expect(toLiveOwnerParts('mailbox:project-group')).toEqual({
			kind: 'mailbox',
			id: 'project-group'
		});
	});

	it('reads nothing from what is not one', () => {
		for (const name of [
			'',
			'team:',
			'crew:ann',
			'team:ann bob',
			'mailbox:a/b',
			`team:${'a'.repeat(81)}`
		]) {
			expect(toLiveOwnerParts(name)).toBeUndefined();
		}
	});
});
