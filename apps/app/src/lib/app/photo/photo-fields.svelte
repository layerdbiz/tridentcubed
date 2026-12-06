<script lang="ts">
	// #592 (Justin, 2026-12-02, the "Photo Details" prototype's A screen): the photo editor's Details Metadata, in the
	// picture's place: every field of the file as it arrived beside the field as it is kept, group by group, the
	// file's own type, size and pixel size first and what the app added last. A field changed or added is blue, one
	// left out grey. The table scrolls on its own, its head held at the top.
	import type { PhotoFieldRowType } from './photo.details';

	let {
		rows,
		note = '',
		isReading = false
	}: {
		rows: PhotoFieldRowType[];
		/** Said in place of the rows when there are none to show: why not, or that they are on their way. */
		note?: string;
		isReading?: boolean;
	} = $props();

	// The rows, a group's name before its first.
	const shown = $derived(
		rows.map((row, at) => ({ ...row, isFirst: at === 0 || rows[at - 1]?.group !== row.group }))
	);
	const KEPT: Record<PhotoFieldRowType['look'], string> = {
		same: 'text-on-shade',
		changed: 'font-semibold text-label-sky-300',
		added: 'font-semibold text-label-sky-300',
		left: 'text-base-500 italic',
		unknown: 'text-base-400'
	};
</script>

<div
	class="absolute inset-x-3 inset-y-1 overflow-auto overscroll-contain rounded-2xl bg-on-shade/[0.04] md:inset-x-0"
	data-scroll
	data-photo-fields
>
	<table
		class="w-full border-collapse text-left text-[12px] md:text-[13px]"
		aria-label="Metadata"
	>
		<thead>
			<tr
				class="sticky top-0 z-[1] bg-[#121822] text-[10px] font-semibold tracking-wider text-base-400 uppercase"
			>
				<th
					scope="col"
					class="w-[30%] px-3 py-2">Field</th
				>
				<th
					scope="col"
					class="px-2 py-2">As it arrived</th
				>
				<th
					scope="col"
					class="px-2 py-2">As we keep it</th
				>
			</tr>
		</thead>
		<tbody>
			{#each shown as row (`${row.group}:${row.name}`)}
				{#if row.isFirst}
					<tr>
						<th
							colspan="3"
							scope="colgroup"
							class="px-3 pt-3 pb-1 text-[10px] font-bold tracking-widest text-label-sky-400 uppercase"
							>{row.group}</th
						>
					</tr>
				{/if}
				<tr class="border-t border-on-shade/[0.06] align-top">
					<th
						scope="row"
						class="px-3 py-1.5 font-medium wrap-anywhere text-base-400">{row.name}</th
					>
					<td
						class="px-2 py-1.5 wrap-anywhere {row.arrived === '—'
							? 'text-base-500'
							: 'text-on-shade'}">{row.arrived}</td
					>
					<td class="px-2 py-1.5 wrap-anywhere {KEPT[row.look]}">{row.kept}</td>
				</tr>
			{/each}
			{#if note}
				<tr>
					<td
						colspan="3"
						class="px-3 py-3 text-base-400"
						><span class="flex items-center gap-2"
							>{#if isReading}<span class="icon-[svg-spinners--ring-resize] size-4"
								></span>{/if}{note}</span
						></td
					>
				</tr>
			{/if}
		</tbody>
	</table>
</div>
