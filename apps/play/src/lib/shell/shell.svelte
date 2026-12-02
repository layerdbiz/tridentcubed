<!-- The play shell (#342, #584): the menu and the page beside it, with no bar across the top. On a phone the menu
     slides in over the page. The menu's button floats at the top left of every page. Its colours are the UI
     library's theme; it brings none of its own. -->
<script lang="ts">
	import { Button, Component } from '@layerd/ui';
	import type { Snippet } from 'svelte';
	import Float from './float.svelte';
	import Sidebar from './sidebar.svelte';
	import { isSideShown, isWide, shutSide, toggleSide } from './side.svelte';

	let { children }: { children: Snippet } = $props();
</script>

<Component class="theme-base fixed inset-0 flex overflow-hidden [text-size-adjust:100%]">
	{#if isWide()}
		{#if isSideShown()}
			<div class="relative shrink-0"><Sidebar /></div>
		{/if}
	{:else}
		<div
			class={[
				'absolute inset-y-0 left-0 z-40 transition-transform duration-200',
				isSideShown() ? 'shadow-2xl' : '-translate-x-full shadow-none'
			]}
			inert={!isSideShown()}
		>
			<Sidebar />
		</div>
		{#if isSideShown()}
			<button
				type="button"
				class="absolute inset-0 z-39 border-0 bg-scrim"
				aria-label="Close the menu"
				onclick={shutSide}
			></button>
		{/if}
	{/if}
	<div class="relative flex min-h-0 min-w-0 flex-1 flex-col">
		{@render children()}
		<Float side="left">
			<Button
				ghost
				variant="icon"
				icon="icon-[mdi--menu]"
				label={isSideShown() ? 'Hide the menu' : 'Show the menu'}
				aria-label={isSideShown() ? 'Hide the menu' : 'Show the menu'}
				aria-expanded={isSideShown()}
				onclick={toggleSide}
			/>
		</Float>
	</div>
</Component>
