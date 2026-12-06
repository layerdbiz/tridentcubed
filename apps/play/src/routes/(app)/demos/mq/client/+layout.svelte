<!-- The MQ demo drawn only in the browser (ADR 0002). Play's own menu lists it; it has no menu of its own (Justin,
     2026-12-05). -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Mq } from '@layerd/ui';

	type LayoutProps = { children: Snippet };
	let { children }: LayoutProps = $props();
</script>

<Mq />

{@render children()}
