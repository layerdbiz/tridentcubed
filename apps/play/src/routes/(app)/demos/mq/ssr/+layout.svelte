<!-- The MQ demo drawn on the server (ADR 0002): `Mq` shows its loading screen until the browser has measured the
     window, then the page. Play's own menu lists it; it has no menu of its own (Justin, 2026-12-05). -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Mq } from '@layerd/ui';

	type LayoutProps = { children: Snippet };
	let { children }: LayoutProps = $props();
</script>

<Mq
	loading="zoom"
	delay={2000}
	duration={300}
>
	Loading...
</Mq>

{@render children()}
