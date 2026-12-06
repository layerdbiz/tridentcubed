<!-- Any address on the screens (#584, #653): `/site?url=<address>` shows a page from anywhere like one of play's own,
     in each theme and on each device the Controls pick. A public site is passed through play, so it is measured too
     (`lib/site/site.through.ts`). The menu's "Open an address" box brings the viewer here. -->
<script lang="ts">
	import { Component } from '@layerd/ui';
	import { page } from '$app/state';
	import { Board, toAddress, toAddressEntry } from '#lib/app';

	const address = $derived(toAddress(page.url.searchParams.get('url') ?? '', location.origin));
	const entry = $derived(address ? toAddressEntry(address) : null);
</script>

{#if entry}
	{#key entry.href}
		<Board {entry} />
	{/key}
{:else}
	<Component class="theme-base grid min-h-0 flex-1 place-items-center p-6 text-center">
		<p class="m-0 max-w-[36ch] text-sm text-base-500-400">
			No address to open. Type one into "Open an address" in the menu, such as tridentcubed.com or
			localhost:5173.
		</p>
	</Component>
{/if}
