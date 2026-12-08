import type { Attachment } from 'svelte/attachments';

/** Where each container Bucket starts, in rem: Tailwind's container sizes, so `cq.md` and `@md:` agree. */
export const CONTAINERS = {
	sm: 24,
	md: 28,
	lg: 32,
	xl: 36,
	xxl: 42
} as const;

export type CqBucketType = keyof typeof CONTAINERS;

/** The Bucket of a box too narrow for `@md:`, and of one not measured yet, as `mq.sm` is below `md:`. */
export const CQ_DEFAULT_BUCKET: CqBucketType = 'sm';

const CQ_BUCKET_PRIORITY = ['xxl', 'xl', 'lg', 'md'] as const satisfies readonly CqBucketType[];

/** The Bucket of a box this many px wide, its lines in rem as the container classes draw them. */
export function toCqBucket(width: number, rootFontSize = 16): CqBucketType {
	const rem = width / rootFontSize;

	for (const bucket of CQ_BUCKET_PRIORITY) {
		if (rem >= CONTAINERS[bucket]) return bucket;
	}

	return CQ_DEFAULT_BUCKET;
}

function readRootFontSize(): number {
	return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
}

/**
 * One box's width and Bucket, followed as the box resizes: `mq` for a box instead of the window.
 * Make one per box and attach it: `const cq = new Cq();` then `<div {@attach cq.container}>`, and branch on
 * `cq.md` or `cq.bucket`. Before it has measured (on the server, and on the first paint) it reads `sm`.
 */
export class Cq {
	/** The box's content width in px, as container queries measure it; 0 before it has measured. */
	width = $state(0);

	/** Whether the box has been measured. */
	ready = $state(false);

	#rootFontSize = $state(16);

	/** The box's Bucket: the largest container size it reaches. */
	bucket: CqBucketType = $derived(
		this.ready ? toCqBucket(this.width, this.#rootFontSize) : CQ_DEFAULT_BUCKET
	);

	get sm() {
		return this.bucket === 'sm';
	}

	get md() {
		return this.bucket === 'md';
	}

	get lg() {
		return this.bucket === 'lg';
	}

	get xl() {
		return this.bucket === 'xl';
	}

	get xxl() {
		return this.bucket === 'xxl';
	}

	/** Attach to the box to follow: `{@attach cq.container}`. Stops watching when the box goes. */
	container: Attachment<Element> = (node) => {
		const observer = new ResizeObserver(([entry]) => {
			this.#rootFontSize = readRootFontSize();
			this.width = entry.contentRect.width;
			this.ready = true;
		});

		observer.observe(node);

		return () => observer.disconnect();
	};
}
