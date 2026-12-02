// Signature pictures (#354): how a picture a signature shows is named and made, a photo in its circle, an icon as it
// is, and each as the screen's editor left it. What a signature does with them is in signature.test.ts.
import sharp from 'sharp';
import { beforeAll, describe, expect, it } from 'vite-plus/test';
import { editPicture, makePicture, toPictureName } from './picture';

describe('a signature picture', () => {
	it('names a picture by what it was made from, so a new photo or a changed file is a new file', () => {
		const first = toPictureName({ source: 'drive:1A', kind: 'photo' });

		expect(first).toMatch(/^[0-9a-f]{24}\.png$/);
		expect(toPictureName({ source: 'drive:1A', kind: 'photo' })).toBe(first);
		expect(toPictureName({ source: 'drive:1B', kind: 'photo' })).not.toBe(first);
		expect(toPictureName({ source: 'drive:1A', kind: 'banner' })).not.toBe(first);
		expect(toPictureName({ source: 'drive:1A', kind: 'photo', version: '11/27/2026' })).not.toBe(
			first
		);
		expect(toPictureName({ source: 'drive:1A', kind: 'photo', edit: { turns: 1 } })).not.toBe(
			first
		);
		expect(toPictureName({ source: 'drive:1A', kind: 'photo', edit: {} })).toBe(first);
	});

	it('makes an icon as it is, never larger', async () => {
		const made = await sharp(
			await makePicture(
				await sharp({ create: { width: 96, height: 96, channels: 4, background: '#ff0000ff' } })
					.png()
					.toBuffer(),
				'icon'
			)
		).metadata();

		expect(made).toMatchObject({ format: 'png', width: 96, height: 96 });
	});
});

describe('a picture as the editor leaves it', () => {
	// Four colours, one to each quarter: red top left, green top right, blue bottom left, white bottom right.
	let quarters: Buffer;
	const RED = [255, 0, 0];
	const GREEN = [0, 255, 0];
	const BLUE = [0, 0, 255];
	const WHITE = [255, 255, 255];

	beforeAll(async () => {
		const square = (colour: string) =>
			sharp({ create: { width: 100, height: 100, channels: 3, background: colour } })
				.png()
				.toBuffer();
		quarters = await sharp({
			create: { width: 200, height: 200, channels: 3, background: '#000000' }
		})
			.composite([
				{ input: await square('#ff0000'), left: 0, top: 0 },
				{ input: await square('#00ff00'), left: 100, top: 0 },
				{ input: await square('#0000ff'), left: 0, top: 100 },
				{ input: await square('#ffffff'), left: 100, top: 100 }
			])
			.png()
			.toBuffer();
	});

	async function colourAt(bytes: Buffer, x: number, y: number) {
		const { data, info } = await sharp(bytes).raw().toBuffer({ resolveWithObject: true });
		const at =
			(Math.round(y * (info.height - 1)) * info.width + Math.round(x * (info.width - 1))) *
			info.channels;
		return {
			colour: [data[at], data[at + 1], data[at + 2]],
			width: info.width,
			height: info.height
		};
	}

	it('is cut to its frame', async () => {
		const cut = await editPicture(quarters, { frame: { x: 0.5, y: 0, w: 0.5, h: 0.5 } });

		expect(await colourAt(cut, 0.5, 0.5)).toEqual({ colour: GREEN, width: 100, height: 100 });
	});

	it('is turned to the left a quarter at a time, then mirrored, then cut', async () => {
		// Turned once to the left, green is top left and white top right; mirrored, white is top left and blue
		// bottom left.
		expect((await colourAt(await editPicture(quarters, { turns: 1 }), 0.1, 0.1)).colour).toEqual(
			GREEN
		);
		expect(
			(await colourAt(await editPicture(quarters, { turns: 1, isFlipped: true }), 0.1, 0.1)).colour
		).toEqual(WHITE);
		const cut = await editPicture(quarters, {
			turns: 1,
			isFlipped: true,
			frame: { x: 0, y: 0.5, w: 0.5, h: 0.5 }
		});
		expect((await colourAt(cut, 0.5, 0.5)).colour).toEqual(BLUE);
	});

	it('is straightened about its frame’s middle and grown so the frame stays covered', async () => {
		const cut = await editPicture(quarters, { tilt: 20, frame: { x: 0, y: 0.5, w: 0.5, h: 0.5 } });
		const { width, height, colour } = await colourAt(cut, 0.5, 0.5);

		expect(colour).toEqual(BLUE);
		expect(width).toBeLessThan(100);
		expect(width).toBe(height);
		// Grown to cover the frame, no corner sees through to the picture's outside.
		const { data, info } = await sharp(cut)
			.ensureAlpha()
			.raw()
			.toBuffer({ resolveWithObject: true });
		expect(data[3]).toBe(255);
		expect(data[(info.width * info.height - 1) * 4 + 3]).toBe(255);
	});

	it('keeps a photo square when the edit picks no shape, and cut where the frame was', async () => {
		const wide = await sharp({
			create: { width: 400, height: 200, channels: 3, background: '#0000ff' }
		})
			.composite([
				{
					input: await sharp({
						create: { width: 200, height: 200, channels: 3, background: '#ff0000' }
					})
						.png()
						.toBuffer(),
					left: 200,
					top: 0
				}
			])
			.png()
			.toBuffer();
		const photo = await makePicture(wide, 'photo', { frame: { x: 0.5, y: 0, w: 0.5, h: 1 } });
		const { data, info } = await sharp(photo).raw().toBuffer({ resolveWithObject: true });

		expect(info).toMatchObject({ width: 224, height: 224 });
		const middle = (112 * 224 + 112) * info.channels;
		expect([data[middle], data[middle + 1], data[middle + 2]]).toEqual(RED);
	});
});
