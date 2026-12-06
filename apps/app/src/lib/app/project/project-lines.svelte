<script lang="ts">
	// PROTOTYPE (#161) run 18: what a project says about itself, written once (Justin, 2026-11-10: the card should
	// "look exactly like the list view"): its title and team, its Project Type as a label, where it goes, and its
	// progress. The list row shows it on white and the card lays the same lines over its photo (`isLight`). The label
	// line keeps its height when there is no type, so every row is as tall as the next.
	// #350 (Justin, 2026-11-27): the type line ends with how many photos, videos, PDFs and spreadsheets the project
	// holds, once its panels have loaded (shell-app.svelte loads them while a list shows).
	import { Stack } from '@layerd/ui';
	import { RecordLabels as Chips, type ProjectType, getRows, facesOf } from '#lib/app';
	import { countsOf } from './project.counts';
	import FileCounts from './project-counts.svelte';
	import ProjectProgress from './project-progress.svelte';
	import ProjectRoute from './project-route.svelte';

	let { project, isLight = false }: { project: ProjectType; isLight?: boolean } = $props();

	const rows = getRows();

	const isArchived = $derived(project.status === 'Archived');
	const count = $derived(countsOf(rows.workspaces[project.id] ?? []));
</script>

<span class="block min-w-0 flex-1 space-y-1">
	<span class="flex items-center justify-between gap-2">
		<span class="truncate font-medium {isLight ? 'text-on-shade' : 'text-secondary'}"
			>{project.title}</span
		>
		<Stack
			items={facesOf(project.team, { isMuted: isArchived })}
			size={22}
			max={3}
		/>
	</span>
	<span class="flex h-[19px] items-center justify-between gap-2">
		<Chips
			labels={project.type ? [project.type] : []}
			{isLight}
		/>
		<FileCounts
			{count}
			{isLight}
		/>
	</span>
	<ProjectRoute
		{project}
		{isLight}
	/>
	<ProjectProgress
		{project}
		{isLight}
	/>
</span>
