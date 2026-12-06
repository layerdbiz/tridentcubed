<!-- One control's choices in the App Bar's second bar (#654, #668; Justin, 2026-12-05: "names of the options
     underneath the icons"): each the library's Button with its icon above its name (`direction="vertical"`), the
     picked ones lit. A choice is said by an icon class, by letters (a version), or by a dot in a colour theme's own
     colour. They never wrap (Justin, 2026-12-05): every choice is as wide as the row fits the biggest group (`most`,
     Devices' six), the same size in every group, so nothing moves from one group to the next; a group with more (a
     component's stories) shares the row out among them all. -->
<script lang="ts">
	import { Button } from '@layerd/ui';

	export type AppBarPickType = {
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

	type AppBarGroupProps = {
		/** What the row says it is for, over it. */
		name: string;
		picks: AppBarPickType[];
		onpick: (value: string) => void;
		/** How many choices the biggest group has: every choice is sized to fit that many on one row. */
		most?: number;
	};

	let { name, picks, onpick, most = 6 }: AppBarGroupProps = $props();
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
		{#snippet mark()}
			{#if pick.letters}
				<span
					class="flex h-6 min-w-6 items-center justify-center rounded-md border-2 border-current px-0.5 text-[10px] leading-none font-bold"
				>
					{pick.letters}
				</span>
			{:else}
				<span
					data-theme={pick.colour || undefined}
					class="block size-6 rounded-full border-2 border-base-300-600 bg-primary"
				></span>
			{/if}
		{/snippet}
		<Button
			ghost
			variant="icon text"
			direction="vertical"
			icon={pick.letters || pick.colour !== undefined ? mark : pick.icon}
			label={pick.label}
			class="min-w-0 shrink-0 [--radius-button:10px] [--theme-button-gap-vertical:3px] [--theme-button-icon:1.5rem] [--theme-button-p:7px_1px_6px] [&_.btn-label]:max-w-full [&_.btn-label]:truncate [&_.btn-label]:text-[10.5px] [&_.btn-label]:leading-[1.1] [&_.btn-label]:font-semibold [&_.btn-label]:tracking-[-0.01em] {pick.isOn
				? 'bg-base-50-700 text-base-950-50 shadow-[0_1px_3px_rgb(15_23_42/0.14)]'
				: 'text-base-500-400 hover:text-base-950-50'} {pick.isOff
				? 'cursor-default opacity-50'
				: ''}"
			style="flex-basis: {share}"
			aria-pressed={pick.isOn}
			aria-disabled={pick.isOff}
			title={pick.title ?? pick.label}
			onclick={() => {
				if (!pick.isOff) onpick(pick.value);
			}}
		/>
	{/each}
</div>
