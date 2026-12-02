// Signature pictures (#354): how every picture an email signature shows is made. A pasted signature keeps each
// picture as a web address that every reader's mail app loads, signed out, so each one, the website's icons and logos
// too, is copied once into the file store as a small PNG at twice the size it shows, named by a hash of what it was
// made from and how: a name never changes, and a new photo gets a new name. A photo is always a circle (Justin,
// 2026-11-27: "it should always be a circle"), except a website signature photo already drawn in its circle. A
// picture that cannot be read or made is left out. A person's signature (signature.ts) and the company banner
// (campaign.ts) both make their pictures here, and keep the pictures people upload for them. Loaded only by
// /api/signature, its own Vercel function, because of sharp.
import { createHash } from 'node:crypto';
import sharp, { type OutputInfo, type Sharp } from 'sharp';
import {
	cleanEdit,
	type EditType,
	frameOf,
	hasEdit,
	keptAspectOf,
	tiltCover
} from '#lib/photo/photo.edit.js';
import {
	CIRCLE_SIZE,
	MAX_UPLOAD_BYTES,
	PICTURE_SIZES,
	PICTURE_VERSION,
	PROFILE,
	SIGNATURE_FOLDER,
	UPLOAD,
	UPLOAD_FILE,
	UPLOAD_FOLDER
} from '#lib/signature/signature.constants.js';
import type { PictureSourceType, SignatureKindType } from '#lib/signature/signature.types.js';
import { type MadePictureType, toFetchAddress } from '#lib/signature/signature.utils.js';
import { toStartFile } from '#lib/start/files.server.js';
import type { GoSettingsType } from './settings';
import type { FileStoreType } from './store';

/**
 * What reading a signature needs from its request: where the app is, the go address its go addresses are built on
 * with Cloudflare's reset settings (`settings.go`; unset, they are built on the app's own `origin` and nothing is
 * reset), a way to fetch, and a way to read one of the app's own files (`/files/<id>`) as the person asking, for a
 * profile picture picked as the photo.
 */
export type SignatureRequestType = {
	origin: string;
	go?: GoSettingsType;
	fetch: typeof fetch;
	readFile?: (id: string) => Promise<Uint8Array | undefined>;
};

/** Where a signature's go addresses are built: the go address, else the app's own. */
export function toGoOrigin(request: SignatureRequestType) {
	return request.go?.origin ?? request.origin;
}

const FETCH_TIMEOUT_MS = 8000;

/** A signature picture's file name: a hash of what it is made from and how, so it is never written twice. */
export function toPictureName(picture: PictureSourceType) {
	const edit = picture.edit && hasEdit(picture.edit) ? JSON.stringify(cleanEdit(picture.edit)) : '';
	const made = `${PICTURE_VERSION}\n${picture.kind}\n${picture.source}\n${picture.version ?? ''}\n${edit}`;
	return `${createHash('sha256').update(made).digest('hex').slice(0, 24)}.png`;
}

// Whether a picture is already drawn in a shape of its own: its four corners see through, as a website signature
// photo's do around its circle. A photo with a background is drawn in the circle.
async function isShaped(bytes: Uint8Array) {
	const { data, info } = await sharp(bytes)
		.rotate()
		.ensureAlpha()
		.resize(8, 8, { fit: 'fill' })
		.raw()
		.toBuffer({ resolveWithObject: true });
	const corners = [0, info.width - 1, (info.height - 1) * info.width, info.height * info.width - 1];
	return corners.every((pixel) => data[pixel * info.channels + 3] < 32);
}

// A photo or banner keeps 256 colours: a quarter of the bytes, and it looks the same at the size a signature shows it.
const PALETTE = { palette: true, quality: 90, effort: 10, compressionLevel: 9 } as const;

// A photo in the circle: cut square from its middle, as its tile on the screen shows it, then everything outside the
// circle cleared.
async function makeCircle(bytes: Uint8Array | Buffer) {
	const size = CIRCLE_SIZE;
	const mask = Buffer.from(
		`<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}"/></svg>`
	);
	const square = await sharp(bytes)
		.rotate()
		.resize(size, size, { fit: 'cover', position: 'centre' })
		.ensureAlpha()
		.toBuffer();
	return sharp(square)
		.composite([{ input: mask, blend: 'dest-in' }])
		.png(PALETTE)
		.toBuffer();
}

type RawType = { data: Buffer; info: OutputInfo };

function toRaw(image: Sharp): Promise<RawType> {
	return image.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
}

function fromRaw({ data, info }: RawType) {
	return sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } });
}

function clamp(value: number, low: number, high: number) {
	return Math.min(high, Math.max(low, value));
}

// The part of a picture inside a box, the box kept inside the picture and at least a pixel.
function toBox(picture: OutputInfo, left: number, top: number, width: number, height: number) {
	const w = clamp(Math.round(width), 1, picture.width);
	const h = clamp(Math.round(height), 1, picture.height);
	return {
		left: clamp(Math.round(left), 0, picture.width - w),
		top: clamp(Math.round(top), 0, picture.height - h),
		width: w,
		height: h
	};
}

/**
 * A picture as the screen's editor leaves it (photo.edit.ts, drawn by photo-picture.svelte): turned to the left a quarter at a
 * time, then mirrored, then straightened clockwise about its frame's middle and grown so the frame stays covered, then
 * cut to its frame. `kept` is the shape the frame keeps when the edit picks none (a photo's circle is square). The
 * picture comes back as it is cut, at its own pixels; nothing is made larger.
 */
export async function editPicture(bytes: Uint8Array | Buffer, edit: EditType, kept?: number) {
	let picture = await toRaw(sharp(bytes).rotate());
	const aspect = picture.info.width / picture.info.height;
	const turns = (((edit.turns ?? 0) % 4) + 4) % 4;
	if (turns) picture = await toRaw(fromRaw(picture).rotate(360 - 90 * turns));
	if (edit.isFlipped) picture = await toRaw(fromRaw(picture).flop());
	const frame = frameOf(edit, aspect, keptAspectOf(edit, aspect, kept));
	const { width, height } = picture.info;
	const frameWidth = frame.w * width;
	const frameHeight = frame.h * height;
	const middleX = (frame.x + frame.w / 2) * width;
	const middleY = (frame.y + frame.h / 2) * height;
	const tilt = clamp(edit.tilt ?? 0, -45, 45);
	if (!tilt) {
		const box = toBox(picture.info, frame.x * width, frame.y * height, frameWidth, frameHeight);
		return fromRaw(picture).extract(box).png().toBuffer();
	}
	// Turned the whole picture about its middle, the frame's middle goes with it; the frame then cuts a part as many
	// times smaller as the picture grew, which is the same as growing the picture under it.
	const turned = await toRaw(
		fromRaw(picture).rotate(tilt, { background: { r: 255, g: 255, b: 255, alpha: 0 } })
	);
	const angle = (tilt * Math.PI) / 180;
	const dx = middleX - width / 2;
	const dy = middleY - height / 2;
	const x = turned.info.width / 2 + dx * Math.cos(angle) - dy * Math.sin(angle);
	const y = turned.info.height / 2 + dx * Math.sin(angle) + dy * Math.cos(angle);
	const grow = tiltCover(tilt, frameWidth / frameHeight);
	const cutWidth = frameWidth / grow;
	const cutHeight = frameHeight / grow;
	const box = toBox(turned.info, x - cutWidth / 2, y - cutHeight / 2, cutWidth, cutHeight);
	return fromRaw(turned).extract(box).png().toBuffer();
}

/**
 * The signature picture made from `bytes`, as a PNG at twice its shown size: a photo in its circle, a banner, or an
 * icon or logo as it is. An `edit` from the screen's editor is made first; a photo's frame keeps square unless the
 * edit picks another shape.
 */
export async function makePicture(
	bytes: Uint8Array | Buffer,
	kind: SignatureKindType,
	edit?: EditType
) {
	const isEdited = Boolean(edit && hasEdit(edit) && kind !== 'icon');
	const source =
		isEdited && edit ? await editPicture(bytes, edit, kind === 'photo' ? 1 : undefined) : bytes;
	if (kind === 'photo' && (isEdited || !(await isShaped(source)))) {
		return new Uint8Array(await makeCircle(source));
	}
	const { width, height } = PICTURE_SIZES[kind];
	const sized = sharp(source)
		.rotate()
		.resize({ width, height, fit: 'inside', withoutEnlargement: true });
	const png = kind === 'icon' ? sized.png({ compressionLevel: 9 }) : sized.png(PALETTE);
	return new Uint8Array(await png.toBuffer());
}

/** A PNG's size, read from its header; none for what is not a PNG. */
export function toPngSize(bytes: Uint8Array) {
	const isPng = bytes.length > 24 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[12] === 0x49;
	if (!isPng) return undefined;
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	return { width: view.getUint32(16), height: view.getUint32(20) };
}

// A profile picture's bytes: one of the app's own files as the person asking, a starting file as the build named it,
// a sign-in picture from its address.
async function readProfile(address: string, request: SignatureRequestType) {
	const file = address.match(/^\/files\/([0-9a-f-]{36})$/)?.[1];
	if (file) return request.readFile?.(file);
	if (address.startsWith('/start/')) {
		const url = toStartFile(address);
		if (!url) return undefined;
		const response = await request.fetch(new URL(url, request.origin), {
			signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
		});
		return response.ok ? new Uint8Array(await response.arrayBuffer()) : undefined;
	}
	return undefined;
}

// The bytes of a picture a signature shows: an upload from the file store, anything else from its address.
async function readSource(store: FileStoreType, source: string, request: SignatureRequestType) {
	if (source.startsWith(UPLOAD)) {
		const file = source.slice(UPLOAD.length);
		return UPLOAD_FILE.test(file) ? store.read(`${UPLOAD_FOLDER}/${file}`) : undefined;
	}
	if (source.startsWith(PROFILE)) {
		const address = source.slice(PROFILE.length);
		if (!address.startsWith('https:')) return readProfile(address, request);
		source = address;
	}
	const url = new URL(toFetchAddress(source), request.origin);
	if (url.protocol !== 'https:' && url.origin !== request.origin) return undefined;
	const response = await request.fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
	return response.ok ? new Uint8Array(await response.arrayBuffer()) : undefined;
}

// The pictures this copy of the server has made or found, with their sizes, so a signature opened again reads nothing
// to know them.
const made = new Map<string, { width: number; height: number }>();

/**
 * A picture a signature shows, made into the file store the first time it is asked for: its file there and its size.
 * Nothing when it cannot be read or made.
 */
export async function toMadePicture(
	store: FileStoreType,
	picture: PictureSourceType | undefined,
	request: SignatureRequestType
): Promise<MadePictureType | undefined> {
	if (!picture?.source) return undefined;
	const name = toPictureName(picture);
	const path = `${SIGNATURE_FOLDER}/${name}`;
	const known = made.get(path);
	if (known) return { file: name, ...known };
	const kept = await store.read(path).catch(() => undefined);
	const keptSize = kept && toPngSize(kept);
	if (keptSize) {
		made.set(path, keptSize);
		return { file: name, ...keptSize };
	}
	try {
		const bytes = await readSource(store, picture.source, request);
		if (!bytes) return undefined;
		const png = await makePicture(bytes, picture.kind, picture.edit);
		await store.write(path, png, 'image/png');
		const size = toPngSize(png) ?? { width: 0, height: 0 };
		made.set(path, size);
		return { file: name, ...size };
	} catch {
		return undefined;
	}
}

/** The picture types an upload takes: what every browser draws and the screen sends. */
export const UPLOAD_TYPES: Record<string, string> = {
	'image/jpeg': 'jpg',
	'image/png': 'png',
	'image/webp': 'webp'
};

/**
 * Keeps a picture uploaded for a signature, as a photo or a banner: the file as it came, in the file store's uploads
 * folder under a hash of its bytes, and its signature picture made at once, so one that cannot be read is refused
 * here. Answers how a choice names it (`upload:<file>`).
 */
export async function keepUpload(
	store: FileStoreType,
	upload: { kind: 'photo' | 'banner'; type: string; bytes: Uint8Array }
): Promise<{ isAllowed: true; source: string } | { isAllowed: false; reason: string }> {
	const ending = UPLOAD_TYPES[upload.type];
	if (!ending) return { isAllowed: false, reason: 'Send a JPEG, PNG or WebP picture.' };
	if (!upload.bytes.length || upload.bytes.length > MAX_UPLOAD_BYTES) {
		return { isAllowed: false, reason: 'That picture is too big. Pick a smaller one.' };
	}
	const hash = createHash('sha256').update(upload.bytes).digest('hex').slice(0, 24);
	const source = `${UPLOAD}${hash}.${ending}`;
	let picture: Uint8Array;
	try {
		picture = await makePicture(upload.bytes, upload.kind);
	} catch {
		return { isAllowed: false, reason: 'That picture could not be read. Try another one.' };
	}
	const path = `${SIGNATURE_FOLDER}/${toPictureName({ source, kind: upload.kind })}`;
	await store.write(`${UPLOAD_FOLDER}/${hash}.${ending}`, upload.bytes, upload.type);
	await store.write(path, picture, 'image/png');
	made.set(path, toPngSize(picture) ?? { width: 0, height: 0 });
	return { isAllowed: true, source };
}

/**
 * A picture someone uploaded for a signature, as it came, for the screen's editor: to the signed-in only, since it
 * was never meant for anyone else. Nothing for a name that is not an upload's.
 */
export async function readUpload(store: FileStoreType, file: string) {
	if (!UPLOAD_FILE.test(file)) return undefined;
	const bytes = await store.read(`${UPLOAD_FOLDER}/${file}`).catch(() => undefined);
	const ending = file.split('.').at(-1) ?? '';
	const type = Object.entries(UPLOAD_TYPES).find(([, each]) => each === ending)?.[0];
	return bytes && type ? { bytes, type } : undefined;
}
