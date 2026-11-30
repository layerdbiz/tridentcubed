<script lang="ts">
	// The Report Generator V1 (#180): the look prototype's screens (#161, branch prototype/161-look-claude-prototype)
	// carried across whole as the app. This layout makes the app's one rows state (#497: the copy of the rows, who is
	// signed in and the sync loop) and its one look state (#460: where the User is) and sets them, so every piece
	// inside reads them (`getRows()`, `getLook()`), and none is handed them. It then starts what the app starts: the
	// organization's lists (#183) and who is signed in (#185) come from the server, the rows state takes them in, and
	// the address says what is on screen (look.utils.ts). Only then is the app drawn, so no piece meets a state with
	// nothing in it. The app is drawn here, once, the menu and the Dashboard with every screen over them, and the
	// page inside draws nothing (#498): changing lists, which are each their own route (`/customers`), changes only the
	// address, never what is drawn. It also names the browser tab after what is on screen. What's New (#363) is
	// here, in the signed-in app only, so it never shows on the login page. It opens once the app is on screen, when a
	// release is new to this device, and the moment a newer version is out: its button is the one way to update
	// (Justin, 2026-11-27: no "New version, tap to update" note).
	// The Loading screen (#486, library) covers all of it while the app starts and stays until the first screen is
	// whole: this layout holds it until the lists, who is signed in and the release history are here, and each piece
	// on the first screen holds it until it is whole (the shell's list, the map, a project's rows). It then fades out
	// once, and What's New may open only after it.
	import { page } from '$app/state';
	import {
		fetchSelf,
		fetchLists,
		saveRows,
		RowsState,
		setRows,
		whatsNew,
		WhatsNew,
		FOLD_LOOK,
		LookState,
		setLook,
		openAddress,
		ShellApp
	} from '#lib';
	import {
		Button,
		Icon,
		LoadingScreen,
		LoadingScreenState,
		mq,
		setLoadingScreen
	} from '@layerd/ui';

	let { children } = $props();

	const SECTIONS: Record<string, string> = {
		projects: 'Projects',
		customers: 'Customers',
		team: 'Team',
		transport: 'Transport Mode',
		facilities: 'Facilities',
		admin: 'Admin'
	};

	// What is saved (#183) starts from the server's rows and goes back through the rows state's sync loop, which sends
	// the difference (lib/shell/shell-app.svelte tells it of each change). The server and the screen are handed in:
	// the save command, the lists asked again, the note a change shows and the word that a project left.
	const rows = setRows(
		new RowsState({
			send: (batch) => saveRows(batch),
			fetch: fetchListsAgain,
			say: (message) => look.say(message),
			onlose: (projects) => look.lose(projects)
		})
	);
	const look = setLook(new LookState(rows));
	const loading = setLoadingScreen(new LoadingScreenState());

	async function fetchListsAgain() {
		const lists = fetchLists();
		await lists.refresh();
		return await lists;
	}

	// Whether the app has started: its lists are in and its page is drawn.
	let isStarted = $state(false);
	const started = start();
	// A failure lets go of it too, so the way to try again shows.
	loading.holdUntil(started);

	async function start() {
		const [lists, self] = await Promise.all([fetchLists(), fetchSelf()]);
		rows.start(lists, self);
		openAddress(look, rows, page.url);
		// The release history: the bell counts a new release among its Notifications.
		loading.holdUntil(whatsNew.start());
		isStarted = true;
	}

	// The name of the page on screen, as its own header would say it.
	const name = $derived.by(() => {
		if (!isStarted) return '';
		if (look.adding) return 'Add';
		if (look.screen === 'settings') return 'Organization';
		// Each User's own Settings; before #498 it read the open project's name, and with no project yet the app
		// stopped on the Whoops page.
		if (look.screen === 'account') return 'Settings';
		if (look.screen === 'record' && look.record) return look.record.key;
		if (look.screen === 'dashboard') return SECTIONS[look.navSection] ?? 'Projects';
		if (look.tab === 'preview' && mq.sm) return 'Preview';
		return look.project?.title ?? '';
	});
</script>

<svelte:head><title>{name || 'Report Generator'} · Trident Cubed</title></svelte:head>

{#await started}
	<!-- Past the Loading screen's time limit, the lists are still on their way. -->
	{#if loading.isLifted}
		<div
			class="flex min-h-dvh items-center justify-center"
			role="status"
			aria-label="Loading"
		>
			<Icon
				icon="icon-[svg-spinners--ring-resize]"
				class="size-8 text-base-400"
			/>
		</div>
	{/if}
{:then}
	<ShellApp />
	{@render children()}
	{#if loading.isLifted}
		<WhatsNew
			save={rows.sync}
			fold={FOLD_LOOK}
		/>
	{/if}
{:catch}
	<div class="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
		<p class="text-base-600">
			The app could not load its data. Check the connection and try again.
		</p>
		<Button
			secondary
			heavy
			sm
			label="Try again"
			onclick={() => location.reload()}
		/>
	</div>
{/await}
<LoadingScreen />
