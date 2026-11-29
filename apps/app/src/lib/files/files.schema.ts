// Files (glossary "File"; ADR 0004; spec #179 "Files"; #187): what the device sends when it asks for an upload
// address, and what it gets back. A file is for one column of one row (a customer's logo, a contact's photo): the
// server checks that column holds files and that the User may change that row, then hands back the app's own
// address of the file (`/files/<id>`), which is all a row ever keeps, and where to send the bytes.
import * as v from 'valibot';
import type { TableNameType } from '#lib/rows/rows.schema.js';

/**
 * The app's address of a file: what rows keep and screens show. It checks the session, then answers a picture itself or
 * hands a signed link (#481).
 */
export const FILE_PREFIX = '/files/';

/** The biggest file storage takes. A shrunk photo is far smaller (ADR 0004). */
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

export type PictureKindType = 'photo' | 'logo';

/** The longest side a new picture is kept at (ADR 0004): 1024 px, a photo's since #517 (2026-11-29) and a logo's. */
export const MAX_PICTURE_SIDE: Record<PictureKindType, number> = { photo: 1024, logo: 1024 };

// The longest side a picture the app has kept may have: photos were kept at 2048 px until #517, and those stay as they
// are, never converted or downloaded again.
const MAX_KEPT_SIDE: Record<PictureKindType, number> = { photo: 2048, logo: 1024 };

/** How well each kind of picture is kept, from 0 to 1: a photo's detail, a logo's sharp edges. */
export const QUALITY: Record<PictureKindType, number> = { photo: 0.82, logo: 0.9 };

/** The kinds of file the app knows by type, with the ending its path takes. */
export const FILE_TYPES: Record<string, string> = {
	'image/webp': 'webp',
	'image/jpeg': 'jpg',
	'image/png': 'png',
	// #188: the item list itself, attached to the Items panel as it came.
	'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
	'application/vnd.ms-excel': 'xls',
	'text/csv': 'csv',
	'application/pdf': 'pdf',
	// #327: a video attached to a photo group, kept as it came for now (making it smaller is #307's).
	'video/mp4': 'mp4',
	'video/quicktime': 'mov',
	'video/webm': 'webm'
};

/**
 * What an attachment of a photo group is (#327; glossary "Attachment"): a photo, a PDF whose pages print in the
 * group's layout, or a video that prints as its thumbnail.
 */
export type AttachmentKindType = 'photo' | 'pdf' | 'video';

/**
 * The icon that says what kind of attachment it is, on its tile in the edit panel and on its spot on the Preview, so
 * a photo, a PDF and a video are told apart at a glance (#327; Justin, 2026-11-25).
 */
export const ATTACHMENT_ICONS: Record<AttachmentKindType, string> = {
	photo: 'icon-[mdi--image]',
	// #349: the PDF document icon people know, not a box with the letters "PDF" (Justin, 2026-11-25).
	pdf: 'icon-[mdi--file-pdf]',
	video: 'icon-[mdi--video]'
};

/** What each kind of attachment is called, beside its icon or starting a sentence. */
export const ATTACHMENT_NAMES: Record<AttachmentKindType, string> = {
	photo: 'Photo',
	pdf: 'PDF',
	video: 'Video'
};

/** What each kind of attachment is called inside a sentence: "Delete video?", "2 photos, 1 PDF". */
export const ATTACHMENT_NOUNS: Record<AttachmentKindType, string> = {
	photo: 'photo',
	pdf: 'PDF',
	video: 'video'
};

// The PDFs and videos a photo group takes, by the ending a file's name may have, for a browser that hands one over
// with no type.
const ATTACHMENT_ENDINGS: Record<string, string> = {
	pdf: 'application/pdf',
	mp4: 'video/mp4',
	m4v: 'video/mp4',
	mov: 'video/quicktime',
	webm: 'video/webm'
};

/** The types a photo group's PDF or video may be kept as (`photo.source`). */
export const ATTACHMENT_TYPES = [...new Set(Object.values(ATTACHMENT_ENDINGS))];

/** A PDF's or a video's type: the browser's when it is one the app keeps, else its name's, else empty. */
export function toAttachmentType(file: { name: string; type: string }) {
	const type = file.type.split(';')[0].trim().toLowerCase();
	if (ATTACHMENT_TYPES.includes(type)) return type;
	if (type.startsWith('video/')) return '';
	const ending = file.name.includes('.') ? (file.name.split('.').pop()?.toLowerCase() ?? '') : '';
	return ATTACHMENT_ENDINGS[ending] ?? '';
}

/** What a picked or dropped file becomes in a photo group: a photo, a PDF, a video, or nothing it takes (''). */
export function toAttachmentKind(file: { name: string; type: string }): AttachmentKindType | '' {
	if (toPictureType(file).startsWith('image/')) return 'photo';
	const type = toAttachmentType(file);
	if (type === 'application/pdf') return 'pdf';
	return type.startsWith('video/') ? 'video' : '';
}

/**
 * Pictures a device may not be able to read (HEIC in Chrome on Windows and Android, TIFF), with the ending the
 * untouched file's path takes: such a picture is sent untouched and the server converts it to WebP, every metadata
 * field copied (ADR 0004, #294). Camera RAW is not among them yet.
 */
export const CONVERTIBLE_TYPES: Record<string, string> = {
	'image/heic': 'heic',
	'image/heif': 'heif',
	'image/avif': 'avif',
	'image/tiff': 'tif'
};

/** Whether every browser shows a picture of this type as it is (a WebP, JPEG or PNG). */
export function isShownType(type: string) {
	return type.startsWith('image/') && Object.hasOwn(FILE_TYPES, type);
}

/** Whether the server converts a picture of this type before anyone sees it. */
export function isConvertibleType(type: string) {
	return Object.hasOwn(CONVERTIBLE_TYPES, type);
}

/**
 * Whether a stored picture still needs converting on the server: a type a browser may not show, or a picture bigger
 * than the app keeps (a photo sent untouched because its copy fell short, #292).
 */
export function isToConvert(
	picture: { type: string; width?: number | null; height?: number | null },
	kind: PictureKindType
) {
	if (isConvertibleType(picture.type)) return true;
	if (!picture.type.startsWith('image/')) return false;
	return Math.max(picture.width ?? 0, picture.height ?? 0) > MAX_PICTURE_SIDE[kind];
}

/**
 * Whether a stored picture is done, as the app keeps it: a type every browser shows, no bigger than the app has ever
 * kept, so a photo kept at 2048 px before #517 still counts.
 */
export function isKeptPicture(
	picture: { type: string; width?: number | null; height?: number | null },
	kind: PictureKindType
) {
	return (
		isShownType(picture.type) &&
		Math.max(picture.width ?? 0, picture.height ?? 0) <= MAX_KEPT_SIDE[kind]
	);
}

/** What the User reads about a picture neither the device nor the server can read (camera RAW, a broken file). */
export const UNREADABLE = 'This picture could not be read. Save it as a JPEG and add it again.';

/** A picture the app turns down for a reason of its own, which the User reads in its place (not a lost connection). */
export class PictureError extends Error {}

// The picture types by the ending a file's name may have, for a browser that hands a file over with no type.
const PICTURE_ENDINGS: Record<string, string> = {
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg',
	png: 'image/png',
	webp: 'image/webp',
	heic: 'image/heic',
	heif: 'image/heif',
	avif: 'image/avif',
	tif: 'image/tiff',
	tiff: 'image/tiff',
	// Camera RAW, known by name so the User is told it cannot be read rather than see it left out.
	dng: 'image/x-adobe-dng',
	cr2: 'image/x-canon-cr2',
	cr3: 'image/x-canon-cr3',
	nef: 'image/x-nikon-nef',
	arw: 'image/x-sony-arw',
	orf: 'image/x-olympus-orf',
	rw2: 'image/x-panasonic-rw2',
	raf: 'image/x-fuji-raf'
};

/** A picture's type: the browser's, else its name's (a HEIC dropped on Windows can come with none), else empty. */
export function toPictureType(file: { name: string; type: string }) {
	const type = file.type.split(';')[0].trim().toLowerCase();
	if (type && type !== ANY_TYPE) return type;
	const ending = file.name.includes('.') ? (file.name.split('.').pop()?.toLowerCase() ?? '') : '';
	return PICTURE_ENDINGS[ending] ?? '';
}

/** The file as it came, said to be of this type. */
export function toTyped(file: File, type: string): Blob {
	return type === file.type ? file : new Blob([file], { type });
}

/** The kinds of file that are not pictures and that the app knows by name: kept as they came. */
export const DOCUMENT_TYPES = Object.keys(FILE_TYPES).filter((type) => !type.startsWith('image/'));

/** What a file is kept as when neither the browser nor its name says what it is (#233). */
export const ANY_TYPE = 'application/octet-stream';

/**
 * The one private Storage bucket, as it must be made in Supabase (#194): the source of truth for its name and its
 * size limit. It takes any kind of file (#233: Attach File takes whatever the item list came as), so `null`, which
 * is how Storage says "any". Which column takes which kind is the upload check's to say (`isTypeAllowed`): every
 * address a device sends bytes to was handed out by that check.
 */
export const STORAGE_BUCKET = {
	name: 'files',
	isPublic: false,
	fileSizeLimit: MAX_FILE_BYTES,
	allowedMimeTypes: null
} as const;

/** The columns that take any file, not only a picture: an item attachment (#188, #233). */
const DOCUMENT_COLUMNS = ['item_attachment/file'];
/** The column that takes a photo group's PDF or video (#327); its picture goes in `photo/file`. */
const ATTACHMENT_COLUMNS = ['photo/source'];

// A type as browsers write one: letters, digits and a few marks either side of one slash (its length is the upload
// request's to cap). It goes into a header of the upload, so nothing else is let through.
const TYPE = /^[\w.+-]+\/[\w.+-]+$/;

/**
 * Whether a file of this type may be kept for this table and column: a picture column takes the pictures the app
 * shows, and the ones the server converts first (#294).
 */
export function isTypeAllowed(type: string, table: string, column: string) {
	if (DOCUMENT_COLUMNS.includes(`${table}/${column}`)) return TYPE.test(type);
	if (ATTACHMENT_COLUMNS.includes(`${table}/${column}`)) return ATTACHMENT_TYPES.includes(type);
	if (isConvertibleType(type)) return true;
	return Object.hasOwn(FILE_TYPES, type) && !DOCUMENT_TYPES.includes(type);
}

/** A document's type from its name, for a browser that hands it over with none (a CSV on some systems). */
export function toDocumentType(name: string) {
	const ending = name.split('.').pop()?.toLowerCase() ?? '';
	return DOCUMENT_TYPES.find((type) => FILE_TYPES[type] === ending) ?? ANY_TYPE;
}

/** The ending a file's path takes in storage: its type's, else its own name's when that is a plain one, else `bin`. */
export function toEnding(type: string, name: string) {
	if (Object.hasOwn(FILE_TYPES, type)) return FILE_TYPES[type];
	if (isConvertibleType(type)) return CONVERTIBLE_TYPES[type];
	const ending = name.includes('.') ? (name.split('.').pop()?.toLowerCase() ?? '') : '';
	return /^[a-z0-9]{1,12}$/.test(ending) ? ending : 'bin';
}

/**
 * Where the time and place came from: the photo's own metadata, the device at that moment, the photo's time with the
 * device's place (a photo just taken that came without its place), or nowhere.
 */
export const TAKEN_FROM = ['file', 'device', 'file-device', ''] as const;

export type TakenFromType = (typeof TAKEN_FROM)[number];

export type TakenType = {
	from: TakenFromType;
	/** When it was taken, as an ISO time. */
	at?: string;
	latitude?: number;
	longitude?: number;
};

/**
 * What a file is for: the table, the column and (for a row already made) the row. A row inside a project not saved
 * yet (a photo, #189) names its project, so a Sent project refuses the upload before the bytes are sent.
 */
export type FileTargetType = {
	table: TableNameType;
	column: string;
	id?: string;
	projectId?: string;
};

/**
 * The original's full field list, kept on a photo's File row (Justin, 2026-11-24, on #281): what ExifReader reads
 * of it, group by group, so a field the stored copy has no slot for is never lost (`toFieldList`).
 */
export type FieldListType = Record<string, unknown>;

/** The longest field list kept, written out as JSON. A phone photo's is a few KB to a few hundred. */
export const MAX_FIELD_LIST_CHARACTERS = 1024 * 1024;

/** The longest single text a field list keeps; anything longer is a picture or a blob, noted by its length. */
const MAX_TEXT_CHARACTERS = 64 * 1024;

/** A list of bytes at least this long is kept as base64, a third longer than the bytes rather than four times. */
const MIN_BASE64_BYTES = 1024;

// A character a Postgres JSON value cannot hold: the zero character, or half of a surrogate pair.
const UNSTORABLE = /\0|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;

function toCodes(text: string) {
	return Array.from({ length: text.length }, (_, at) => text.charCodeAt(at));
}

function isByteList(value: unknown[]) {
	return value.every(
		(item) => Number.isInteger(item) && (item as number) >= 0 && (item as number) <= 255
	);
}

function toBase64(bytes: ArrayLike<number>) {
	return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
}

/**
 * A value as a Postgres JSON column keeps it, every field of it: a text with a character Postgres refuses as its
 * character codes (`{ codes }`), a very long text by its length (`{ characters }`), a long list of bytes as base64
 * (`{ base64 }`), raw bytes (a picture inside the metadata) by their size (`{ bytes }`), and nothing that is not
 * plain data. Run on the device for the field list, and on the server again before it is written.
 */
export function toStorableJson(value: unknown): unknown {
	if (typeof value === 'string') {
		if (value.length > MAX_TEXT_CHARACTERS) return { characters: value.length };
		return UNSTORABLE.test(value) ? { codes: toCodes(value) } : value;
	}
	if (typeof value === 'number') return Number.isFinite(value) ? value : null;
	if (typeof value === 'boolean' || value === null) return value;
	if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) return { bytes: value.byteLength };
	if (Array.isArray(value)) {
		if (value.length >= MIN_BASE64_BYTES && isByteList(value)) return { base64: toBase64(value) };
		return value.map((item) => toStorableJson(item) ?? null);
	}
	if (typeof value !== 'object') return undefined;
	const object = value as Record<string, unknown>;
	const isPicture = object.image instanceof ArrayBuffer || ArrayBuffer.isView(object.image);
	const kept: Record<string, unknown> = {};
	for (const [key, item] of Object.entries(object)) {
		// A picture's base64 is its bytes again.
		if (isPicture && key === 'base64') continue;
		const storable = toStorableJson(item);
		if (storable === undefined) continue;
		kept[UNSTORABLE.test(key) ? `codes:${toCodes(key).join(',')}` : key] = storable;
	}
	return kept;
}

/** Whether a field list is no longer than the limit once written out as it is kept. */
export function isFieldListKept(list: FieldListType) {
	return (JSON.stringify(toStorableJson(list)) ?? '').length <= MAX_FIELD_LIST_CHARACTERS;
}

/**
 * Whether every metadata field of the original came across into the file the app keeps (#343): all of them (a copy
 * read back and checked, or the original kept as it came), some (a copy that could not carry every field, the
 * untouched original kept beside it), none, or not known ('': a file kept before #343, or one still to convert).
 */
export const CARRIED = ['all', 'some', 'none', ''] as const;

export type CarriedType = (typeof CARRIED)[number];

/** A file's type, size and pixel size, as the original arrived or as it was saved (#343); what is unknown is left out. */
export type FileFactsType = { type: string; size?: number; width?: number; height?: number };

/**
 * What the photo pop-up's Details show of an attachment's file (#343), and what the type on its tile reads (#349):
 * the original the User picked beside the file the app keeps, and whether its metadata came across.
 */
export type FileDetailsType = {
	/** The name it was picked with. */
	name: string;
	original: FileFactsType;
	saved: FileFactsType;
	carried: CarriedType;
	/** The original's full field list is kept with it (#292). */
	hasFieldList: boolean;
	/** The untouched original is still in storage beside the copy (#294). */
	isOriginalKept: boolean;
	/** When and where it was taken, and whether the photo or the phone said so (ADR 0004). */
	taken: TakenType;
};

// Types as people say them, where the part after the slash is not it already (#349).
const TYPE_LABELS: Record<string, string> = {
	'image/jpeg': 'JPEG',
	'image/webp': 'WebP',
	'image/svg+xml': 'SVG',
	'video/quicktime': 'MOV',
	'video/webm': 'WebM',
	'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'XLSX',
	'application/vnd.ms-excel': 'XLS',
	[ANY_TYPE]: 'File'
};

/** A file's type the way people say it (#349): HEIC, JPEG, PNG, WebP, SVG, PDF, MP4; nothing for no type. */
export function toTypeLabel(type: string) {
	if (!type) return '';
	if (Object.hasOwn(TYPE_LABELS, type)) return TYPE_LABELS[type];
	const kind = type.split('/').pop() ?? '';
	return /^[a-z0-9]+$/i.test(kind) ? kind.toUpperCase() : 'File';
}

/** A size in bytes the way people read it: 980 B, 1.5 KB, 612 KB, 3.2 MB; nothing when it is unknown. */
export function toSizeLabel(bytes: number | undefined) {
	if (bytes === undefined) return '';
	if (bytes < 1024) return `${bytes} B`;
	const kb = bytes / 1024;
	if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
	return `${(kb / 1024).toFixed(1)} MB`;
}

/**
 * How much smaller the saved file is than the original, as a whole percent (#343; below 0 when it grew); nothing
 * when either size is unknown.
 */
export function toSmallerPercent(original: { size?: number }, saved: { size?: number }) {
	if (!original.size || saved.size === undefined) return undefined;
	return Math.round(100 * (1 - saved.size / original.size));
}

/** Whether the metadata came across, in words (#343). Every field of "nothing" is the original having none. */
export function toCarriedLabel(carried: CarriedType, hasFieldList: boolean) {
	if (carried === 'all') return hasFieldList ? 'Every field came across' : 'The original had none';
	if (carried === 'some') return 'Some fields came across';
	if (carried === 'none') return 'None came across';
	return 'Not recorded';
}

/**
 * The original's facts as the File row holds them (#343); for a file kept before they were recorded, its type from
 * the name it was picked with when that names a picture, else the type it was kept as.
 */
export function toOriginalFacts(file: { name: string; type: string; original?: FileFactsType }) {
	if (file.original) return file.original;
	return { type: toPictureType({ name: file.name, type: '' }) || file.type };
}

/** One group of the original's metadata fields as people read it (#343): EXIF, GPS, XMP, and each field's words. */
export type FieldGroupType = { name: string; fields: Array<{ name: string; value: string }> };

// The groups' usual names, in the order a person looks for them: when and how (EXIF), where (GPS), then the rest.
const FIELD_GROUPS: Record<string, string> = {
	exif: 'EXIF',
	gps: 'GPS',
	xmp: 'XMP',
	iptc: 'IPTC',
	makerNotes: 'Maker notes',
	composite: 'Composite',
	file: 'File',
	jfif: 'JFIF',
	png: 'PNG',
	pngFile: 'PNG file',
	pngText: 'PNG text',
	riff: 'RIFF',
	gif: 'GIF',
	mpf: 'MPF',
	photoshop: 'Photoshop',
	icc: 'Colour profile (ICC)',
	Thumbnail: 'Thumbnail',
	Images: 'Images'
};

// A base64 text's length in bytes.
function toBase64Bytes(text: string) {
	return Math.floor((text.length * 3) / 4) - (text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0);
}

// What one field says, in words: its description, else its value, with the forms the field list keeps a long or
// unusual value in (`toStorableJson`) said plainly.
function toFieldWords(item: unknown): string {
	if (item === null || item === undefined) return '';
	if (typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean')
		return String(item);
	if (Array.isArray(item)) return item.map(toFieldWords).join(', ');
	if (typeof item !== 'object') return '';
	const field = item as Record<string, unknown>;
	if (typeof field.description === 'string' || typeof field.description === 'number') {
		return String(field.description);
	}
	if ('value' in field) return toFieldWords(field.value);
	if (Array.isArray(field.codes))
		return String.fromCharCode(...(field.codes as number[])).replace(/\0+$/, '');
	if (typeof field.base64 === 'string') return `Binary data, ${toBase64Bytes(field.base64)} bytes`;
	if (typeof field.characters === 'number') return `Text, ${field.characters} characters`;
	if (typeof field.bytes === 'number') return `Picture, ${field.bytes} bytes`;
	return JSON.stringify(item);
}

/**
 * Every metadata field of the original, grouped and in words (#343; the field list kept by #292): what the photo
 * pop-up's Details list, EXIF and GPS first.
 */
export function toFieldGroups(list: FieldListType | undefined): FieldGroupType[] {
	if (!list) return [];
	const order = Object.keys(FIELD_GROUPS);
	const keys = Object.keys(list).sort((a, b) => {
		const [at, bt] = [order.indexOf(a), order.indexOf(b)];
		return (at < 0 ? order.length : at) - (bt < 0 ? order.length : bt);
	});
	const groups: FieldGroupType[] = [];
	for (const key of keys) {
		const group = list[key];
		if (!group || typeof group !== 'object' || Array.isArray(group)) continue;
		// XMP's `_raw` is its whole packet as one text, every field of which is listed on its own already.
		const fields = Object.entries(group as Record<string, unknown>)
			.filter(([name]) => name !== '_raw')
			.map(([name, item]) => ({ name, value: toFieldWords(item) }));
		if (fields.length) groups.push({ name: FIELD_GROUPS[key] ?? key, fields });
	}
	return groups;
}

/** The fields written out as plain text, a group to a paragraph, to copy and paste. */
export function toFieldText(groups: FieldGroupType[]) {
	return groups
		.map((group) =>
			[group.name, ...group.fields.map((field) => `${field.name}: ${field.value}`)].join('\n')
		)
		.join('\n\n');
}

/** Where a photo's time and place came from, in words; nothing when nobody said. */
export function toTakenFromLabel(from: TakenFromType) {
	if (from === 'file') return 'Read from the photo';
	if (from === 'device') return 'From the phone when it was added';
	if (from === 'file-device') return 'Time from the photo, place from the phone';
	return '';
}

/**
 * Whether the phone blanked the photo's place before handing it over: its GPS fields are still there, every number
 * in them 0/0. Android does this to a photo it gives a browser (Justin's Pixel in Chrome, 2026-11-26).
 */
export function isPlaceRemoved(list: FieldListType | null | undefined) {
	const exif = list?.exif as Record<string, { value?: unknown } | undefined> | undefined;
	const latitude = exif?.GPSLatitude?.value;
	return (
		Array.isArray(latitude) &&
		latitude.length > 0 &&
		latitude.every((part) => Array.isArray(part) && part[1] === 0)
	);
}

/** Where it was taken, as latitude and longitude to five places (about a metre); nothing without both. */
export function toPlaceLabel(taken: TakenType) {
	const { latitude, longitude } = taken;
	if (latitude === undefined || longitude === undefined) return '';
	return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
}

/** A map of where it was taken, to open in a new tab; nothing without both latitude and longitude. */
export function toMapLink(taken: TakenType) {
	const { latitude, longitude } = taken;
	if (latitude === undefined || longitude === undefined) return '';
	return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
}

const UUID = v.pipe(v.string(), v.uuid());

export const UPLOAD_REQUEST = v.object({
	for: v.object({
		table: v.pipe(v.string(), v.maxLength(64)),
		column: v.pipe(v.string(), v.maxLength(64)),
		id: v.optional(UUID),
		projectId: v.optional(UUID)
	}),
	name: v.pipe(v.string(), v.maxLength(300)),
	type: v.pipe(v.string(), v.maxLength(100)),
	size: v.pipe(v.number(), v.integer(), v.minValue(0)),
	width: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0))),
	height: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0))),
	taken: v.object({
		from: v.picklist(TAKEN_FROM),
		at: v.optional(v.pipe(v.string(), v.isoTimestamp())),
		latitude: v.optional(v.pipe(v.number(), v.minValue(-90), v.maxValue(90))),
		longitude: v.optional(v.pipe(v.number(), v.minValue(-180), v.maxValue(180)))
	}),
	metadata: v.optional(
		v.pipe(
			v.record(v.string(), v.unknown()),
			v.check(isFieldListKept, 'The photo’s field list is too long to keep.')
		)
	),
	/** #343: the file the User picked, when what is sent is a copy of it; else the file sent is the original. */
	original: v.optional(
		v.object({
			type: v.pipe(v.string(), v.maxLength(100)),
			size: v.pipe(v.number(), v.integer(), v.minValue(0)),
			width: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0))),
			height: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0)))
		})
	),
	/** #343: whether the copy holds every metadata field of the original; nothing when the server is to say. */
	carried: v.optional(v.picklist(CARRIED))
});

export type UploadRequestType = v.InferOutput<typeof UPLOAD_REQUEST>;

/** Where the device sends the bytes: one PUT of the file itself, with these headers. */
export type UploadTargetType = { method: 'PUT'; url: string; headers: Record<string, string> };

export type UploadAnswerType =
	| { isAllowed: true; id: string; address: string; upload: UploadTargetType }
	| { isAllowed: false; reason: string };

/** Where a device asks the server to convert a picture it sent untouched (#294): a route of its own, given time. */
export const CONVERT_PATH = '/api/convert';

/** Which file to convert: the server reads what kind of picture it is from the column it is for. */
export const CONVERT_REQUEST = v.object({ id: UUID });

export type ConvertRequestType = v.InferOutput<typeof CONVERT_REQUEST>;

/** The server's answer once the picture is ready to show, or why it is not. */
export type ConvertAnswerType = { isDone: true } | { isDone: false; reason: string };

/** The app's address of the file with this id. */
export function toFileAddress(id: string) {
	return `${FILE_PREFIX}${id}`;
}

/** The id of the file at this app address (#343); nothing for a starting file, a `blob:` preview or nothing. */
export function toFileId(address: string) {
	if (!isFileAddress(address)) return '';
	const id = address.slice(FILE_PREFIX.length);
	return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : '';
}

/** Whether a picture's value is a file in storage (not a starting file, a data URL or nothing). */
export function isFileAddress(value: string) {
	return value.startsWith(FILE_PREFIX);
}

/**
 * How a report's picture loads (#190, review fixes): a file in storage is fetched with CORS, so the preview may draw
 * it on a canvas to shrink it before the PDF export, whether the app's address answers it itself (#481) or sends it on
 * to a signed link on Supabase Storage's own address (which allows any origin). Anything else loads as usual.
 */
export function toCrossOrigin(address: string) {
	return isFileAddress(address) ? ('anonymous' as const) : undefined;
}
