<!-- The shell's menu (#342, #584): the logo with the menu's close button beside it, a search box, and a tree of the
     folders and files on play, built from them, so a new folder or file shows here with nothing to add. Its sections
     fold away like the app's own menu sections. Everything under them is a folder with at least one file inside,
     drawn with a folder icon, shut or open, and it works like an accordion (Justin, 2026-12-02): a press anywhere on
     a shut folder opens it and goes to its first file, with the menu staying open so the viewer can go on down into
     it; a press on an open one shuts it. An open folder sits on a soft background, with no lines. A press on a
     file's name opens it and shuts the menu on a phone. Where a press opens a page, filling the page or on the
     screens, is the Controls' choice. The small arrow at the far right of a row opens the same thing on a page of
     its own in a new tab; a phone always shows it, a desktop when the row is pointed at. The open file's whole row
     is lit as one piece. Sections start open and folders shut, but for the one the page is in, and this device
     keeps what was folded by hand. Under the search box, "Open an address" takes any address, another app's or
     the viewer's own computer's, and shows it on the screens like a page of play (`menu.address.ts`); the last few opened
     are listed first, under Addresses.
     Drawn with the UI library's pieces only: its Logo, Input, Accordion, Button and theme. -->
<script lang="ts">
	import { Accordion, Button, Chip, Component, Input, Logo } from '@layerd/ui';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { SITE_PAGE, toAddress, toAddressLabel, toRecent, toSiteHref } from './menu.address';
	import { readMoved, readViews } from '../shell/shell.current.svelte';
	import { fromThrough } from '../site/site.through';
	import { SECTIONS } from '../catalog/catalog.entries';
	import { keep, readKept } from '../shell/shell.keep';
	import { joinAddress, toggle } from '../controls/controls.settings';
	import { opensScreens, shutSide, toggleSide } from './menu.side.svelte';
	import { toFound, toRows, toTrail, toTree, type TreeFileType, type TreeType } from './menu.tree';

	const KEEP_KEY = 'play:v3:menu';
	/** The addresses opened from the menu's box, the newest first. */
	const ADDRESS_KEY = 'play:v4:addresses';
	const ADDRESSES = 'section:address';
	const ALONE = 'icon-[mdi--arrow-top-right]';
	const CHEVRON = 'icon-[mdi--chevron-down]';
	const FOLDER_SHUT = 'icon-[mdi--folder-outline]';
	const FOLDER_OPEN = 'icon-[mdi--folder-open-outline]';

	// The library's Accordion, dressed from outside as the app's menu sections are: the arrow points right while shut
	// and turns down as it slides open, and what it holds sits tight under it, with no foot.
	const FOLD =
		'[&>.accordion-head>.accordion-chevron]:-rotate-90 [&>.accordion-head>.accordion-chevron.rotate-180]:rotate-0 [&>.accordion-body]:space-y-0 [&>.accordion-body]:p-0 [&>.accordion-body>.accordion-foot]:hidden';
	/** A section: its name in small capitals, the arrow right after it. */
	const SECTION = `${FOLD} [&>.accordion-head]:gap-1 [&>.accordion-head]:px-3 [&>.accordion-head]:py-2 [&>.accordion-head>.accordion-chevron]:size-4 [&>.accordion-head>.accordion-chevron]:text-base-400`;
	/** A folder: a folder icon first, its left edge under the section name's first letter, then its name. */
	const FOLDER = `${FOLD} [&>.accordion-head]:ps-3 [&>.accordion-head>.accordion-chevron]:order-first [&>.accordion-head>.accordion-chevron]:size-[1.1em] [&>.accordion-head>.accordion-chevron]:rotate-0 [&>.accordion-head>.accordion-chevron.rotate-180]:rotate-0`;
	/** A shut folder's icon is quiet; an open one's is the theme's blue, so the open folder is seen at once. */
	const ICON_SHUT = '[&>.accordion-head>.accordion-chevron]:text-base-500-400';
	const ICON_OPEN = '[&>.accordion-head>.accordion-chevron]:text-primary';
	/** A folder whose name is a link brings its own room; one with only a name gets the same room from here. */
	const LINKED = '[&>.accordion-head]:gap-0 [&>.accordion-head]:py-0 [&>.accordion-head]:pe-0';
	const UNLINKED =
		'font-semibold [&>.accordion-head]:gap-[0.85em] [&>.accordion-head]:py-[0.5em] [&>.accordion-head]:pe-[0.75em]';
	/** An open folder sits on a soft background, a darker one inside a lighter one, with no lines. */
	const OPEN = 'rounded-xl bg-base-500/[0.07]';
	/** The arrow that opens a row's page on its own: always there on a phone, on a desktop when the row is pointed at. */
	const ARROW =
		'me-1 shrink-0 text-base-500-400 focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 group-hover/row:opacity-100 [.accordion-head:hover_&]:opacity-100';

	const sections = SECTIONS.map((section) => ({
		...section,
		key: `section:${section.kind}`,
		tree: toTree(section.entries)
	}));

	let query = $state('');
	/** What is typed into "Open an address", and whether the last try was not an address. */
	let typed = $state('');
	let isRefused = $state(false);
	let recent: string[] = $state(readRecent());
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

	function readRecent(): string[] {
		try {
			const kept: unknown = JSON.parse(readKept(ADDRESS_KEY) ?? '[]');
			return Array.isArray(kept) ? kept.filter((each) => typeof each === 'string') : [];
		} catch {
			return [];
		}
	}

	/** An address opens on the screens last shown, in light and dark, like a page of play. */
	function toOpen(address: string): string {
		return joinAddress(toSiteHref(address), 'view=screens');
	}

	function isOpenHere(address: string): boolean {
		return (
			page.url.pathname === SITE_PAGE &&
			toAddress(page.url.searchParams.get('url') ?? '', location.origin) === address
		);
	}

	function openAddress(event?: Event) {
		event?.preventDefault();
		const address = toAddress(typed, location.origin);
		isRefused = !address;
		if (!address) return;
		recent = toRecent(recent, address);
		keep(ADDRESS_KEY, JSON.stringify(recent));
		open.add(ADDRESSES);
		shutSide();
		void goto(toOpen(address));
	}

	/** An address is taken off the list (Justin, 2026-12-02): the page open stays as it is. */
	function forget(address: string) {
		recent = recent.filter((each) => each !== address);
		keep(ADDRESS_KEY, JSON.stringify(recent));
	}

	// The box shows the address on the screens, so what is in it is what is showing; typing a new one and pressing
	// Enter puts that one on the screens instead.
	// A link pressed inside a site passed through play moves it on, and the box follows.
	$effect(() => {
		const isSite = page.url.pathname === SITE_PAGE;
		const moved = isSite ? fromThrough(readMoved()) : null;
		const here = moved
			? moved.href
			: isSite
				? toAddress(page.url.searchParams.get('url') ?? '', location.origin)
				: null;
		untrack(() => {
			typed = here ? toAddressLabel(here) : '';
			isRefused = false;
		});
	});

	/** The viewer folds or unfolds one by hand: that is kept. */
	function set(key: string, isOpen: boolean) {
		pageOpened.delete(key);
		if (isOpen) open.add(key);
		else open.delete(key);
	}

	/**
	 * A press on a folder's name: a shut one opens for as long as its page is open, and the press goes on to its
	 * first file; an open one shuts, and goes nowhere.
	 */
	function press(event: MouseEvent, key: string) {
		if (open.has(key)) {
			event.preventDefault();
			set(key, false);
			return;
		}
		open.add(key);
		pageOpened.add(key);
	}

	/** Where a press on a file's name goes: the Page view, or the Screens view, as the Controls' Opens in says. */
	function toHref(file: TreeFileType): string {
		return opensScreens() ? file.devices : file.href;
	}

	function isHere(file: TreeFileType): boolean {
		return page.url.pathname === file.page && readViews().includes(file.option);
	}

	/**
	 * A file of the page that is open can be shown beside what is showing, on the same screens, or taken away again
	 * (Justin, 2026-12-02): the address that does it, or nothing when it is the only one showing or belongs to
	 * another page. Only the versions change, so the screens and every other control stay as they are.
	 */
	function toBeside(file: TreeFileType): string {
		const views = readViews();
		if (page.url.pathname !== file.page) return '';
		if (views.length === 1 && views[0] === file.option) return '';
		return joinAddress(file.page, `version=${toggle(views, file.option).join(',')}`);
	}
</script>

<!-- One file: its name opens it, the arrow opens it on a page of its own. The row is one piece, lit as one when the
     file is open. -->
{#snippet row(file: TreeFileType, label: string, hasOthers = false)}
	{@const here = isHere(file)}
	{@const beside = hasOthers ? toBeside(file) : ''}
	<Component
		class="group/row flex items-center rounded-lg"
		primary={here}
		lite={here}
	>
		<Button
			href={toHref(file)}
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
		{#if beside}
			<Button
				href={beside}
				variant="icon"
				xs
				ghost
				primary={here}
				icon={here ? 'icon-[mdi--minus]' : 'icon-[mdi--plus]'}
				label={here ? 'Take away' : 'Show beside'}
				aria-label={here ? `Take ${label} away` : `Show ${label} beside what is open`}
				title={here ? `Take ${label} away` : `Show ${label} beside what is open`}
				class={ARROW}
			/>
		{/if}
		{@render alone(file, label, here)}
	</Component>
{/snippet}

<!-- How many pages a folder of folders holds. -->
{#snippet amount(item: TreeType)}
	{#if item.count && item.children.length}
		<Chip
			xs
			label={String(item.count)}
			class="shrink-0 bg-base-500/15 font-semibold text-base-600-300 tabular-nums"
			title="{item.count} in {item.label}"
		/>
	{/if}
{/snippet}

{#snippet alone(file: TreeFileType, label: string, here: boolean)}
	<Button
		href={file.alone}
		target="_blank"
		rel="noopener"
		variant="icon"
		xs
		ghost
		primary={here}
		icon={ALONE}
		label="Standalone"
		aria-label="{label} standalone"
		title="Open {label} standalone, with nothing of play around it"
		class={ARROW}
	/>
{/snippet}

{#snippet folder(item: TreeType)}
	{@const main = item.main}
	{@const isOpen = isFinding || open.has(item.key)}
	{@const rows = toRows(item)}
	<Accordion
		sm
		open={isOpen}
		ontoggle={(next) => set(item.key, next)}
		icon={isOpen ? FOLDER_OPEN : FOLDER_SHUT}
		class="{FOLDER} {main ? LINKED : UNLINKED} {isOpen ? `${OPEN} ${ICON_OPEN}` : ICON_SHUT}"
	>
		{#snippet head()}
			{#if !main}
				<span class="min-w-0 flex-1">{item.label}</span>
				{@render amount(item)}
			{/if}
		{/snippet}
		{#snippet controls()}
			{#if main}
				<Button
					href={toHref(main)}
					label={item.label}
					sm
					ghost
					width="full"
					align="start"
					primary={!rows.length && isHere(main)}
					class="min-w-0 flex-1 font-semibold [&_.btn-label]:text-start"
					title={isOpen ? `Close ${item.label}` : `Open ${item.label}`}
					aria-current={!rows.length && isHere(main) ? 'page' : undefined}
					onclick={(event: MouseEvent) => press(event, item.key)}
				/>
				{@render amount(item)}
				{@render alone(main, item.label, false)}
			{/if}
		{/snippet}
		<div class="ps-3 pe-1 pb-1">
			{#each rows as file (file.key)}
				{@render row(file, file.label, rows.length > 1)}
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
		<div class="flex items-center gap-2">
			<div class="min-w-0 flex-1">
				<Logo
					mode="current"
					name="Playground"
					href="/"
					class="size-8"
					onclick={shutSide}
				/>
			</div>
			<Button
				ghost
				sm
				variant="icon"
				icon="icon-[mdi--close]"
				label="Close the menu"
				aria-label="Close the menu"
				onclick={toggleSide}
			/>
		</div>
		<!-- In a box of its own: placed straight into a column that lays its children out, the library's field loses
		     its inside height and its icon and words slide up out of place. -->
		<div>
			<Input
				variant="icon text"
				label="Search"
				icon="icon-[mdi--magnify]"
				autocomplete="off"
				bind:value={query}
			/>
		</div>
		<form onsubmit={openAddress}>
			<Input
				variant="icon text"
				label="Open an address"
				icon="icon-[mdi--web]"
				inputmode="url"
				autocomplete="off"
				error={isRefused ? 'That is not an address a page opens from.' : undefined}
				action={{
					label: 'Open it on the screens',
					icon: 'icon-[mdi--arrow-right]',
					onclick: openAddress
				}}
				bind:value={() => typed, (value) => ((typed = String(value ?? '')), (isRefused = false))}
			/>
		</form>
	</div>
	<div
		class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2"
		style:padding-bottom="max(1.5rem, env(safe-area-inset-bottom, 0px))"
	>
		{#if recent.length && !isFinding}
			<Accordion
				open={open.has(ADDRESSES)}
				ontoggle={(isOpen) => set(ADDRESSES, isOpen)}
				icon={CHEVRON}
				class={SECTION}
			>
				{#snippet head()}
					<span class="text-[11px] font-bold tracking-[0.08em] text-base-500-400 uppercase"
						>Addresses</span
					>
				{/snippet}
				<div class="pb-2">
					{#each recent as address (address)}
						{@const here = isOpenHere(address)}
						{@const label = toAddressLabel(address)}
						<Component
							class="group/row flex items-center rounded-lg"
							primary={here}
							lite={here}
						>
							<Button
								href={toOpen(address)}
								{label}
								sm
								ghost
								primary={here}
								width="full"
								align="start"
								class="min-w-0 flex-1 [&_.btn-label]:truncate [&_.btn-label]:text-start"
								aria-current={here ? 'page' : undefined}
								onclick={shutSide}
							/>
							<Button
								variant="icon"
								xs
								ghost
								primary={here}
								icon="icon-[mdi--close]"
								label="Remove"
								aria-label="Remove {label} from the list"
								title="Remove {label} from the list"
								class="shrink-0"
								onclick={() => forget(address)}
							/>
						</Component>
					{/each}
				</div>
			</Accordion>
		{/if}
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
