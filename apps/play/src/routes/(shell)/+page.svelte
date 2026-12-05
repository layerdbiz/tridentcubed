<!-- play's first page (#584): Welcome, which says in plain words what is here and how it works. -->
<script lang="ts">
	import { Board, findEntry } from '#lib';

	const entry = findEntry('docs', 'welcome');
</script>

{#if entry}
	<Board {entry} />
{/if}
