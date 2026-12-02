// Campaigns (#603, #606): the plain rules of what an Admin sees and picks, tested beside. For now that is the
// company banner, the banner and link every signature shows when it has no banner of its own (`toCompanyBanner`,
// signature.utils.ts), and the banners it can be set to. The scheduled Campaigns join it here (#607).
import { UPLOAD } from './signature.constants';
import type { CampaignPartsType, ChoiceType, SignatureBannerType } from './signature.types';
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

/** What an Admin sees of the Campaigns: the company banner with its name and pictures, and the banners to pick from. */
export function toCampaignParts(
	sheets: SheetsType,
	company: SignatureBannerType
): CampaignPartsType {
	const banners = toCampaignBanners(sheets, [company.source]);
	const choice = banners.find((each) => each.source === company.source);
	return {
		company: {
			source: company.source,
			link: company.link,
			label: choice?.label ?? 'Banner',
			preview: choice?.preview ?? toOriginal(company.source, PREVIEW),
			original: toOriginal(company.source)
		},
		banners
	};
}
