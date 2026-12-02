// Email signatures (#354): what the server answers the screen, and what the screen sends back.
import type { EmailSignatureData } from '@layerd/ui';
import type { EditType } from '#lib/photo/photo.edit.js';

export type SignatureType = EmailSignatureData;

/** A shared mailbox an Admin can pick (operations@ and the like). */
export type MailboxType = { slug: string; name: string; email: string };

/**
 * A photo or banner someone can pick for their signature: what it is made from (`drive:<file id>`, `upload:<file>`
 * or a website address), its name, a small picture for the picker and, for a banner, where it takes a reader.
 */
export type ChoiceType = { source: string; label: string; preview: string; link?: string };

/** The photo a person's signature shows, as saved: what it is made from, how it is edited and where a tap takes a reader. */
export type SignaturePhotoType = { source: string; edit?: EditType; link: string };

/** One banner under a person's signature, in its place: what it is made from, how it is edited and where it goes. */
export type SignatureBannerType = { id: string; source: string; edit?: EditType; link: string };

/**
 * A photo or banner as the screen shows it: its name, a small picture for its tile (`preview`) and the big one the
 * editor opens (`original`), both of the picture as it came, its edit drawn over them.
 */
export type ShownPartType = { label: string; preview: string; original: string };

/**
 * One picture of a signature's photo or banner panel (Justin, 2026-11-28: "the same photo panel that is in the
 * project edit panels"), in its place: what it is made from and how it is edited. Its source is its id.
 */
export type PanelPictureType = { source: string; edit?: EditType };

/**
 * A panel's picture as the screen shows it: whether it is one the person uploaded, theirs to delete (the built-in
 * ones are always there), and for a banner where it takes a reader to start with.
 */
export type PanelShownType = PanelPictureType & ShownPartType & { isOwn: boolean; link?: string };

/** A shared address someone can show under their signature: the Sheet's shared mailboxes and those an Admin added. */
export type GroupEmailType = { email: string; name: string };

/**
 * A person's signature's photo, banner and group emails as the screen edits them (Justin, 2026-11-28): the photo and
 * the ONE banner it shows, each picked from its panel of pictures (`photos`, `banners`: the built-in ones and the
 * person's uploads, in their order, each with its edit), and the shared addresses shown under it (`groupEmails`), out
 * of every one there is (`groups`). `isPicked` says the photo was picked or uploaded, not the one the Sheet and the
 * defaults give. `isCompany` says the banner is the company's, shown because the signature has none of its own (#606),
 * and `company` is the company banner it can go back to: there when a signature with no pick follows it.
 */
export type SignaturePartsType = {
	photo: SignaturePhotoType & ShownPartType & { isPicked: boolean };
	banner?: SignatureBannerType & ShownPartType & { isCompany?: boolean };
	company?: { source: string; link: string } & ShownPartType;
	photos: PanelShownType[];
	banners: PanelShownType[];
	groups: GroupEmailType[];
	groupEmails: string[];
};

/**
 * What an Admin sees and changes of the Campaigns (#603, #606), sent with any signature they open: the company
 * banner, which every signature with no banner of its own shows, and the banners one can be set to (`banners`: the
 * company's in the Email Banners folder, and any uploaded for a campaign).
 */
export type CampaignPartsType = {
	company: { source: string; link: string } & ShownPartType;
	banners: ChoiceType[];
};

/**
 * What an Admin saves of the Campaigns: for now the company banner (`default`), as the banner it shows and where a
 * tap on it goes.
 */
export type CampaignSaveType = { kind: 'default'; banner: string; link: string };

/** A banner uploaded for a campaign, as a choice to pick; or why not. It joins no one's banner panel. */
export type CampaignUploadAnswerType =
	| { isAllowed: true; banner: ChoiceType }
	| { isAllowed: false; reason: string };

/**
 * One signature, with the shared mailboxes for an Admin and, for a person's, its photo and banners to edit; or why not.
 * Its photo and banner are Live pictures (#605): `shown` gives, for each live address in it, the Fixed picture that
 * address shows now, which the Preview draws while Copy copies the live address. An Admin's also carries the
 * Campaigns (`campaigns`, #606).
 */
export type SignatureAnswerType =
	| {
			isAllowed: true;
			signature: SignatureType;
			shown: Record<string, string>;
			mailboxes: MailboxType[];
			parts?: SignaturePartsType;
			campaigns?: CampaignPartsType;
	  }
	| { isAllowed: false; reason: string };

/** A banner a live record can show: its made picture's file in the store's signatures folder, and where it goes. */
export type LiveBannerType = { file: string; link: string };

/**
 * A Campaign as a live record keeps it (#603): a banner that covers the signature's own from the first of its days to
 * the last, midnight to midnight Central time. A `yearly` one repeats its month and day every year, whatever year its
 * dates were written in, and may run over New Year.
 */
export type LiveCampaignType = LiveBannerType & {
	id: string;
	kind: 'once' | 'yearly';
	/** Its first and last day, each `YYYY-MM-DD`. */
	start: string;
	end: string;
};

/**
 * What a signature's Live pictures show (#603, #605): its made photo's file, its own banner (none: it follows the
 * company banner), the company banner (`fallback`), and the Campaigns that cover it, in the order they win.
 */
export type LiveRecordType = {
	photo: string | null;
	banner: LiveBannerType | null;
	fallback: LiveBannerType | null;
	campaigns: LiveCampaignType[];
};

/** Which signature: a Team record's (by id), a shared mailbox's (by slug), or, with neither, the User's own. */
export type SignatureAskType = { person?: string; mailbox?: string };

/**
 * What is saved for a person's signature (theirs with no `person`), each part given whole, one left out stays as it
 * is: its photo and its one banner, each with its edit and link; the order and edits of its photo and banner panels;
 * its group emails. `null` goes back to what the Sheet and the defaults give. `addGroup` is an Admin's new group email,
 * offered to everyone from then on.
 */
export type SignatureSaveType = {
	person?: string;
	photo?: SignaturePhotoType | null;
	banner?: SignatureBannerType | null;
	photos?: PanelPictureType[];
	banners?: PanelPictureType[];
	groupEmails?: string[] | null;
	addGroup?: GroupEmailType;
};

/** What a signature picture is: a photo (always a circle), a banner, or one of the website's icons and logos. */
export type SignatureKindType = 'photo' | 'banner' | 'icon';

/**
 * What a signature picture is made from and what kind it is; `version` changes when the file behind the same source
 * does (a Google Drive file edited in place), and the `edit` is part of it too, so a new picture is made under a new
 * name.
 */
export type PictureSourceType = {
	source: string;
	kind: SignatureKindType;
	version?: string;
	/** How it is turned, mirrored, straightened and cut first, as the screen's editor keeps it. */
	edit?: EditType;
};
