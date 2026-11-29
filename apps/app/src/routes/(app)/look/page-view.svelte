<script lang="ts">
	// PROTOTYPE (#161) run 13: the Page tab of a project, customer, team member, transport or facility (Justin,
	// 2026-11-07 22:21). It is the dashboard's split (split.svelte): the lower half the same rounded sheet, dragged up
	// or down, holding everything there is to read; the upper half a big picture with the name and the main facts laid
	// over it, the way a project card lays them over its photo. A switch at the top changes the picture for a map of
	// where it is (a ship's last port, a project's trip). With several photos they swipe sideways. A team member's
	// photo is too small to fill the screen, so it shows blurred behind them, with their face in front. Without a
	// photo the map shows first. Run 25 (Justin, 2026-11-11): with no photo a dark placeholder stands in, so the Page
	// always opens on a picture; what is written over the picture is the same over a photo and over the map, white on
	// a dark fade, with no card behind it, and the map is the dark one. The sheet below holds only up-and-down
	// scrolling, so a sideways swipe on it reaches the tabs.
	import type { Snippet } from 'svelte';
	import { Scroller, Tabs } from '@layerd/ui';
	import Back from './back.svelte';
	import type { DashboardPinType } from './chart.data';
	import Dots from './dots.svelte';
	import { Slides } from './slides.svelte';
	import Split from './split.svelte';
	import { MapWorld as WorldMap } from '#lib';

	let {
		photos,
		pins,
		route = [],
		isBlurred = false,
		isWide,
		left = 0,
		onback,
		backLabel,
		buttons,
		actions,
		overlay,
		children
	}: {
		photos: string[];
		pins: DashboardPinType[];
		route?: [number, number][];
		isBlurred?: boolean;
		isWide: boolean;
		// Room on the left for the desktop's floating column.
		left?: number;
		onback: () => void;
		backLabel: string;
		// The back chevron and the ⋮ at the top. 'ghost': bare white icons, Photo and Map in the centre. 'none': the
		// screen's own header (page-header.svelte) draws the two in the same place, so only Photo and Map are here.
		buttons: 'ghost' | 'none';
		actions: Snippet;
		// What sits over the bottom of the picture, in white words on its dark fade.
		overlay: Snippet;
		children: Snippet;
	} = $props();

	// Map or Photo, as picked; until someone picks, the map when there is a place to show on it (Justin,
	// 2026-11-16: "instead of defaulting to the photo view, I want to default to the map view").
	let picked = $state<boolean>();
	const VIEWS = [
		{ isMap: false, label: 'Photo', icon: 'icon-[mdi--image]' },
		{ isMap: true, label: 'Map', icon: 'icon-[mdi--map]' }
	];
	const isMap = $derived(picked ?? (pins.length > 0 || route.length > 0));
	// Which photo is in view, the dots for it, and which photos have their picture yet (slides.svelte.ts).
	const slides = new Slides();
	let overlayHeight = $state(0);
	const isPhoto = $derived(!isMap);
	// The picture is always dark, a photo or the dark map: white on glass behind the switch, white icons at the top.
	const GLASS = 'bg-secondary-600/35 text-on-shade backdrop-blur-md';
	const GHOST = 'text-on-shade drop-shadow-[0_1px_2px_rgb(0_0_0/0.7)]';
</script>

{#snippet backdrop()}
	{#if isPhoto}
		<div class="relative size-full bg-secondary">
			<div
				class="flex size-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
				data-swipe-ignore
				{@attach slides.follow}
			>
				{#each photos as photo, index (index)}
					<!-- A photo not reached yet holds its place in the strip without its picture. -->
					{#if slides.hasPicture(index)}
						<img
							src={photo}
							alt=""
							loading="lazy"
							decoding="async"
							draggable="false"
							class="size-full shrink-0 snap-center object-cover {isBlurred
								? 'scale-125 blur-2xl brightness-75'
								: ''}"
						/>
					{:else}
						<div class="size-full shrink-0 snap-center"></div>
					{/if}
				{/each}
			</div>
			{#if !photos.length}
				<!-- No photo yet: the dark card a project with no photos shows in the Cards view. -->
				<div
					class="absolute inset-0 flex flex-col items-center gap-1.5 bg-linear-to-br from-base-600 to-secondary-600 pt-[30%] md:pt-[12%]"
				>
					<span class="icon-[mdi--image-off-outline] size-9 text-on-shade/30"></span>
					<span class="text-sm font-medium text-on-shade/50">No photos yet</span>
				</div>
			{/if}
			<div
				class="pointer-events-none absolute inset-x-0 top-0 h-32 bg-linear-to-b from-secondary-600/50 to-transparent"
			></div>
			<div
				class="pointer-events-none absolute inset-x-0 bottom-0 h-3/4 bg-linear-to-t from-secondary-600/90 via-secondary-600/45 to-transparent"
			></div>
		</div>
	{:else}
		<div class="relative size-full">
			<WorldMap
				{pins}
				{route}
				maxZoom={8}
				isSpread
				isDark
				padding={{ top: 80, bottom: overlayHeight + 88, left: left + 32, right: 32 }}
			/>
			<div
				class="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-secondary-600/90 via-secondary-600/45 to-transparent"
			></div>
		</div>
	{/if}
{/snippet}

<Split
	{isWide}
	first={0.52}
	{backdrop}
>
	{#snippet head()}
		<div
			class="flex shrink-0 items-center gap-1 px-1.5 pt-[calc(env(safe-area-inset-top)+0.5rem)]"
			style="padding-left: {left + 6}px"
		>
			{#if buttons === 'none'}
				<span class="size-10 shrink-0"></span>
			{:else}
				<Back
					label={backLabel}
					over="dark"
					hasChevron
					class="pointer-events-auto shrink-0"
					onclick={onback}
				/>
			{/if}
			<span class="flex-1"></span>
			<Tabs
				class="pointer-events-auto flex rounded-full p-1 {GLASS}"
				label="Picture or map"
				options={VIEWS}
				value={VIEWS[Number(isMap)]}
				onpick={(view) => (picked = view.isMap)}
			>
				{#snippet option({ value: view, isOn, props })}
					<button
						{...props}
						class="flex h-8 items-center gap-1 rounded-full px-3 text-xs font-semibold transition {isOn
							? 'bg-surface text-secondary'
							: ''}"><span class="{view.icon} size-4"></span>{view.label}</button
					>
				{/snippet}
			</Tabs>
			<span class="flex-1"></span>
			{#if buttons === 'none'}
				<span class="size-10 shrink-0"></span>
			{:else}
				<span
					class="pointer-events-auto flex size-10 shrink-0 items-center justify-center rounded-full {GHOST}"
					>{@render actions()}</span
				>
			{/if}
		</div>
		<div class="min-h-0 flex-1"></div>
		<div
			class="shrink-0 px-4 pb-5 md:px-8"
			style="padding-left: {left + (isWide ? 32 : 16)}px"
			bind:clientHeight={overlayHeight}
		>
			{#if isPhoto && photos.length > 1}
				<div class="mb-3">
					<Dots
						at={slides.at}
						count={photos.length}
					/>
				</div>
			{/if}
			<div class="max-w-3xl">
				{@render overlay()}
			</div>
		</div>
	{/snippet}
	<Scroller
		fade="y"
		class="min-h-0 flex-1 overscroll-y-contain px-4 pt-1 pb-[calc(env(safe-area-inset-bottom)+96px)]"
		style="padding-left: {left + 16}px"
	>
		<div class="max-w-3xl">{@render children()}</div>
	</Scroller>
</Split>
