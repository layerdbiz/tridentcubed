// #592: what the photo editor's Details say about an attachment's file, in words: when it was taken, what took it,
// what the file became on one line, and every field as it arrived beside the field as it is kept.
import { describe, expect, it } from 'vite-plus/test';
import {
	toPhotoDevice,
	toPhotoFieldRows,
	toPhotoFieldTally,
	toPhotoDate,
	toPhotoMapDate,
	toPhotoSizes,
	toPhotoTaken
} from './photo.details';

// A time on the viewer's own clock, as the file gives it.
const TAKEN = new Date(2026, 10, 14, 9, 42, 12).toISOString();

describe('when it was taken', () => {
	it('reads as a day and a time', () => {
		expect(toPhotoTaken(TAKEN)).toBe('Sat, Nov 14, 2026 · 9:42 AM');
	});

	it('reads shorter on the map', () => {
		expect(toPhotoMapDate(TAKEN)).toBe('Nov 14, 9:42 AM');
	});

	it('reads as its day alone on the report (#595)', () => {
		expect(toPhotoDate(TAKEN)).toBe('Nov 14, 2026');
	});

	it('says nothing when the file kept no time', () => {
		expect(toPhotoTaken(undefined)).toBe('');
		expect(toPhotoMapDate(undefined)).toBe('');
		expect(toPhotoDate(undefined)).toBe('');
	});
});

describe('what the file became, on one line', () => {
	it('names both files and how much smaller the kept one is', () => {
		expect(
			toPhotoSizes({ type: 'image/jpeg', size: 4_089_446 }, { type: 'image/webp', size: 397_312 })
		).toBe('JPEG 3.9 MB → WebP 388 KB · 90% smaller');
	});

	it('says a file kept as it came once', () => {
		expect(
			toPhotoSizes({ type: 'video/mp4', size: 19_503_513 }, { type: 'video/mp4', size: 19_503_513 })
		).toBe('MP4 18.6 MB · Kept as it came');
	});
});

describe('what took it', () => {
	it('is the make and model, a phone among them', () => {
		const groups = [
			{
				name: 'EXIF',
				fields: [
					{ name: 'Make', value: 'Google' },
					{ name: 'Model', value: 'Pixel 9' }
				]
			}
		];

		expect(toPhotoDevice(groups)).toEqual({ name: 'Google Pixel 9', isPhone: true });
	});

	it('names the make once when the model starts with it, and a camera as a camera', () => {
		const groups = [
			{
				name: 'EXIF',
				fields: [
					{ name: 'Make', value: 'Canon' },
					{ name: 'Model', value: 'Canon EOS R6' }
				]
			}
		];

		expect(toPhotoDevice(groups)).toEqual({ name: 'Canon EOS R6', isPhone: false });
	});

	it('is nothing when the file does not say', () => {
		expect(toPhotoDevice([])).toBeUndefined();
	});
});

describe('every field, as it arrived and as it is kept', () => {
	const details = {
		original: { type: 'image/jpeg', size: 4_089_446, width: 4032, height: 3024 },
		saved: { type: 'image/webp', size: 397_312, width: 2048, height: 1536 },
		carried: 'all' as const
	};
	const groups = [
		{
			name: 'EXIF',
			fields: [
				{ name: 'Make', value: 'Google' },
				{ name: 'Model', value: 'Pixel 9' }
			]
		}
	];

	it('starts with the file, then each field, then what the app added', () => {
		const rows = toPhotoFieldRows(details, groups, [
			{ name: 'Description', value: 'First coil lifted' }
		]);

		expect(
			rows.map(({ group, name, arrived, kept, look }) => [group, name, arrived, kept, look])
		).toEqual([
			['File', 'Format', 'JPEG', 'WebP', 'changed'],
			['File', 'File size', '3.9 MB', '388 KB', 'changed'],
			['File', 'Width × height', '4032 × 3024', '2048 × 1536', 'changed'],
			['EXIF', 'Make', 'Google', 'Google', 'same'],
			['EXIF', 'Model', 'Pixel 9', 'Pixel 9', 'same'],
			['Added by us', 'Description', '—', 'First coil lifted', 'added']
		]);
	});

	it('marks every field left out when none came across', () => {
		const rows = toPhotoFieldRows({ ...details, carried: 'none' }, groups, []);

		expect(rows.filter((row) => row.group === 'EXIF').map((row) => [row.kept, row.look])).toEqual([
			['Left out', 'left'],
			['Left out', 'left']
		]);
	});

	it('counts what arrived, what stayed the same, what changed or was added, and what was left out', () => {
		const rows = toPhotoFieldRows(details, groups, [
			{ name: 'Description', value: 'First coil lifted' }
		]);

		expect(toPhotoFieldTally(rows)).toEqual({ arrived: 5, same: 2, changed: 4, left: 0 });
	});
});
