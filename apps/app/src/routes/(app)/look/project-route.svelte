<script lang="ts">
	// PROTOTYPE (#161): where a project's trip starts, an arrow in the colour of its state, and where it ends
	// (Justin, 2026-10-26 19:22), from the Start and End stops of its Transport panel. `isLight` for over a photo.
	// Run 14 (note 3): a trip of two stops starts with the map marker too, in the state's colour, like a trip of one.
	import { routeOf, STATUS, type ProjectType } from './look.data';
	import type { LookState } from './look.state.svelte';

	let {
		look,
		project,
		isLight = false
	}: { look: LookState; project: ProjectType; isLight?: boolean } = $props();

	const route = $derived(routeOf(project, look.facilities));
</script>

<span
	class="flex min-w-0 items-center gap-1 text-xs {isLight ? 'text-on-shade/85' : 'text-base-500'}"
	title={route.to ? `${route.from} to ${route.to}` : route.from}
>
	{#if route.from}
		<span class="icon-[mdi--map-marker] size-3.5 shrink-0 {STATUS[project.status].tone}"></span>
	{:else}
		<!-- No place yet: the line keeps its look, grey, and says so (Justin, 2026-11-16). -->
		<span class="icon-[mdi--map-marker-outline] size-3.5 shrink-0 opacity-50"></span>
		<span class="min-w-0 truncate opacity-60">No location yet</span>
	{/if}
	{#if route.to}
		<span class="min-w-0 truncate">{route.from}</span>
		<span class="icon-[mdi--arrow-right-thick] size-3.5 shrink-0 {STATUS[project.status].tone}"
		></span>
		<span class="min-w-0 truncate">{route.to}</span>
	{:else if route.from}
		<span class="min-w-0 truncate">{route.from}</span>
	{/if}
</span>
