<!-- Every demo's page (#668): only the demo, with room at its sides, scrolling as a whole. Play's own menu and App
     Bar are drawn around it by the (app) layout; the old menu the demos had of their own is gone (Justin, 2026-12-05:
     "we only have one sidebar"). -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Component } from '@layerd/ui';

	type LayoutProps = { children: Snippet };
	let { children }: LayoutProps = $props();
</script>

<Component
	tag="main"
	rails="gutter-lg"
	class="py-10"
>
	{@render children()}
</Component>
