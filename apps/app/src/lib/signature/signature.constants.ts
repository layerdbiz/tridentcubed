// Email signatures (#354): what the screen, the server and the sign-in guard share.

/**
 * Where a signature's pictures are answered, to anyone: a reader's mail app loads them signed out, for as long as the
 * email is read. Each is one file under this address, named by what it was made from.
 */
export const SIGNATURE_PICTURES = '/signature/';

/** A signature picture's file name: what it was made from, hashed, and always a PNG. */
export const SIGNATURE_PICTURE_FILE = /^[0-9a-f]{24}\.png$/;

/**
 * Where a signature's Fixed pictures are answered on the go address (#604): the icons and logos, each one version of a
 * picture that never changes, kept a year. Emails sent before it keep `SIGNATURE_PICTURES`, which still answers.
 */
export const FIXED_PICTURES = '/fixed/';

/**
 * A Fixed picture's file name, `<name>.<hash>.png`: a lowercase name for people reading the address, then the made
 * picture's own name (`SIGNATURE_PICTURE_FILE`), which is the file it answers.
 */
export const FIXED_PICTURE_FILE = /^[a-z]+\.([0-9a-f]{24}\.png)$/;

/**
 * Where a signature's Live pictures are answered on the go address (#603): `/live/<signature>/photo.png` and
 * `/live/<signature>/banner.png`, each the picture that signature shows now.
 */
export const LIVE_PICTURES = '/live/';

/** A Live picture's file name under its signature: the photo or the banner. */
export const LIVE_PICTURE_FILE = /^(photo|banner)\.png$/;

/**
 * The company banner's kind among the Campaigns (#606): what its row, and a save of it, say they are. The code calls
 * it the company banner, as the glossary does; the value stays `default`, since the rows kept already hold it and
 * dev.app reads the same database, where nothing kept is renamed.
 */
export const CAMPAIGN_COMPANY = 'default';

/** How the company banner is named among banners: the `id` of the banner a signature shows when it follows it. */
export const COMPANY_BANNER = 'company';

/**
 * How a live record, and a Campaign, name whose signature it is: `team:<Team record id>` for a person's,
 * `mailbox:<slug>` for a shared mailbox's. Built and read in one place (`toLiveOwner`, `toLiveOwnerParts`).
 */
export const LIVE_OWNER = /^(team|mailbox):([\w-]{1,80})$/;

/** A signature's name in its go addresses: its live record's id, which never changes. */
export const LIVE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Where a signature's banner link goes on the go address (#603): `/visit/<signature>`, on to the banner showing now. */
export const LIVE_VISIT = '/visit/';

/**
 * Where a banner takes a reader when it has no link of its own: one someone uploads, until they give it one, and a
 * signature's banner link on the go address when the banner showing has none, or no banner shows.
 */
export const BANNER_HOME = 'https://tridentcubed.com';

/** How long a mail app may keep a Live picture, in seconds: an hour (#579 may change it). */
export const LIVE_KEPT = 60 * 60;

/** How long Cloudflare keeps a Live picture at most, in seconds: a day, so a missed reset mends itself by the next. */
export const LIVE_KEPT_CLOUDFLARE = 24 * 60 * 60;

/** The clock a Campaign's days run on, midnight to midnight: the team's own. */
export const LIVE_CLOCK = 'America/Chicago';

/** Where the server keeps them in the file store, beside the app's own files. */
export const SIGNATURE_FOLDER = 'signatures';

/** Where it keeps the pictures people upload for their signature, untouched: never answered to anyone. */
export const UPLOAD_FOLDER = `${SIGNATURE_FOLDER}/uploads`;

/** Where the screen asks for a signature and saves a choice: its own Vercel function, since it makes pictures. */
export const SIGNATURE_API = '/api/signature';

/**
 * How big each picture is made, at most: twice the size the signature shows it at, so it stays sharp on a
 * high-density screen. A photo is a 112 px circle (a website photo already shaped keeps its 112 by 132 box), a banner
 * up to 600 px wide, and an icon or logo at most 96 px high.
 */
export const PICTURE_SIZES = {
	photo: { width: 224, height: 264 },
	banner: { width: 1200, height: 1200 },
	icon: { width: 480, height: 192 }
} as const;

/** The size of a photo's circle. */
export const CIRCLE_SIZE = PICTURE_SIZES.photo.width;

/**
 * Raised when the way a picture is made changes, so every picture is made again under a new name and emails already
 * sent keep the one they were sent with. 2: photos are circles, and every picture, icons too, is copied (#354). 3: a
 * photo not edited is cut square from its middle, as its tile on the screen shows it.
 */
export const PICTURE_VERSION = 3;

/** How wide a banner shows in a signature at most: the signature's own width, as mail apps draw it. */
export const BANNER_WIDTH = 600;

/** How many pictures a person can upload to a signature's photo or banner panel. */
export const MAX_UPLOADS = 20;

/** The longest link a photo or banner takes. */
export const MAX_LINK = 2048;

/** The picture a signature shows when no photo can be made, as the website's signatures do. */
export const COMPANY_LOGO = 'https://tridentcubed.com/branding/logo.png';

/**
 * The icons and logos of the website's signature, which every signature shows: copied once to the signature address
 * like the photos, so a reader's mail app keeps them for a year and never goes through the website's redirect.
 */
export const WEBSITE_ICONS = {
	phone: 'https://tridentcubed.com/emails/icon-phone.png',
	email: 'https://tridentcubed.com/emails/icon-email.png',
	globe: 'https://tridentcubed.com/emails/icon-globe.png',
	linkedin: 'https://tridentcubed.com/emails/icon-linkedin.png',
	facebook: 'https://tridentcubed.com/emails/icon-facebook.png',
	whatsapp: 'https://tridentcubed.com/emails/icon-whatsapp.png',
	bbb: 'https://tridentcubed.com/emails/bbb-logo.png',
	logo: 'https://tridentcubed.com/branding/logo-dark-horizontal.png'
} as const;

/** How a picture in Google Drive is named in a choice: its file id after this. */
export const DRIVE = 'drive:';

/**
 * How a person's profile picture in the app is named as a signature photo choice (Justin, 2026-11-28: "my avatar
 * that's linked with my profile"): its address in the app after this (`/start/team/...`, `/files/<id>`, or a sign-in
 * picture's).
 */
export const PROFILE = 'profile:';

/** How an uploaded picture is named in a choice: its file name in `UPLOAD_FOLDER` after this. */
export const UPLOAD = 'upload:';

/** An uploaded picture's file name: a hash of its bytes, and what it is. */
export const UPLOAD_FILE = /^[0-9a-f]{24}\.(jpg|png|webp)$/;

/** The biggest picture an upload takes; the screen shrinks a photo well under it first. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

/** The longest side the screen shrinks an uploaded picture to before it goes. */
export const UPLOAD_SIDE = 1600;

/**
 * The photo everyone starts with when the Sheet has none of their own: the Trident logo on white, from the Profile
 * Images folder in Google Drive (`profile-500x500.png`), drawn in the circle like any photo.
 */
export const DEFAULT_PHOTO = {
	file: '1IFEV95Fczh0XrG2fpG-1AG69t9wY3zXb',
	name: 'profile-500x500.png'
};

/** The banner everyone starts with when the Sheet names none: the Trident Cubed map, from the Email Banners folder. */
export const DEFAULT_BANNER = {
	file: '1UNzuLtVXhzzLeTqwVp2ad8EtHNZYchI0',
	name: 'trident-cubed-map.png',
	href: 'https://tridentcubed.com'
};

/**
 * The signature Google Sheets the website reads through Sheetari (#62): the shared addresses under each person, the
 * Google Drive photos and banners to pick from, the company's social links and the shared mailboxes. The app reads
 * them until they move into the app.
 */
export const SHEETS = {
	api: 'https://sheetari.oneezy.deno.net',
	people: '1Eauw3boJ1Gu6B78ywFuYB_bE3H1yHZyes0U0Mg9qRUs',
	social: '1BT2OPDOA-sEIF-JkyikVrB3StvsfdJNAnP4ih9bHhj4'
} as const;

/** The sheet an Admin edits those in. */
export const SHEET_EDIT_URL = `https://docs.google.com/spreadsheets/d/${SHEETS.people}/edit`;
