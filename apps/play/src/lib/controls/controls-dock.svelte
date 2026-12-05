<!-- The Controls (#342, #584; Justin, 2026-12-02). On a desktop they are a panel the whole height of the page that
     slides in from the right and sits beside the page, as the menu does on the left. On a phone they rise from the
     bottom as a sheet that leaves the page live (sheet.svelte). Library pieces and the theme only. -->
<script lang="ts">
	import { Button, Component } from '@layerd/ui';
	import type { Snippet } from 'svelte';
	import { fly } from 'svelte/transition';
	import Sheet from './controls-sheet.svelte';
	import { isWide } from '../menu/menu.side.svelte';

	type DockProps = {
		isOpen: boolean;
		/** On a phone, the room the open sheet takes at the bottom, in pixels; nothing on a desktop. */
		rest?: number;
		children: Snippet;
	};

	let { isOpen = $bindable(), rest = $bindable(0), children }: DockProps = $props();
</script>

{#if isOpen}
	{#if isWide()}
		<div
			class="h-full shrink-0"
			transition:fly={{ x: 320, duration: 200 }}
		>
			<Component
				tag="aside"
				aria-label="Controls"
				class="theme-base flex h-full w-[300px] flex-col border-s border-base-200-800"
			>
				<div class="flex shrink-0 items-center gap-2 py-1 ps-4 pe-1">
					<b class="flex-1 text-sm">Controls</b>
					<Button
						ghost
						sm
						variant="icon"
						icon="icon-[mdi--close]"
						label="Close the controls"
						aria-label="Close the controls"
						onclick={() => (isOpen = false)}
					/>
				</div>
				<div class="min-h-0 flex-1 overflow-y-auto overscroll-contain">{@render children()}</div>
			</Component>
		</div>
	{:else}
		<Sheet
			label="Controls"
			bind:rest
			onclose={() => (isOpen = false)}
		>
			{@render children()}
		</Sheet>
	{/if}
{/if}
