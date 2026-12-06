<!-- Everything Play shows, inside Play (#342, #668). A docs page or a demo is its own route (`docs/<name>`,
     `demos/<name>`, Justin, 2026-12-05: "whenever I create a demo, I kind of want the freedom to go in and do whatever
     I want"), and it is also where Play shows it: at its address this layout draws Play's menu and App Bar with the
     page in a frame, and the frame loads the same address with `?frame=on`, which draws only the page. Every other
     page here (a prototype, a component, a site) is Play's own and draws its board itself. Play is drawn only in the
     browser; a demo drawn on the server (`demos/mq/ssr`) is drawn there only in its frame. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { browser } from '$app/env';
	import { page } from '$app/state';
	import { Board, FRAME, findFramed, Shell } from '#lib/app';

	let { children }: { children: Snippet } = $props();

	const isFrame = $derived(page.url.search.slice(1).split('&').includes(FRAME));
	const framed = $derived(isFrame ? undefined : findFramed(page.url.pathname));
</script>

{#if isFrame}
	{@render children()}
{:else if browser}
	<Shell>
		{#if framed}
			{#key framed.href}
				<Board entry={framed} />
			{/key}
		{:else}
			{@render children()}
		{/if}
	</Shell>
{/if}
