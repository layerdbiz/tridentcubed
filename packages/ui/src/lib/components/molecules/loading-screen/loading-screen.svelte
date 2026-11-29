<script lang="ts">
	/**
	 * @tags loading, cover, start, status
	 */
	// The Loading screen (glossary, #486): the cover over the whole app while it starts. It stays until the first
	// screen is all there, then fades out once and shows that screen complete; nothing on the screen fades in after it
	// (Justin, 2026-11-29, #448). What it waits for is its state (loading-screen.svelte.ts): the place that draws it
	// makes one with `setLoadingScreen`, and each piece that is not whole yet holds it with `getLoadingScreen().hold()`.
	// It lifts at its time limit (`limit`, 10 seconds) whatever still holds it, so a bad connection never keeps anyone
	// behind it; what is late then comes in its place with no fade. Taps reach the screen the moment it starts to fade.
	//
	// Its look is set from outside (Justin, 2026-11-26): it is the base component, and `color`, `appearance`, their
	// shorthands and `class` land on the cover, which is the theme's surface with a quiet grey spinner until it is
	// given a look. The spinner is the library Icon, in the cover's words' colour, reached through `spinner`.
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import {
		Component,
		getLoadingScreen,
		Icon,
		LOADING_SCREEN_LIMIT_MS,
		type ComponentProps,
		type ComponentReturn,
		type IconProps,
		type LoadingScreenState
	} from '@layerd/ui';

	export interface LoadingScreenProps extends Omit<ComponentProps, 'label'> {
		/** What it waits for; the one the place that draws it set with `setLoadingScreen` unless given. */
		loading?: LoadingScreenState;
		/** Read out while it shows. */
		label?: string;
		/** How long it stays at most, in milliseconds. */
		limit?: number;
		/** How long it takes to fade out, in milliseconds. */
		duration?: number;
		/** Any Icon prop for its spinner: another icon, a size. */
		spinner?: Partial<IconProps>;
	}

	const context = getLoadingScreen();

	let {
		loading = context,
		label = 'Loading',
		limit = LOADING_SCREEN_LIMIT_MS,
		duration = 300,
		spinner = {},
		...props
	}: LoadingScreenProps = $props();

	// Drawn, it lifts once nothing holds it, or at its time limit, counted from now.
	onMount(() => {
		void loading.settle();
		const timer = setTimeout(() => loading.lift(), limit);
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
					: 'bg-surface text-base-400'} {look}"
				role="status"
				aria-label={label}
				out:fade={{ duration }}
			>
				<Icon
					icon="icon-[svg-spinners--ring-resize]"
					class="size-8"
					{...spinner}
				/>
			</div>
		{/if}
	{/snippet}
</Component>
