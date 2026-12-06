<script lang="ts">
	// A project at its own address (#499): its Page at `/projects/<id>`, its Edit at `/projects/<id>/edit` and its
	// Preview at `/projects/<id>/preview`. The page hands the id to the project query, so the project's rows join the
	// copy, and the first screen waits for them behind the Loading screen. The app's layout draws the project over the
	// Dashboard, as it draws every list (lib/app/shell/shell-app.svelte), until the look state is gone. A project that is
	// not there asks for nothing: the address opens Projects. Opening it shows in an Admin's Activity too (#306): an
	// opening again soon after counts once.
	import { untrack } from 'svelte';
	import { getLook, getRows, noteActivity, openProject } from '#lib/app';
	import { getLoadingScreen } from '#lib/components';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();

	const look = getLook();
	const rows = getRows();
	const loading = getLoadingScreen();

	$effect(() => {
		const id = params.project;
		untrack(() => {
			if (!rows.projects.some((project) => project.id === id)) return;
			loading.holdUntil(openProject(look, rows, id));
			noteActivity({ kind: 'open', projectId: id });
		});
	});
</script>
