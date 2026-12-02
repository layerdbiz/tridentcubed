<script lang="ts">
	// PROTOTYPE (#161): a record's labels as small grey chips on one line; what does not fit is cut, never wrapped, so
	// a row stays at three lines (Justin's run 12 note 10). `isWrapped` lets them wrap where there is room (a page).
	// `isLight` for over a photo (a Page's picture, run 13).
	// 2026-11-16 (Justin): with no labels yet the line is not left blank: one chip in a dashed outline says what
	// is still to do (`placeholder`; empty words leave the line out).
	// #381: each is the library Chip, in the app's own sizes and greys.
	import { Chip } from '@layerd/ui';

	let {
		labels,
		isWrapped = false,
		isLight = false,
		placeholder = 'To do'
	}: { labels: string[]; isWrapped?: boolean; isLight?: boolean; placeholder?: string } = $props();
</script>

{#if labels.length}
	<span class="flex gap-1 {isWrapped ? 'flex-wrap' : 'overflow-hidden'}">
		{#each labels as label (label)}
			<Chip
				{label}
				class="px-2 py-0.5 text-[10px] font-medium {isLight
					? 'bg-on-shade/20 text-on-shade backdrop-blur'
					: 'bg-neutral-200 text-secondary-400'}"
			/>
		{/each}
	</span>
{:else if placeholder}
	<Chip
		label={placeholder}
		class="inline border border-dashed px-2 py-px text-[10px] font-medium {isLight
			? 'border-on-shade/50 text-on-shade/75'
			: 'border-neutral-500 text-base-400'}"
	/>
{/if}
