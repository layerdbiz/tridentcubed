<script lang="ts">
	// The Report Generator V1 (#180): the look prototype's screens (#161, branch prototype/161-look-claude-prototype)
	// carried across whole as the app. This layout makes the app's one look state and its one sync loop (#460) and sets
	// them, so every piece inside reads them (`getLook()`), and none is handed them. It then starts what the app
	// starts: the organization's lists (#183) and who is signed in (#185) come from the server, the sync loop takes the
	// lists in, and the address says what is on screen (look.utils.ts). Only then is the page drawn, so no piece meets
	// a look state with nothing in it. It also names the browser tab after what is on screen. What's New (#363) is
	// here, in the signed-in app only, so it never shows on the login page. It opens once the app is on screen, when a
	// release is new to this device, and the moment a newer version is out: its button is the one way to update
	// (Justin, 2026-11-27: no "New version, tap to update" note).
	import { page } from '$app/state';
	import { fetchSelf } from '#lib/auth/auth.remote.js';
	import { fetchLists, saveRows } from '#lib/rows/rows.remote.js';
	import { setSyncLoop, SyncLoop } from '#lib/rows/rows.state.svelte.js';
	import { whatsNew } from '#lib/releases/releases.state.svelte.js';
	import WhatsNew from '#lib/releases/whats-new.svelte';
	import { Button, mq } from '@layerd/ui';
	import { FOLD_LOOK } from './look/fold';
	import { LookState, setLook } from './look/look.state.svelte';
	import { openAddress } from './look/look.utils';
	import { takeReads, takeRows, toLookRows } from './look/mapper';

	let { children } = $props();

	const SECTIONS: Record<string, string> = {
		projects: 'Projects',
		customers: 'Customers',
		team: 'Team',
		transport: 'Transport Mode',
		facilities: 'Facilities',
		admin: 'Admin'
	};

	const look = setLook(new LookState());
	// What is saved (#183) starts from the server's rows and goes back through the sync loop: the mapper turns the
	// state into rows, and the loop sends the difference (look/look.svelte tells it of each change).
	const sync = setSyncLoop(
		new SyncLoop({
			read: () => toLookRows(look),
			take: (taken) => takeRows(look, taken),
			takeReads: (reads) => takeReads(look, reads),
			send: (batch) => saveRows(batch),
			fetch: async () => {
				const lists = fetchLists();
				await lists.refresh();
				return await lists;
			}
		})
	);

	// Whether the app has started: its lists are in and its page is drawn.
	let isStarted = $state(false);
	const started = start();

	async function start() {
		const [rows, self] = await Promise.all([fetchLists(), fetchSelf()]);
		// Who is signed in (#185), before the rows are taken in, so their own Team record is known as they are.
		look.userId = self.userId;
		look.role = self.role ?? '';
		look.isSuperAdmin = self.isSuperAdmin;
		sync.load(rows);
		look.sync = sync;
		openAddress(look, page.url.searchParams);
		whatsNew.start();
		isStarted = true;
	}

	// The name of the page on screen, as its own header would say it.
	const name = $derived.by(() => {
		if (!isStarted) return '';
		if (look.adding) return 'Add';
		if (look.screen === 'settings') return 'Organization';
		if (look.screen === 'record' && look.record) return look.record.key;
		if (look.screen === 'dashboard') return SECTIONS[look.navSection] ?? 'Projects';
		if (look.tab === 'preview' && mq.sm) return 'Preview';
		return look.project.title;
	});
</script>

<svelte:head><title>{name || 'Report Generator'} · Trident Cubed</title></svelte:head>

{#await started}
	<div
		class="flex min-h-dvh items-center justify-center"
		role="status"
	>
		<span class="icon-[svg-spinners--ring-resize] size-8 text-base-400"></span>
		<span class="sr-only">Loading</span>
	</div>
{:then}
	{@render children()}
	<WhatsNew
		save={sync}
		fold={FOLD_LOOK}
	/>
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
