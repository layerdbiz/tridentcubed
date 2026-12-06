// #295: a picture's own size, read once and kept for as long as the app is open, so a stage laid out Free or Fit gives
// each attachment a spot of its own shape, and the editor its frame. Until it has been read, nothing is known. #481: a
// stored picture's size is what the server keeps of the file (asked for together, one request for all), so knowing a
// shape never downloads the picture before it nears the screen; any other picture is read from the picture itself.
import { SvelteMap } from 'svelte/reactivity';
import { toFileId } from '#lib/app/files/files.schema.js';
import { type AskDetailsType, fileDetailsOf } from '#lib/app/files/files.state.svelte.js';
import type { PhotoSizeType } from './photo.types';

const shapes = new SvelteMap<string, PhotoSizeType>();
const asked = new Set<string>();

// Reads the size from the picture itself, once: a starting file, a preview, or a stored file the server has no size of.
function readShape(src: string) {
	if (asked.has(src) || typeof Image === 'undefined') return;
	asked.add(src);
	const image = new Image();
	image.onload = () => {
		if (image.naturalWidth && image.naturalHeight)
			shapes.set(src, { width: image.naturalWidth, height: image.naturalHeight });
	};
	image.src = src;
}

/** The size of the picture at `src`; none until it is known. `ask` stands in for the server, in a test. */
export function shapeOf(src: string, ask?: AskDetailsType) {
	if (!src) return undefined;
	const shape = shapes.get(src);
	if (shape) return shape;
	if (toFileId(src)) {
		const details = fileDetailsOf(src, ask);
		if (details === undefined) return undefined;
		const { width, height } = details?.saved ?? {};
		if (width && height) return { width, height };
	}
	readShape(src);
	return undefined;
}

/** What a picture's size is known to be, for one that drew its own: a loaded image tells it. */
export function keepShape(src: string, shape: PhotoSizeType) {
	if (src && shape.width && shape.height && !shapes.has(src)) shapes.set(src, shape);
}
