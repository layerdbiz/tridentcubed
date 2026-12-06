<script lang="ts">
	// #594 (Justin, 2026-12-02, the "Photo Details" prototype's D screen): the photo editor's Layout tool, in the
	// picture's place: the report page the attachment open lands on, drawn by the report's own stage page
	// (lib/app/report/pages/report-photos.svelte) at a page's size and shrunk to fit, its spot marked, and under it which of
	// the stage's pages it is. The stage's Per page, Direction, Fill or Fit and Ratio change it as they are picked, and
	// so does the editor's Popout.
	import { ReportPhotos as StageRoom, stagePagesOf, type GroupType } from '#lib/app';

	let {
		group,
		id,
		page = 1,
		word = 'stage'
	}: {
		/** The stage as it stands, with the editor's changes so far. */
		group: GroupType;
		/** The attachment open. */
		id: string;
		/** Its page on screen, from 1, for a PDF. */
		page?: number;
		/** "stage" or "group". */
		word?: string;
	} = $props();

	// A report page's size, as the report draws it (lib/app/report/report-preview.svelte), and the room kept round it.
	const W = 595;
	const H = 842;
	const ROOM = 16;
	const NOTE = 28;

	let width = $state(0);
	let height = $state(0);
	const pages = $derived(stagePagesOf(group));
	// The page holding its spot (a PDF's page on screen), and whether it is popped out onto the pages after.
	const at = $derived(
		Math.max(
			0,
			pages.findIndex((each) =>
				each.spots.some((spot) => spot.photo.id === id && spot.page === page)
			)
		)
	);
	const isPoppedOut = $derived(Boolean(group.photos.find((each) => each.id === id)?.ownLayout));
	const scale = $derived(
		Math.max(0, Math.min((width - ROOM * 2) / W, (height - ROOM * 2 - NOTE) / H))
	);
</script>

<div
	class="absolute inset-0 flex flex-col items-center justify-center"
	bind:clientWidth={width}
	bind:clientHeight={height}
	role="region"
	aria-label="Report page"
	data-photo-page
>
	<div
		class="relative shrink-0 overflow-hidden rounded-[3px] shadow-[0_10px_40px_rgb(0_0_0/0.55)]"
		style:width="{W * scale}px"
		style:height="{H * scale}px"
	>
		<!-- The page at its own size, shrunk: the spots are placed in its own pixels, as the report places them. -->
		<article
			class="absolute top-0 left-0 flex origin-top-left flex-col bg-surface"
			style:width="{W}px"
			style:height="{H}px"
			style:transform="scale({scale})"
		>
			<header class="px-10 pt-6">
				<div class="flex items-center justify-between gap-4">
					<span class="h-3 w-28 rounded-full bg-secondary/15"></span>
					<span class="h-3 w-16 rounded-full bg-secondary/10"></span>
				</div>
				<div class="mt-3 h-px bg-secondary/15"></div>
			</header>
			<div class="flex min-h-0 flex-1 flex-col px-10 pt-6 pb-[88px]">
				<p class="text-[13px] font-semibold text-base-600">
					{group.title || 'Untitled'}
				</p>
				{#if pages[at]}
					<StageRoom
						{group}
						page={pages[at]}
						marked={{ id, page }}
						class="mt-4 min-h-0 flex-1"
					/>
				{/if}
			</div>
		</article>
	</div>
	<p
		class="mt-2 flex h-5 items-center gap-1.5 text-xs font-medium text-neutral-400 tabular-nums"
		data-photo-page-note
	>
		<span class="icon-[mdi--file-document-outline] size-4"></span>Page {at + 1} of {pages.length} of this
		{word}{isPoppedOut ? ', popped out after the others' : ''}
	</p>
</div>
