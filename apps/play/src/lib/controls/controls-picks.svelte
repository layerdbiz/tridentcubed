<!-- One control's choices in the Controls' second bar (#654; Justin, 2026-12-05: "names of the options underneath the
     icons"): each an icon with its name under it, the picked ones lit. A choice is said by an icon class, by letters
     (a version), or by a dot in a colour theme's own colour. Choices that do not fit one row wrap to the next. -->
<script lang="ts">
	export type PickType = {
		value: string;
		label: string;
		icon?: string;
		letters?: string;
		/** A colour theme: a dot in that theme's own colour. */
		colour?: string;
		isOn: boolean;
		title?: string;
	};

	type PicksProps = {
		/** What the row says it is for, over it. */
		name: string;
		picks: PickType[];
		onpick: (value: string) => void;
	};

	let { name, picks, onpick }: PicksProps = $props();
</script>

<p class="m-0 mb-1 px-1 text-[11px] font-bold tracking-[0.06em] text-base-500-400 uppercase">
	{name}
</p>
<div class="flex flex-wrap gap-0.5">
	{#each picks as pick (pick.value)}
		<button
			type="button"
			class="flex min-w-[4.25rem] flex-1 cursor-pointer flex-col items-center gap-[3px] rounded-[10px] border-0 px-0.5 pt-[7px] pb-1.5 transition-colors {pick.isOn
				? 'bg-base-50-700 text-base-950-50 shadow-[0_1px_3px_rgb(15_23_42/0.14)]'
				: 'bg-transparent text-base-500-400 hover:text-base-950-50'}"
			aria-pressed={pick.isOn}
			title={pick.title ?? pick.label}
			onclick={() => onpick(pick.value)}
		>
			{#if pick.letters}
				<span
					class="flex h-6 min-w-6 items-center justify-center rounded-md border-2 border-current px-0.5 text-[10px] leading-none font-bold"
				>
					{pick.letters}
				</span>
			{:else if pick.colour !== undefined}
				<span
					data-theme={pick.colour || undefined}
					class="block size-6 rounded-full border-2 border-base-300-600 bg-primary"
				></span>
			{:else}
				<span class="{pick.icon} size-6"></span>
			{/if}
			<span class="max-w-full truncate text-[11px] leading-[1.1] font-semibold">
				{pick.label}
			</span>
		</button>
	{/each}
</div>
