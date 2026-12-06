// #481: a stored picture's size comes from what the server keeps of the file, so knowing its shape never downloads the
// picture before it nears the screen. The test's pictures never load (the test page draws nothing), so a size seen here
// came from the server's answer.
import { describe, expect, it } from 'vite-plus/test';
import type { FileDetailsType } from '#lib/app/files/files.schema.js';
import { shapeOf } from './photo.shape.svelte';

function detailsOf(width?: number, height?: number): FileDetailsType {
	const saved = { type: 'image/webp', size: 1, width, height };
	return {
		name: 'dock.webp',
		original: saved,
		saved,
		carried: 'all',
		hasFieldList: false,
		isOriginalKept: false,
		taken: { from: '' }
	};
}

describe("a picture's shape", () => {
	it('is the size the server keeps for a stored picture, once it has said', async () => {
		const src = '/files/1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
		const ask = async () => detailsOf(2048, 1536);

		expect(shapeOf(src, ask)).toBeUndefined();
		await Promise.resolve();

		expect(shapeOf(src, ask)).toEqual({ width: 2048, height: 1536 });
	});

	it('stays unknown while the server keeps no size for the picture', async () => {
		const src = '/files/2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e';

		expect(shapeOf(src, async () => detailsOf())).toBeUndefined();
		await Promise.resolve();

		expect(shapeOf(src)).toBeUndefined();
	});
});
