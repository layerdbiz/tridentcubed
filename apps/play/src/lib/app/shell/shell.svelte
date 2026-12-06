<!-- The play shell (#342, #584): the menu and the page beside it, with no bar across the top. On a phone the menu
     slides in over the page. While the menu is away its button floats at the top left of the page; while it is
     open, its close button is inside it, at the top (Justin, 2026-12-02). Its colours are the UI library's theme;
     it brings none of its own. In the Standalone view (`?view=standalone`, #641) there is no menu at all: the board
     shows the page alone. It wears Play's Chrome theme (`data-theme="play"`, src/theme.css, #674): the library's own
     theme variables, set for Play's frame only, since every page Play shows is in a frame of its own. -->
<script lang="ts">
	import { Button, Component } from '@layerd/ui';
	import { page } from '$app/state';
	import type { Snippet } from 'svelte';
	import Float from './shell-float.svelte';
	import Sidebar from '../menu/menu-sidebar.svelte';
	import { isSideShown, isWide, shutSide, toggleSide } from '../menu/menu.side.svelte';

	let { children }: { children: Snippet } = $props();

	const isAlone = $derived(page.url.searchParams.get('view') === 'standalone');
</script>

<Component
	data-theme="play"
	class="theme-base fixed inset-0 flex overflow-hidden [text-size-adjust:100%]"
>
	{#if isAlone}
		<!-- Standalone: no menu. -->
	{:else if isWide()}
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
		{#if !isAlone && !isSideShown()}
			<Float side="left">
				<Button
					ghost
					variant="icon"
					icon="icon-[mdi--menu]"
					label="Show the menu"
					aria-label="Show the menu"
					aria-expanded={false}
					onclick={toggleSide}
				/>
			</Float>
		{/if}
	</div>
</Component>
