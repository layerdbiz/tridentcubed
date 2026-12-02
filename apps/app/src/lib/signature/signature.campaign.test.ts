// Campaigns (#606): what an Admin sees of them, the company banner and the banners one can be set to.
import { describe, expect, it } from 'vite-plus/test';
import { toCampaignBanners, toCampaignParts } from './signature.campaign';
import { DEFAULT_BANNER } from './signature.constants';
import { toCompanyBanner, toSheets } from './signature.utils';

const UPLOAD = 'upload:0123456789abcdef01234567.png';
const sheets = toSheets({
	people: [],
	mailboxes: [],
	banners: [
		{ banner: DEFAULT_BANNER.name, href: 'https://tridentcubed.com', fileId: '1Map' },
		{ banner: 'breakbulk-2026.png', href: 'https://breakbulk.example', fileId: '1Breakbulk' }
	],
	social: []
});

describe('the banners a campaign can show', () => {
	it('are every banner in the Email Banners folder', () => {
		expect(toCampaignBanners(sheets)).toEqual([
			{
				source: 'drive:1Map',
				label: 'Trident cubed map',
				preview: 'https://lh3.googleusercontent.com/d/1Map=w600',
				link: 'https://tridentcubed.com'
			},
			{
				source: 'drive:1Breakbulk',
				label: 'Breakbulk 2026',
				preview: 'https://lh3.googleusercontent.com/d/1Breakbulk=w600',
				link: 'https://breakbulk.example'
			}
		]);
	});

	it('then any in use that the folder does not hold: an upload, or a banner taken out of the folder', () => {
		const banners = toCampaignBanners(sheets, [UPLOAD, 'drive:1Breakbulk', 'drive:1Gone', UPLOAD]);

		expect(banners.slice(2)).toEqual([
			{
				source: UPLOAD,
				label: 'Uploaded banner',
				preview: '/api/signature?upload=0123456789abcdef01234567.png'
			},
			{
				source: 'drive:1Gone',
				label: 'Earlier banner',
				preview: 'https://lh3.googleusercontent.com/d/1Gone=w600'
			}
		]);
	});
});

describe('what an Admin sees of the campaigns', () => {
	it('is the company banner with its name and pictures, and the banners to pick from', () => {
		const parts = toCampaignParts(sheets, toCompanyBanner(sheets));

		expect(parts.company).toEqual({
			source: 'drive:1Map',
			link: 'https://tridentcubed.com',
			label: 'Trident cubed map',
			preview: 'https://lh3.googleusercontent.com/d/1Map=w600',
			original: 'https://lh3.googleusercontent.com/d/1Map=w1600'
		});
		expect(parts.banners).toEqual(toCampaignBanners(sheets));
	});

	it('offers the company banner itself when it is an upload', () => {
		const company = toCompanyBanner(sheets, { banner: UPLOAD, link: 'https://expo.example' });
		const parts = toCampaignParts(sheets, company);

		expect(parts.company).toMatchObject({
			source: UPLOAD,
			link: 'https://expo.example',
			label: 'Uploaded banner'
		});
		expect(parts.banners.map((each) => each.source)).toEqual([
			'drive:1Map',
			'drive:1Breakbulk',
			UPLOAD
		]);
	});
});
