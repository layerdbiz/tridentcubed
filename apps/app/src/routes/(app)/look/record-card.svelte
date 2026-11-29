<script lang="ts">
	// PROTOTYPE (#161) run 12: a customer, team member, transport or facility as a card, the same on all four pages:
	// its icon with the projects badge, its name, labels and place, and the ⋮ at the top right. A tap opens its page.
	import Chips from './chips.svelte';
	import type { LookState } from './look.state.svelte';
	import MoreMenu from './more-menu.svelte';
	import PlaceLine from './place-line.svelte';
	import RecordMark from './record-mark.svelte';
	import type { RecordType } from './records.data';

	let { look, record }: { look: LookState; record: RecordType } = $props();
</script>

<article class="relative rounded-3xl bg-surface ring-1 ring-secondary/[0.07]">
	<button
		class="flex w-full flex-col items-center gap-2 p-4 pt-5 text-center"
		onclick={() => look.openRecord(record.page, record.key)}
	>
		<RecordMark
			{record}
			size={60}
		/>
		<span class="w-full truncate font-semibold text-secondary">{record.key}</span>
		<span class="flex max-w-full justify-center">
			<Chips labels={record.sub ? [...record.labels, record.sub] : record.labels} />
		</span>
		<PlaceLine
			place={record.location}
			tone={record.tone.text}
			isPlaced={record.page !== 'transport'}
		/>
	</button>
	<div class="absolute top-1.5 right-1.5">
		<MoreMenu
			{look}
			page={record.page}
			id={record.key}
			isOpenable
		/>
	</div>
</article>
