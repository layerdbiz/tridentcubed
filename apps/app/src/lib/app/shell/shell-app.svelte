<script lang="ts">
	// The app: look B of the look prototype (#161), carried over whole as V1 (#180) without its prototype selector.
	// The look state and the rows state, with its sync loop, are the ones the app's layout made and started (#460, #497,
	// routes/(app)/+layout.svelte), which draws this once for every list's route (#498); this keeps them going while the
	// app is on screen. What is on screen rides in the address (look.utils.ts), so a reload or the back button lands on
	// the same place. What is saved (#183) goes back through the sync loop: the mapper
	// turns the state into rows, the loop sends the difference about a second after the last change, and the header's
	// cloud shows how that went. Coming back to the tab or opening a record takes in what others saved, while nothing
	// here waits to be sent.
	import '#lib/app/look/look.css';
	import { untrack } from 'svelte';
	import { afterPaint, Toast } from '@layerd/ui';
	import { goto, preloadCode } from '$app/navigation';
	import { page } from '$app/state';
	import {
		fetchProject,
		askInParts,
		getLook,
		getRows,
		openAddress,
		lookPlaceOf,
		lookRouteOf,
		toAddress,
		toProjectTake,
		toLookRows,
		downloadToast,
		photoToasts,
		ActivitySheet,
		toEmptyNote,
		ProjectStatusSheet as StatusSheet,
		ProjectTranslate as TranslateSheet,
		IS_TRANSLATING
	} from '#lib/app';
	import { getLoadingScreen } from '#lib/components';
	import Confirm from './shell-confirm.svelte';
	import SaveSheet from './shell-save.svelte';
	import Shell from './shell.svelte';

	// How many projects one request asks for at most (#480): a project holds about 30 KB of rows today, and Vercel
	// turns away an answer over 4.5 MB, so 25 stay well under it even for projects full of photos.
	const PROJECTS_PER_REQUEST = 25;

	const look = getLook();
	const rows = getRows();
	const sync = rows.sync;
	// The Loading screen (#486) waits for the projects' rows the first screen shows: the list's counts and the cards'
	// photos. A project opened from the address is its page's to wait for (#499).
	const loading = getLoadingScreen();

	// What keeps a percent under 100% (#305): the empty inputs the toast lists, read anew as each is filled in. Once
	// nothing is left, or the project is left, the toast is done and goes.
	const empties = $derived(look.empties);
	const emptyPanel = $derived(
		look.panels.find((panel) => panel.id === look.emptyFor?.panelId)?.name
	);
	$effect(() => {
		if (look.emptyFor && !empties.length) untrack(() => look.closeEmpty());
	});

	// Any change to what saves: the sync loop sends it a second after the last one.
	$effect(() => {
		JSON.stringify(toLookRows(rows));
		untrack(() => sync.notice());
	});

	// Opening a record takes in what others saved to it.
	$effect(() => {
		if (look.screen !== 'record' || !look.record) return;
		untrack(() => void sync.refresh());
	});

	// The Cards view shows each project's photos, and those are among the rows a project loads as it opens. So
	// while the cards are on screen, every project not loaded yet is loaded, saying nothing if one does not come
	// (Justin, 2026-11-17: after a reload, "all I see is a bunch of no photos yet"). #350: every list of projects
	// shows how many photos, videos, PDFs and spreadsheets each holds, counted from those rows too, so the list, the
	// board and a record's own projects load them as the cards do. #480: they are asked for together, so
	// `fetchProject` (a `query.batch`) sends them as one request, or one for every PROJECTS_PER_REQUEST side by side,
	// and each request's projects are taken in as one merge, so the screens and the sync loop work them out once, not
	// once a project.
	let isFilling = false;
	$effect(() => {
		const isProjects = look.screen === 'dashboard' && look.dataset === 'projects';
		if (!isProjects && look.screen !== 'record') return;
		const ids = rows.projects
			.filter((project) => !rows.isLoaded(project.id))
			.map((each) => each.id);
		if (ids.length) untrack(() => loading.holdUntil(fill(ids)));
	});

	async function fill(ids: string[]) {
		if (isFilling) return;
		isFilling = true;
		await afterPaint();
		await askInParts(
			ids,
			(id) => fetchProject(id),
			PROJECTS_PER_REQUEST,
			(asked, answers) => {
				const takes = answers.flatMap((found, index) =>
					found
						? (toProjectTake(look, rows, asked[index], found, {
								wasLoaded: false,
								isQuiet: true
							}) ?? [])
						: []
				);
				if (!takes.length) return;
				sync.merge(
					takes.flatMap((each) => each.rows),
					(row) => takes.some((each) => each.isPart(row)),
					() => {
						for (const each of takes) each.take();
					}
				);
			}
		);
		isFilling = false;
	}

	// A change that did not save says so wherever the User is, not only beside a cloud.
	$effect(() => {
		if (sync.state !== 'failed') return;
		const reason = sync.reason;
		untrack(() => look.say(`Not saved: ${reason}`));
	});

	// What is on screen goes into the address. Opening another screen, project or record is a new history entry, so
	// the back button returns to the one before; a tab, view or panel change replaces the entry it is on, and so does
	// another list (#498), a swipe or a menu pick. The place is the look state's, as it was last written: a place the
	// address named that is not there (a deleted project) is put right in the same entry, so Back does not return to
	// it. A project has its own route (#499), whose page opens it, so opening, changing or leaving a project goes
	// through Kit's router, keeping the scroll and the focus where they are; every other change is a shallow one,
	// another list's path too: the app's layout already draws every list, so the router has nothing to do, and running
	// it made the swipe from Projects to Customers slower on a phone (#498's speed check).
	let place = lookPlaceOf(look);
	$effect(() => {
		const url = toAddress(look, new URL(location.href));
		const now = lookPlaceOf(look);
		const isNewPlace = now !== place;
		place = now;
		if (url.href === location.href) return;
		const isNewRoute = lookRouteOf(url.pathname) !== lookRouteOf(untrack(() => page.url.pathname));
		if (isNewRoute) goto(url, { replace: !isNewPlace, reset: false });
		else goto(url, { shallow: true, replace: !isNewPlace });
	});

	// A project's page (#499) comes with the app, so opening one waits on nothing more from the server.
	$effect(() => {
		void preloadCode('/(app)/projects/[project]/[[tab=tab]]');
	});

	// The back and forward buttons: the browser has already moved to the address, so its place goes back on screen.
	function onpopstate() {
		openAddress(look, rows, new URL(location.href));
	}

	// Leaving or closing the tab while something is not saved asks first.
	function onbeforeunload(event: BeforeUnloadEvent) {
		if (sync.isPending) event.preventDefault();
	}

	// While the tab is shown, take in what others saved once a minute: their online dots come from when they were
	// last in the app, and this User's own request stamps them as seen (story 26).
	$effect(() => sync.keepFresh({ isVisible: () => document.visibilityState === 'visible' }));

	// Back on the tab: take in what others saved meanwhile.
	function onvisibilitychange() {
		if (document.visibilityState === 'visible') void sync.refresh();
	}
</script>

<svelte:window
	{onpopstate}
	{onbeforeunload}
/>
<svelte:document {onvisibilitychange} />

<div class="look font-sans text-secondary [color-scheme:light]">
	<Shell />
	<StatusSheet />
	<ActivitySheet />
	{#if IS_TRANSLATING && look.translateFor && rows.workspaces[look.translateFor]}
		<TranslateSheet
			projectId={look.translateFor}
			onclose={() => (look.translateFor = undefined)}
		/>
	{/if}
	<Confirm />
	<SaveSheet />
</div>

<!-- The toasts, one over the other (#293): the download's progress (#240), one for each set of photos picked
     together, what keeps a percent under 100% (#305), then the short notes. -->
<div
	class="pointer-events-none fixed inset-x-0 bottom-28 z-[90] flex flex-col items-center gap-2 px-4 md:bottom-20"
>
	<Toast
		progress={downloadToast()}
		label="Download PDF"
	/>
	{#each photoToasts() as toast (toast)}
		<Toast
			progress={toast}
			label="Upload photos"
		/>
	{/each}
	{#if look.recordEmpties}
		<!-- A Team member's, from their Edit (record-team-edit.svelte). -->
		<Toast
			text={look.recordEmpties.note}
			items={look.recordEmpties.items}
			onclose={look.recordEmpties.onclose}
		/>
	{:else}
		<Toast
			text={toEmptyNote(empties.length, emptyPanel)}
			items={empties.map((input) => ({ label: input.text, onclick: () => look.openInput(input) }))}
			onclose={() => look.closeEmpty()}
		/>
	{/if}
	<Toast text={look.toast} />
</div>
