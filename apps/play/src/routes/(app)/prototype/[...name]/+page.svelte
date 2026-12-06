<script lang="ts">
	import { Board } from '#lib/app';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

{#key data.entry.href}
	<Board entry={data.entry} />
{/key}
