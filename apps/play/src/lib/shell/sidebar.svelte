<!-- The shell's menu (#342, #584): the logo, a search box, and a tree of the folders and files on play, built from
     them, so a new folder or file shows here with nothing to add. Its sections fold away like the app's own menu
     sections, and so does every folder. Everything is a folder with at least a Main inside: a press on a folder's
     name opens its Main and unfolds it, and its arrow only folds. A press on a file's name opens it in the normal
     view; the device icon at the far right of the row opens the same file on the devices. The open file's whole row
     is lit as one piece. Sections start open and folders shut, but for the one the page is in, and this device keeps
     what was last set (Justin, 2026-12-02).
     Drawn with the UI library's pieces only: its Logo, Input, Accordion, Button and theme. -->
<script lang="ts">
	import { Accordion, Button, Component, Input, Logo } from '@layerd/ui';
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { readViews } from './current.svelte';
	import { SECTIONS } from './entries';
	import { keep, readKept } from './keep';
	import { shutSide } from './side.svelte';
	import { toFound, toTrail, toTree, type TreeFileType, type TreeType } from './tree';

	const KEEP_KEY = 'play:v3:menu';
	const DEVICES = 'icon-[mdi--monitor-cellphone]';
	const CHEVRON = 'icon-[mdi--chevron-down]';

	// The library's Accordion, dressed from outside as the app's menu sections are: the arrow points right while shut
	// and turns down as it slides open, and what it holds sits tight under it, with no foot.
	const FOLD =
		'[&>.accordion-head>.accordion-chevron]:-rotate-90 [&>.accordion-head>.accordion-chevron.rotate-180]:rotate-0 [&>.accordion-body]:space-y-0 [&>.accordion-body]:p-0 [&>.accordion-body>.accordion-foot]:hidden';
	/** A section: its name in small capitals, the arrow right after it. */
	const SECTION = `${FOLD} [&>.accordion-head]:gap-1 [&>.accordion-head]:px-[0.75em] [&>.accordion-head]:py-2 [&>.accordion-head>.accordion-chevron]:size-4 [&>.accordion-head>.accordion-chevron]:text-base-400`;
	/** A folder: the arrow first, then its name. */
	const FOLDER = `${FOLD} [&>.accordion-head]:gap-0 [&>.accordion-head]:p-0 [&>.accordion-head]:ps-[0.25em] [&>.accordion-head>.accordion-chevron]:order-first [&>.accordion-head>.accordion-chevron]:text-base-400`;

	const sections = SECTIONS.map((section) => ({
		...section,
		key: `section:${section.kind}`,
		tree: toTree(section.entries)
	}));

	let query = $state('');
	/** The sections and folders that are open. */
	const open = new SvelteSet<string>(readOpen());

	const isFinding = $derived(query.trim() !== '');
	const shown = $derived(
		sections.map((section) => ({ ...section, tree: toFound(section.tree, query) }))
	);

	/** The folders opened only to show the open page: they shut again when the page changes, and are not kept. */
	const pageOpened = new SvelteSet<string>();

	// The folders on the way to the open page are opened, so the lit row is always in view. One the viewer did not
	// open by hand shuts again when they move on, so the folders stay shut but for the one they are in.
	$effect(() => {
		const path = page.url.pathname;
		untrack(() => {
			for (const key of pageOpened) open.delete(key);
			pageOpened.clear();
			for (const section of sections) {
				const trail = toTrail(section.tree, path);
				if (!trail.length) continue;
				for (const key of [section.key, ...trail]) {
					if (open.has(key)) continue;
					open.add(key);
					pageOpened.add(key);
				}
			}
		});
	});

	$effect(() => {
		const kept = [...open].filter((key) => !pageOpened.has(key));
		keep(KEEP_KEY, JSON.stringify(kept));
	});

	function readOpen(): string[] {
		try {
			const kept: unknown = JSON.parse(readKept(KEEP_KEY) ?? '');
			if (Array.isArray(kept)) return kept.filter((key) => typeof key === 'string');
		} catch {
			// Nothing kept yet: the sections start open and the folders shut.
		}
		return SECTIONS.map((section) => `section:${section.kind}`);
	}

	/** The viewer folds or unfolds one by hand: that is kept. */
	function set(key: string, isOpen: boolean) {
		pageOpened.delete(key);
		if (isOpen) open.add(key);
		else open.delete(key);
	}

	/** A press on a folder's name unfolds it for as long as its page is open; only its arrow is kept. */
	function unfold(key: string) {
		if (open.has(key)) return;
		open.add(key);
		pageOpened.add(key);
	}

	function isHere(file: TreeFileType): boolean {
		return page.url.pathname === file.page && readViews().includes(file.option);
	}
</script>

<!-- One file: its name opens it in the normal view, the device icon opens it on the devices. The row is one piece,
     lit as one when the file is open. -->
{#snippet row(file: TreeFileType, label: string)}
	{@const here = isHere(file)}
	<Component
		class="flex items-center rounded-lg"
		primary={here}
		lite={here}
	>
		<Button
			href={file.href}
			{label}
			sm
			ghost
			primary={here}
			width="full"
			align="start"
			class="min-w-0 flex-1 [&_.btn-label]:text-start"
			aria-current={here ? 'page' : undefined}
			onclick={shutSide}
		/>
		{@render devices(file, label, here)}
	</Component>
{/snippet}

{#snippet devices(file: TreeFileType, label: string, here: boolean)}
	<Button
		href={file.devices}
		variant="icon"
		sm
		ghost
		primary={here}
		icon={DEVICES}
		label="Devices"
		aria-label="{label} on the devices"
		title="See {label} on the devices"
		class="shrink-0"
		onclick={shutSide}
	/>
{/snippet}

{#snippet folder(item: TreeType)}
	{@const main = item.main}
	<Accordion
		sm
		open={isFinding || open.has(item.key)}
		ontoggle={(isOpen) => set(item.key, isOpen)}
		icon={CHEVRON}
		label={main ? undefined : item.label}
		class="{FOLDER} {main ? '' : 'font-semibold [&>.accordion-head]:py-[0.5em]'}"
	>
		{#snippet controls()}
			{#if main}
				<Button
					href={main.href}
					label={item.label}
					sm
					ghost
					width="full"
					align="start"
					class="min-w-0 flex-1 font-semibold [&_.btn-label]:text-start"
					title="Open {item.label}"
					onclick={() => {
						unfold(item.key);
						shutSide();
					}}
				/>
				{@render devices(main, item.label, false)}
			{/if}
		{/snippet}
		<div class="ms-[0.85em] border-s border-base-200-800 ps-[0.3em]">
			{#each item.files as file (file.key)}
				{@render row(file, file.label)}
			{/each}
			{#each item.children as child (child.key)}
				{@render folder(child)}
			{/each}
		</div>
	</Accordion>
{/snippet}

<Component
	tag="nav"
	aria-label="Everything on play"
	class="theme-base flex h-full w-[272px] flex-col border-e border-base-200-800"
>
	<div
		class="flex shrink-0 flex-col gap-3 px-3 pt-3 pb-2"
		style:padding-top="max(0.75rem, env(safe-area-inset-top, 0px))"
	>
		<Logo
			mode="current"
			name="Playground"
			href="/"
			class="size-8"
			onclick={shutSide}
		/>
		<Input
			sm
			type="search"
			variant="icon text"
			label="Search"
			icon="icon-[mdi--magnify]"
			bind:value={query}
		/>
	</div>
	<div
		class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2"
		style:padding-bottom="max(1.5rem, env(safe-area-inset-bottom, 0px))"
	>
		{#each shown as section (section.kind)}
			<Accordion
				open={isFinding || open.has(section.key)}
				ontoggle={(isOpen) => set(section.key, isOpen)}
				icon={CHEVRON}
				class={SECTION}
			>
				{#snippet head()}
					<span class="text-[11px] font-bold tracking-[0.08em] text-base-500-400 uppercase"
						>{section.label}</span
					>
				{/snippet}
				<div class="pb-2">
					{#each section.tree as item (item.key)}
						{#if item.isPage && item.main}
							{@render row(item.main, item.label)}
						{:else}
							{@render folder(item)}
						{/if}
					{:else}
						<p class="m-0 px-[0.75em] text-sm text-base-500-400">
							{isFinding ? 'Nothing found' : 'None yet'}
						</p>
					{/each}
				</div>
			</Accordion>
		{/each}
	</div>
</Component>
