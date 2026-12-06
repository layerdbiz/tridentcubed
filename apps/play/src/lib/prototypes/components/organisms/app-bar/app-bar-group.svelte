<!-- One control's choices in the App Bar's second bar (#654, #668; Justin, 2026-12-05: "names of the options
     underneath the icons"): each the library's Button with its icon above its name (`direction="vertical"`), the
     picked ones lit. Its look is the Button's own props only (#674; Justin, 2026-12-05: "everything is already
     built-in"): `xxs`, lit as `base lite` and quiet as `neutral ghost`, dim as `disabled`, with the sizes Play's
     Chrome theme gives an `xxs` Button (src/theme.css); its class only places it in the row. A choice that does
     nothing here is dim, and a line under the row says why, on a phone too. A choice is said by an icon class, by letters (a version), or by a dot in a colour theme's own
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
		/** Shown dim and takes no press: the choice does nothing here, and its title, under the row, says why. */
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
			xxs
			color={pick.isOn ? 'base' : 'neutral'}
			appearance={pick.isOn ? 'lite' : 'ghost'}
			disabled={pick.isOff}
			variant="icon text"
			direction="vertical"
			icon={pick.letters || pick.colour !== undefined ? mark : pick.icon}
			label={pick.label}
			class="min-w-0 shrink-0"
			style="flex-basis: {share}"
			aria-pressed={pick.isOn}
			title={pick.title ?? pick.label}
			onclick={() => onpick(pick.value)}
		/>
	{/each}
</div>
{#each picks.filter((pick) => pick.isOff && pick.title) as pick (pick.value)}
	<p class="m-0 mt-1 px-1 text-center text-xs text-base-500-400">{pick.title}</p>
{/each}
