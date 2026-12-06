<script lang="ts">
	/**
	 * @tags loading, cover, start, status
	 */
	// The Loading screen (glossary, #486): the cover over the whole app while it starts. It stays until the first
	// screen is all there, then fades out once and shows that screen complete; nothing on the screen fades in after it
	// (Justin, 2026-11-29, #448). What it waits for is its state (loading-screen.svelte.ts): the place that draws it
	// makes one with `setLoadingScreen`, and each piece that is not whole yet holds it with `getLoadingScreen().hold()`.
	// It lifts at its time limit (10 seconds) whatever still holds it, so a bad connection never keeps anyone
	// behind it; what is late then comes in its place with no fade. Taps reach the screen the moment it starts to fade.
	//
	// Its look is set from outside (Justin, 2026-11-26): it is the base component, and `color`, `appearance`, their
	// shorthands and `class` land on the cover, which is the theme's surface until it is given a look. Its spinner is
	// the Spinner (atoms/spinner), the one turning picture every place shares, its quiet grey drawn into it, the same
	// the page shows before the app has started (src/app.html), so the cover takes over from that one without a
	// jump; `spinner` sizes it.
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import { Component, type ComponentProps, type ComponentReturn } from '@layerd/ui';
	import {
		getLoadingScreen,
		LOADING_SCREEN_LIMIT_MS,
		Spinner,
		type LoadingScreenState
	} from '#lib/components';

	export interface LoadingScreenProps extends Omit<ComponentProps, 'label'> {
		/** What it waits for; the one the place that draws it set with `setLoadingScreen` unless given. */
		loading?: LoadingScreenState;
		/** Read out while it shows. */
		label?: string;
		/** Any base prop for its spinner: a size, a class. */
		spinner?: ComponentProps;
	}

	const context = getLoadingScreen();

	let {
		loading = context,
		label = 'Loading',
		spinner = {},
		...props
	}: LoadingScreenProps = $props();

	// Drawn, it lifts once nothing holds it, or at its time limit, counted from now.
	onMount(() => {
		void loading.settle();
		const timer = setTimeout(() => loading.lift(), LOADING_SCREEN_LIMIT_MS);
		return () => clearTimeout(timer);
	});
</script>

<Component {...props}>
	{#snippet component({ props: root }: { props: ComponentReturn })}
		{@const { class: look = '', ...layer } = root}
		{#if !loading.isLifted}
			<div
				{...layer}
				class="fixed inset-0 z-[100] flex items-center justify-center {/\btheme-/.test(look)
					? ''
					: 'bg-surface'} {look}"
				role="status"
				aria-label={label}
				data-loading-screen
				out:fade={{ duration: 300 }}
			>
				<Spinner
					class="size-[2em]"
					{...spinner}
				/>
			</div>
		{/if}
	{/snippet}
</Component>
