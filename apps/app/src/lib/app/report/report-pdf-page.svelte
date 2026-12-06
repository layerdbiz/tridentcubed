<script lang="ts">
	// One page of a stored PDF in its spot on a report page (#327; Justin, 2026-11-24): the whole page shown, never
	// cropped, on white, drawn as a picture on this device (pdf.utils.ts) sharp enough for the spot's width. Its box
	// carries the PDF's address and the page's number, so the download can put the PDF's own page in its place
	// (the Preview's report.download.ts); the picture itself is never sent. Until the page is drawn, the first page shows
	// the picture kept for the PDF, and any other a quiet placeholder.
	//
	// #295: a page edited in the photo pop-up (turned, mirrored, straightened, cropped) is drawn as its edit makes it,
	// filling its spot, and prints as that picture: the download puts the PDF's own page only where the page is as it
	// came. A shape picked that leaves the whole page in (Original) changes nothing, so the page prints as it came
	// (Justin, 2026-11-28: the pages went blank after Original).
	//
	// #585 (Justin, 2026-12-01): the page sits on a wide grey mat with square corners and no border ("I want to see
	// much more of the gray"), always the page's own shape as it prints, cut or turned too, so a white page stands
	// apart from the white report; the rest of its spot shows nothing. The page sits as big as it fits in the middle
	// of its spot (CSS container units), and the box the download puts the PDF's own page in is the page alone, inside
	// the mat, so the download keeps the mat.
	import {
		PhotoPicture as Picture,
		isWholeFrame,
		type EditType,
		type FrameType,
		pageShapeOf,
		pageOf,
		toDrawnWidth
	} from '#lib/app';

	let {
		source,
		page,
		picture = '',
		edit = undefined,
		frame = undefined,
		aspect = undefined,
		class: className = '',
		style = ''
	}: {
		/** The PDF's file address (`/files/<id>`); none while it is still on its way. */
		source: string;
		/** Which page, from 1. */
		page: number;
		/** The picture kept for the PDF, of its first page. */
		picture?: string;
		/** How the page is edited for the report; none shows it as it came. */
		edit?: EditType;
		/** The frame that prints, when the stage keeps it to a shape. */
		frame?: FrameType;
		/** The page's shape as it prints, its width over its height, cut or turned; none takes the page's own. */
		aspect?: number;
		class?: string;
		style?: string;
	} = $props();

	const isEdited = $derived(
		Boolean(
			edit && (edit.turns || edit.isFlipped || edit.tilt || !isWholeFrame(frame ?? edit.frame))
		)
	);
	// A page's shape until its own is read, and the grey mat on each side, in the report's pixels.
	const A4 = 595 / 842;
	const EDGE = 15;

	const pageShape = $derived(source ? pageShapeOf(source, page) : undefined);
	const shape = $derived(aspect ?? (pageShape ? pageShape.width / pageShape.height : A4));

	let width = $state(0);
	let drawn = $state('');
	let isFailed = $state(false);

	$effect(() => {
		if (!width || !source) return;
		const wide = toDrawnWidth(width);
		let isLive = true;
		pageOf(source, page, wide)
			.then((address) => {
				if (isLive) drawn = address;
			})
			.catch(() => {
				if (isLive) isFailed = true;
			});
		return () => {
			isLive = false;
		};
	});

	const shown = $derived(drawn || (page === 1 ? picture : ''));
</script>

<div
	class="@container-size relative flex items-center justify-center {className}"
	{style}
>
	<div
		class="shrink-0 bg-base-100"
		style="padding: {EDGE}px; width: min(100cqw, calc((100cqh - {EDGE * 2}px) * {shape} + {EDGE *
			2}px))"
		data-pdf-frame
	>
		<div
			class="relative w-full overflow-hidden bg-surface"
			style="aspect-ratio: {shape}"
			data-pdf={(!isEdited && source) || undefined}
			data-pdf-page={page}
			bind:clientWidth={width}
		>
			{#if shown && isEdited && edit}
				<Picture
					src={shown}
					alt="Page {page}"
					{edit}
					{frame}
					fit="fit"
					aspect={pageShape ? pageShape.width / pageShape.height : undefined}
					class="size-full bg-surface"
				/>
			{:else if shown}
				<img
					src={shown}
					alt="Page {page}"
					draggable="false"
					class="absolute inset-0 size-full object-contain"
					data-pdf-picture
				/>
			{:else}
				<span
					class="absolute inset-0 flex flex-col items-center justify-center gap-1 text-[9px] text-base-400"
				>
					<span
						class="{isFailed
							? 'icon-[mdi--file-alert-outline]'
							: 'icon-[mdi--file-pdf-box]'} size-6 text-neutral-500"
					></span>{isFailed ? 'Page could not be shown' : `Page ${page}`}
				</span>
			{/if}
		</div>
	</div>
</div>
