// #592 (Justin, 2026-12-02, the "Photo Details" prototype's Main and A screens): what the photo editor's Details say
// about an attachment's file, in words. Preview reads when it was taken, what took it and, on one line, what the
// file became (Justin: the two cards and the percent "probably is filling up too much space"); Metadata reads every
// field as it arrived beside the field as it is kept, with how many stayed the same, changed or were left out.
import {
	toSizeLabel,
	toSmallerPercent,
	toTypeLabel,
	type CarriedType,
	type FieldGroupType,
	type FileFactsType
} from '#lib/app/files/files.schema.js';

/** One field of the Metadata table: its group, its name, as it arrived, as it is kept, and how the two differ. */
export type PhotoFieldRowType = {
	group: string;
	name: string;
	arrived: string;
	kept: string;
	look: 'same' | 'changed' | 'left' | 'added' | 'unknown';
};

/** What the app wrote itself, beside the file's own fields: the description, and later a place set by hand. */
export type PhotoAddedFieldType = { name: string; value: string };

// What a model's name says when a phone took the picture; anything else is a camera.
const PHONES =
	/iphone|ipad|pixel|galaxy|samsung|\bsm-|oneplus|moto|xiaomi|redmi|huawei|honor|oppo|vivo|nokia|android/i;
const NOTHING = '—';

/** When it was taken, on the viewer's own clock: "Sat, Nov 14, 2026 · 9:42 AM"; nothing without a time. */
export function toPhotoTaken(at: string | undefined) {
	if (!at) return '';
	const when = new Date(at);
	const day = when.toLocaleDateString('en-US', {
		weekday: 'short',
		month: 'short',
		day: 'numeric',
		year: 'numeric'
	});
	return `${day} · ${toClockWords(when)}`;
}

/** When it was taken, short enough to sit on the map: "Nov 14, 9:42 AM". */
export function toPhotoMapDate(at: string | undefined) {
	if (!at) return '';
	const when = new Date(at);
	return `${when.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${toClockWords(when)}`;
}

/** The day it was taken, as each photo on the report shows it (#595): "Nov 14, 2026"; nothing without a time. */
export function toPhotoDate(at: string | undefined) {
	if (!at) return '';
	return new Date(at).toLocaleDateString('en-US', {
		month: 'short',
		day: 'numeric',
		year: 'numeric'
	});
}

function toClockWords(when: Date) {
	return when.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

/** What the file became, on one line: "JPEG 3.9 MB → WebP 388 KB · 90% smaller", or one file kept as it came. */
export function toPhotoSizes(original: FileFactsType, saved: FileFactsType) {
	const from = `${toTypeLabel(original.type)} ${toSizeLabel(original.size)}`.trim();
	if (original.type === saved.type && original.size === saved.size)
		return `${from} · Kept as it came`;
	const to = `${toTypeLabel(saved.type)} ${toSizeLabel(saved.size)}`.trim();
	const percent = toSmallerPercent(original, saved);
	const change =
		percent === undefined ? '' : percent >= 0 ? ` · ${percent}% smaller` : ` · ${-percent}% bigger`;
	return `${from} → ${to}${change}`;
}

/** What took the picture, by the make and model its file names, and whether that is a phone; nothing unnamed. */
export function toPhotoDevice(groups: FieldGroupType[]) {
	const fields = groups.flatMap((group) => group.fields);
	const make = fields.find((field) => field.name === 'Make')?.value.trim() ?? '';
	const model = fields.find((field) => field.name === 'Model')?.value.trim() ?? '';
	if (!make && !model) return undefined;
	const name =
		!make || model.toLowerCase().startsWith(make.toLowerCase()) ? model : `${make} ${model}`;
	return { name: name.trim(), isPhone: PHONES.test(`${make} ${model}`) };
}

/**
 * Every field of the Metadata table: the file's own type, size and pixel size as it arrived and as it is kept, then
 * each metadata field, kept as it came when every field came across and left out when none did, then what the app
 * added itself.
 */
export function toPhotoFieldRows(
	details: { original: FileFactsType; saved: FileFactsType; carried: CarriedType },
	groups: FieldGroupType[],
	added: PhotoAddedFieldType[]
): PhotoFieldRowType[] {
	const { original, saved, carried } = details;
	const rows: PhotoFieldRowType[] = [
		fileRow('Format', toTypeLabel(original.type), toTypeLabel(saved.type)),
		fileRow('File size', toSizeLabel(original.size), toSizeLabel(saved.size)),
		fileRow('Width × height', toPixelSize(original), toPixelSize(saved))
	].filter((row) => row.arrived !== NOTHING || row.kept !== NOTHING);
	for (const group of groups) {
		for (const field of group.fields) {
			const kept = carried === 'all' ? field.value : carried === 'none' ? 'Left out' : 'Not known';
			const look = carried === 'all' ? 'same' : carried === 'none' ? 'left' : 'unknown';
			rows.push({ group: group.name, name: field.name, arrived: field.value, kept, look });
		}
	}
	for (const field of added) {
		rows.push({
			group: 'Added by us',
			name: field.name,
			arrived: NOTHING,
			kept: field.value,
			look: 'added'
		});
	}
	return rows;
}

function fileRow(name: string, arrived: string, kept: string): PhotoFieldRowType {
	return {
		group: 'File',
		name,
		arrived: arrived || NOTHING,
		kept: kept || NOTHING,
		look: arrived === kept ? 'same' : 'changed'
	};
}

function toPixelSize(facts: FileFactsType) {
	return facts.width && facts.height ? `${facts.width} × ${facts.height}` : '';
}

/** How many fields arrived, stayed the same, changed or were added, and were left out. */
export function toPhotoFieldTally(rows: PhotoFieldRowType[]) {
	const count = (test: (row: PhotoFieldRowType) => boolean) => rows.filter(test).length;
	return {
		arrived: count((row) => row.arrived !== NOTHING),
		same: count((row) => row.look === 'same'),
		changed: count((row) => row.look === 'changed' || row.look === 'added'),
		left: count((row) => row.look === 'left')
	};
}
