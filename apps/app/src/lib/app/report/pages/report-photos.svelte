<script lang="ts">
	// #295: one report page of a stage's attachments, laid out in the room the page leaves for them (photo.attachments.ts):
	// under Fill the spots fill it from margin to margin and down to the footer, under Fit they keep the stage's
	// Ratio. Each photo or video is drawn as its edit makes it (lib/app/photo/photo-picture.svelte), a PDF's page
	// whole (report-pdf-page.svelte), a video as its Thumbnail with a play button and its length, linking to the video in the
	// app. Every spot wears what kind of attachment it holds on the Preview only (#327); a description prints over the
	// foot of its photo's first spot, and a PDF's page sits on a wide grey mat of its own shape (#585). Spots are
	// placed in the page's own pixels, so the download prints them the same. #594: the photo editor's Layout tool draws
	// the page its photo lands on with this same piece, that photo's spot marked. #595 (Justin, 2026-12-02, the "Photo
	// Details" prototype's F screen): a photo shows the day it was taken, a calendar icon before it, bottom left just
	// above its description, on the same dark fade and with no background of its own; a photo with only a day still
	// gets the fade, and a PDF or a video gets no day. The download waits while a photo's day is on its way.
	import {
		ReportPdfPage as PdfPage,
		PhotoPicture as Picture,
		ATTACHMENT_ICONS,
		ATTACHMENT_NAMES,
		toCrossOrigin,
		toTypeLabel,
		fileDetailsOf,
		toFileId,
		toPhotoDate,
		toLengthLabel,
		toVideoLink,
		type GroupType,
		type PhotoType,
		photoPlaceOf,
		type AttachmentPageType,
		drawnOf,
		spotAspectOf
	} from '#lib/app';

	let {
		group,
		page,
		marked,
		class: className = ''
	}: {
		group: GroupType;
		page: AttachmentPageType<PhotoType>;
		/** The spot to mark, by its attachment and page (a PDF's, from 1): the photo editor's own (#594). */
		marked?: { id: string; page: number };
		class?: string;
	} = $props();

	let width = $state(0);
	let height = $state(0);
	const placed = $derived(
		photoPlaceOf(page, group, (spot) => spotAspectOf(group, spot), width, height)
	);

	// What a video's thumbnail opens (#327): the video played in the app this report was made in.
	function videoLinkOf(source: string | undefined) {
		return toVideoLink(document.location.origin, source ?? '') || undefined;
	}
</script>

<div
	class="relative {className}"
	bind:clientWidth={width}
	bind:clientHeight={height}
>
	{#each placed as { spot, x, y, w, h } (spot.key)}
		{@const photo = spot.photo}
		{@const kind = photo.kind ?? 'photo'}
		{@const drawn = drawnOf(group, photo, spot.page)}
		{@const isBig = Math.min(w, h) >= 200}
		{@const hasDescription = Boolean(photo.description) && spot.page === 1}
		{@const isMarked = marked?.id === photo.id && marked.page === spot.page}
		{@const details = kind === 'photo' ? fileDetailsOf(photo.src) : undefined}
		{@const arrived = toTypeLabel(details?.original.type ?? '')}
		{@const date = toPhotoDate(details?.taken.at)}
		{@const isDating = kind === 'photo' && details === undefined && Boolean(toFileId(photo.src))}
		<figure
			class="absolute m-0 overflow-hidden rounded {isMarked
				? 'outline-4 outline-offset-2 outline-primary'
				: ''}"
			style="left: {x}px; top: {y}px; width: {w}px; height: {h}px"
			data-marked={isMarked || undefined}
			data-dating={isDating || undefined}
		>
			{#if kind === 'pdf'}
				<PdfPage
					source={photo.source ?? ''}
					page={spot.page}
					picture={photo.src}
					edit={drawn.edit}
					frame={drawn.frame}
					aspect={spotAspectOf(group, spot)}
					class="size-full"
				/>
			{:else if kind === 'video'}
				<a
					href={videoLinkOf(photo.source)}
					target="_blank"
					rel="noopener"
					class="relative block size-full"
					aria-label="Play the video{photo.description ? `: ${photo.description}` : ''}"
				>
					<Picture
						src={photo.src}
						crossorigin={toCrossOrigin(photo.src)}
						edit={drawn.edit}
						frame={drawn.frame}
						aspect={drawn.aspect}
						class="size-full bg-neutral-200"
					/>
					<span class="absolute inset-0 flex items-center justify-center">
						<span
							class="flex items-center justify-center rounded-full bg-shade/55 text-on-shade {isBig
								? 'size-14'
								: 'size-9'}"
							><span class="icon-[mdi--play] {isBig ? 'size-9' : 'size-6'}"></span></span
						>
					</span>
					{#if toLengthLabel(photo.duration)}
						<span
							class="absolute right-1.5 bottom-1.5 z-[1] rounded bg-shade/70 px-1 py-px text-[8px] leading-tight font-semibold text-on-shade tabular-nums"
							>{toLengthLabel(photo.duration)}</span
						>
					{/if}
				</a>
			{:else}
				<Picture
					src={photo.src}
					crossorigin={toCrossOrigin(photo.src)}
					edit={drawn.edit}
					frame={drawn.frame}
					aspect={drawn.aspect}
					class="size-full bg-neutral-200"
				/>
			{/if}
			<!-- #327: what kind of attachment each spot holds, at a glance (Justin, 2026-11-25): a mark on the Preview
			     only, left out of the download, so the report the client reads stays clean. #349: a photo by the type it
			     arrived as. -->
			<span
				class="pointer-events-none absolute top-1 left-1 z-[1] flex items-center gap-0.5 rounded bg-shade/65 p-0.5 text-[8px] leading-none font-semibold text-on-shade tabular-nums {kind ===
					'photo' && !arrived
					? ''
					: 'pr-1'}"
				title={arrived ? `${arrived} photo` : ATTACHMENT_NAMES[kind]}
				data-screen-only
				><span class="{ATTACHMENT_ICONS[kind]} size-3 {kind === 'pdf' ? 'text-label-red-400' : ''}"
				></span>{kind === 'pdf'
					? (photo.pageCount ?? 1) > 1
						? `PDF · ${spot.page} of ${photo.pageCount}`
						: 'PDF'
					: kind === 'video'
						? 'Video'
						: arrived}</span
			>
			{#if hasDescription || date}
				<figcaption
					class="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-shade/75 via-shade/40 to-transparent px-2 pt-5 pb-1.5 font-medium text-on-shade {isBig
						? 'text-[10px]'
						: 'text-[8px]'} {kind === 'video' ? 'pr-10' : ''}"
				>
					{#if date}
						<span
							class="flex items-center gap-1 tabular-nums {hasDescription ? 'mb-0.5' : ''}"
							data-photo-date
							><span
								class="icon-[mdi--calendar-blank-outline] size-[1.2em] shrink-0"
								aria-hidden="true"
							></span><span>{date}</span></span
						>
					{/if}
					{#if hasDescription}
						<span class="block {isBig ? '' : 'truncate'}">{photo.description}</span>
					{/if}
				</figcaption>
			{/if}
		</figure>
	{:else}
		<p class="text-[11px] text-neutral-500 italic">No photos yet</p>
	{/each}
</div>
