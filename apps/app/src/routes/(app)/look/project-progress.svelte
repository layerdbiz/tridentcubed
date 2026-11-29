<script lang="ts">
	// PROTOTYPE (#161): a project's bar in its state's colour, with its percent, in every list row and the table.
	import { ProgressBar } from '@layerd/ui';
	import { STATUS, type ProjectType } from './look.data';
	import { getLook } from './look.state.svelte';

	let { project, isLight = false }: { project: ProjectType; isLight?: boolean } = $props();

	const look = getLook();

	const progress = $derived(look.progressOf(project));
</script>

<span class="flex w-full items-center gap-2">
	<ProgressBar
		value={progress}
		label="{project.title} progress"
		track={isLight ? 'bg-on-shade/25' : 'bg-secondary/[0.06]'}
		fill={STATUS[project.status].bar}
		class="flex-1"
		sm
	/>
	<span
		class="w-9 text-right text-xs font-semibold tabular-nums {isLight
			? 'text-on-shade'
			: 'text-secondary-400'}">{progress}%</span
	>
</span>
