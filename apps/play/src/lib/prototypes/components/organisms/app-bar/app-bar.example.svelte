<!-- How Play draws an App Bar prototype (#668; Justin, 2026-12-05: "pretend screens are fine" behind it): one version
     of the bar (`piece`: Main, A or B, all in this folder) at the bottom of a made-up page, with the same eight icons
     and choices as Play's own bar, each choice answering a press. Nothing here is Play's: the picks only light up.
     Every name is made up; Play is public. -->
<script lang="ts">
	import type { Component } from 'svelte';
	import AppBarGroup, { type AppBarPickType } from './app-bar-group.svelte';

	type AppBarExampleProps = {
		/** The version of the App Bar to draw. */
		piece: Component<Record<string, unknown>>;
	};

	let { piece: Piece }: AppBarExampleProps = $props();

	type GroupType = { name: string; picks: Omit<AppBarPickType, 'isOn'>[]; isMany?: boolean };

	const GROUPS: Record<string, GroupType> = {
		view: {
			name: 'View',
			picks: [
				{ value: 'page', label: 'Page', icon: 'icon-[mdi--file-document-outline]' },
				{ value: 'screens', label: 'Screens', icon: 'icon-[mdi--monitor-cellphone]' },
				{ value: 'present', label: 'Present', icon: 'icon-[mdi--presentation-play]' }
			]
		},
		versions: {
			name: 'Versions',
			isMany: true,
			picks: [
				{ value: 'main', label: 'Main', letters: 'M' },
				{ value: 'a', label: 'A', letters: 'A' },
				{ value: 'b', label: 'B', letters: 'B' }
			]
		},
		theme: {
			name: 'Theme',
			picks: [
				{ value: 'system', label: 'System', icon: 'icon-[mdi--brightness-auto]' },
				{ value: 'light', label: 'Light', icon: 'icon-[mdi--white-balance-sunny]' },
				{ value: 'dark', label: 'Dark', icon: 'icon-[mdi--weather-night]' },
				{ value: 'both', label: 'Both', icon: 'icon-[mdi--theme-light-dark]' }
			]
		},
		colour: {
			name: 'Colour theme',
			picks: [
				{ value: 'default', label: 'Default', colour: '' },
				{ value: 'dracula', label: 'Dracula', colour: 'dracula' },
				{ value: 'retro', label: 'Retro', colour: 'retro' },
				{ value: 'corporate', label: 'Corporate', colour: 'corporate' },
				{ value: 'cyberpunk', label: 'Cyberpunk', colour: 'cyberpunk' }
			]
		},
		background: {
			name: 'Background',
			picks: [
				{ value: 'none', label: 'None', icon: 'icon-[mdi--checkbox-blank-off-outline]' },
				{ value: 'grid', label: 'Grid', icon: 'icon-[mdi--grid]' },
				{ value: 'checker', label: 'Checker', icon: 'icon-[mdi--checkerboard]' }
			]
		},
		devices: {
			name: 'Devices',
			isMany: true,
			picks: [
				{ value: 'desktop', label: 'Monitor', icon: 'icon-[mdi--monitor]' },
				{ value: 'laptop', label: 'Laptop', icon: 'icon-[mdi--laptop]' },
				{ value: 'tablet', label: 'Tablet', icon: 'icon-[mdi--tablet]' },
				{ value: 'phone', label: 'Phone', icon: 'icon-[mdi--cellphone]' },
				{ value: 'paper', label: 'Paper', icon: 'icon-[mdi--file-outline]' },
				{ value: 'custom', label: 'Custom', icon: 'icon-[mdi--crop-free]' }
			]
		},
		direction: {
			name: 'Direction',
			picks: [
				{ value: 'free', label: 'Free', icon: 'icon-[mdi--cursor-move]' },
				{ value: 'horizontal', label: 'Horizontal', icon: 'icon-[mdi--view-column-outline]' },
				{ value: 'vertical', label: 'Vertical', icon: 'icon-[mdi--view-agenda-outline]' },
				{ value: 'auto', label: 'Auto', icon: 'icon-[mdi--view-dashboard-outline]' }
			]
		}
	};

	/** What is picked in each group: one value, or several in a group that takes many. */
	let picked = $state<Record<string, string[]>>({
		view: ['page'],
		versions: ['main'],
		theme: ['system'],
		colour: ['default'],
		background: ['none'],
		devices: ['phone', 'laptop'],
		direction: ['free']
	});
	let open = $state<string | null>(null);

	/** A group's icon in the black bar: the icon of what is picked, or the letters of the versions. */
	function toButton(id: string, group: GroupType) {
		const first = group.picks.find((pick) => picked[id].includes(pick.value));
		if (id === 'versions')
			return {
				id,
				label: group.name,
				letters: picked[id].map((each) => each[0].toUpperCase()).join('')
			};
		if (id === 'colour') return { id, label: group.name, icon: 'icon-[mdi--palette-outline]' };
		if (id === 'devices' && picked[id].length > 1)
			return { id, label: group.name, icon: 'icon-[mdi--devices]' };
		return { id, label: `${group.name}: ${first?.label ?? ''}`, icon: first?.icon };
	}

	const buttons = $derived([
		...Object.entries(GROUPS).map(([id, group]) => toButton(id, group)),
		{ id: 'more', label: 'More: props, helpers, size and links', icon: 'icon-[mdi--tune-variant]' }
	]);

	function pick(id: string, value: string) {
		const now = picked[id];
		if (!GROUPS[id].isMany) picked[id] = [value];
		else if (!now.includes(value)) picked[id] = [...now, value];
		else if (now.length > 1) picked[id] = now.filter((each) => each !== value);
	}
</script>

{#snippet tray(id: string)}
	{#if GROUPS[id]}
		<AppBarGroup
			name={GROUPS[id].name}
			picks={GROUPS[id].picks.map((each) => ({ ...each, isOn: picked[id].includes(each.value) }))}
			onpick={(value) => pick(id, value)}
		/>
	{:else}
		<div class="grid gap-2 p-1">
			{#each ['Opens in', 'Show', 'Width and height', 'Props', 'Links'] as card (card)}
				<div class="rounded-xl bg-base-50-700 px-3 py-4 text-sm font-semibold">{card}</div>
			{/each}
		</div>
	{/if}
{/snippet}

<div class="relative h-svh overflow-hidden bg-base-200-900">
	<!-- The made-up page behind the bar. -->
	<div class="grid gap-3 p-4 pb-32">
		<div class="h-8 w-40 rounded-lg bg-base-300-700"></div>
		{#each ['Pier 4 crane check', 'Lot B roof survey', 'Yard 7 tank scan', 'Span 2 joint review'] as job (job)}
			<div class="grid gap-2 rounded-xl bg-base-50-800 p-4">
				<p class="m-0 text-sm font-semibold text-base-950-50">{job}</p>
				<div class="h-2 w-2/3 rounded-full bg-base-200-700"></div>
				<div class="h-2 w-1/2 rounded-full bg-base-200-700"></div>
			</div>
		{/each}
	</div>
	<Piece
		{buttons}
		bind:open
		{tray}
		fit={{ label: 'Fit every screen in view', isOff: picked.view[0] === 'page', onfit: () => {} }}
	/>
</div>
