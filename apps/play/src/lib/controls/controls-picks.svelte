<!-- One control's choices in the Controls' second bar (#654; Justin, 2026-12-05: "names of the options underneath the
     icons"): each an icon with its name under it, the picked ones lit. A choice is said by an icon class, by letters
     (a version), or by a dot in a colour theme's own colour. They never wrap (Justin, 2026-12-05): every choice is
     as wide as the row fits the biggest group (`most`, Devices' six), the same size in every group, so nothing moves
     from one group to the next; a group with more (a component's stories) shares the row out among them all. -->
<script lang="ts">
	export type PickType = {
		value: string;
		label: string;
		icon?: string;
		letters?: string;
		/** A colour theme: a dot in that theme's own colour. */
		colour?: string;
		isOn: boolean;
		/** Shown dim and takes no press: the choice does nothing here, and its title says why. */
		isOff?: boolean;
		title?: string;
	};

	type PicksProps = {
		/** What the row says it is for, over it. */
		name: string;
		picks: PickType[];
		onpick: (value: string) => void;
		/** How many choices the biggest group has: every choice is sized to fit that many on one row. */
		most?: number;
	};

	let { name, picks, onpick, most = 6 }: PicksProps = $props();
	/** Each choice's share of the row. */
	const share = $derived(
		`calc((100% - ${Math.max(most, picks.length) - 1} * 2px) / ${Math.max(most, picks.length)})`
	);
</script>

<p class="m-0 mb-1 px-1 text-[11px] font-bold tracking-[0.06em] text-base-500-400 uppercase">
	{name}
</p>
<div class="flex justify-center gap-0.5">
	{#each picks as pick (pick.value)}
		<button
			type="button"
			class="flex min-w-0 shrink-0 cursor-pointer flex-col items-center gap-[3px] rounded-[10px] border-0 px-px pt-[7px] pb-1.5 transition-colors {pick.isOn
				? 'bg-base-50-700 text-base-950-50 shadow-[0_1px_3px_rgb(15_23_42/0.14)]'
				: 'bg-transparent text-base-500-400 hover:text-base-950-50'} {pick.isOff
				? 'cursor-default opacity-50'
				: ''}"
			style:flex-basis={share}
			aria-pressed={pick.isOn}
			aria-disabled={pick.isOff}
			title={pick.title ?? pick.label}
			onclick={() => {
				if (!pick.isOff) onpick(pick.value);
			}}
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
			<span
				class="max-w-full truncate text-[10.5px] leading-[1.1] font-semibold tracking-[-0.01em]"
			>
				{pick.label}
			</span>
		</button>
	{/each}
</div>
