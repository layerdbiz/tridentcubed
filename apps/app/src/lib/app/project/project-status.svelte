<script lang="ts">
	// The status pill on a project's Page (#376): the status in its colour, and a tap opens the library's Menu of every
	// status in the order a project moves through them, each with its dot and a tick by the one it is now. A pick goes
	// through the app's own status change (rows.setStatus), which saves it, says so, and keeps archiving to an Admin.
	// The Change Status sheet (project-status-sheet.svelte) stays for the ⋮ menu's Change Status.
	import { STATUS, type ProjectType, getRows, STATES } from '#lib/app';
	import { Chip, Menu, type MenuOptionType } from '@layerd/ui';

	let { project }: { project: ProjectType } = $props();

	const rows = getRows();

	const OPTIONS: MenuOptionType[] = STATES.map((status) => ({
		id: status,
		label: status,
		dot: STATUS[status].dot
	}));
</script>

<Menu
	label="Change Status"
	value={project.status}
	options={OPTIONS}
	align="left"
	onpick={(status) => rows.setStatus(project, status as ProjectType['status'])}
>
	{#snippet trigger()}
		<Chip
			title="Change Status"
			class="gap-1 py-1 pr-2 pl-3 text-xs font-semibold text-on-shade {STATUS[project.status].bar}"
			>{project.status}<span class="icon-[mdi--chevron-down] size-4"></span></Chip
		>
	{/snippet}
</Menu>
