<script lang="ts">
	/**
	 * @tags loading, spinner, busy
	 */
	// The Spinner (#486): the one turning ring that says something is on its way. It is one animated picture,
	// spinner.gif beside it, that every place shares, so every spinner on the screen turns in step, and a browser
	// keeps a picture turning while the app is busy, where a ring drawn by code stutters (Justin, 2026-11-29). The
	// page shows the same picture before the app has started (src/app.html, its address filled in by
	// src/hooks.server.ts), so the Loading screen takes over from it without a jump.
	//
	// Its look is set from outside (Justin, 2026-11-26): it is the base component, and `size` and `class` land on the
	// picture. It is as tall as its place's words until a class sizes it. The ring is the theme's quiet grey on the
	// surface's white, drawn into the picture.
	import { Component, type ComponentProps, type ComponentReturn } from '@layerd/ui';
	import spinner from './spinner.gif';

	let props: ComponentProps = $props();
</script>

<Component {...props}>
	{#snippet component({ props: attrs }: { props: ComponentReturn })}
		<img
			{...attrs}
			class="spinner {attrs.class ?? ''}"
			src={spinner}
			alt=""
			aria-hidden="true"
		/>
	{/snippet}
</Component>

<style lang="postcss">
	@reference "#ui.css";

	/* As tall as the words around it, in the components layer, where a place's own size class beats it. */
	@layer components {
		:global(.spinner) {
			display: inline-block;
			width: 1em;
			height: 1em;
			flex-shrink: 0;
		}
	}
</style>
