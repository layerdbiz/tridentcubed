<script lang="ts">
	// PROTOTYPE (#161): the lower part of the dashboard, the list of whatever the selected card counts, in the white
	// sheet (shell.svelte); its heading row is a grip for that sheet (data-sheet-grip). Run 12 (Justin, 2026-11-07, from
	// the Trident team's meeting): all five pages are built from the same parts, so a change to one shows on all of
	// them: a row (project-row, record-row), a card (project-card, record-card) and a board (dashboard-board.svelte) with a column
	// per label, plus the desktop's table. Only the data changes (look.records.ts). The four menus sit over this
	// heading in shell.svelte, so a page swipe slides the title and the list but never the menus. Rows run edge to edge
	// and fade out at the bottom of the sheet.
	import { flip } from 'svelte/animate';
	import Board from './dashboard-board.svelte';
	import { mq, Scroller, Stack } from '@layerd/ui';
	import {
		facesOf,
		logoOf,
		DATASETS,
		type DatasetType,
		type ProjectType,
		getLook,
		getRows,
		lookColumnsOf,
		hasLabel,
		shownProjects,
		shownRecords,
		type RecordType,
		PageMore as MoreMenu,
		RecordLocation as PlaceLine,
		RecordCard,
		RecordMark,
		RecordRow,
		RecordLabels as Chips,
		ProjectCard,
		ProjectLogo,
		ProjectProgress,
		ProjectRoute,
		ProjectRow,
		countsOf,
		ProjectCounts as FileCounts
	} from '#lib/app';
	import { List } from '#lib/components';

	let { page }: { page?: DatasetType } = $props();

	const look = getLook();
	const rows = getRows();

	// `page` shows another page as it opens, unfiltered, peeking in beside this one while a finger swipes the list
	// sideways (shell.svelte); without it the list is the page on show.
	const dataset = $derived(page ?? look.dataset);
	const filter = $derived(page ? 'All' : look.filter);
	const view = $derived(look.view);
	const info = $derived(DATASETS[dataset]);
	const projects = $derived(dataset === 'projects' ? shownProjects(rows, filter) : []);
	const records = $derived(dataset === 'projects' ? [] : shownRecords(rows, dataset, filter));
	const total = $derived(dataset === 'projects' ? projects.length : records.length);
	const columns = $derived(
		lookColumnsOf(rows, dataset).filter((column) => filter === 'All' || column.label === filter)
	);
	// A desktop gets the table, a phone the rows: only the one for the screen in use is built (#479), read from the
	// library's MQ, so a window turned narrow or wide switches with no reload.
	const isWide = $derived(!mq.sm);
	// The desktop table's side room in each cell, 4/7 of the cell's text size: the library's text styles gave it to
	// every table cell in the app until they were limited to `.prose` (#371). A cell's own pl- or pr- wins over it.
	const CELL_PADDING = 'px-[0.5714286em]';
	// Every list builds only the rows on screen and one screen more each way, through the List (the app's own since
	// 2026-11-30, components/atoms/list): Customers first (#484), then the rest (#485). Each list's row height with
	// its line, on a phone and in the desktop's table, and the table's columns: the widths the table gave them by
	// itself at 1440 wide while it still built every row, shared the same way at other widths. On a narrower window a
	// column keeps the room its words or pictures need at the least, as the old table did, so nothing runs over the
	// next column; a project's Route and Progress keep their whole width, up to the old table's, before its name is
	// given more (#485).
	const ROW_HEIGHT: Record<DatasetType, { phone: number; desktop: number }> = {
		projects: { phone: 113, desktop: 68 },
		customers: { phone: 101, desktop: 68 },
		team: { phone: 101, desktop: 68 },
		transport: { phone: 101, desktop: 63 },
		facilities: { phone: 101, desktop: 63 }
	};
	const COLUMNS: Record<DatasetType, string> = {
		projects:
			'4rem minmax(5.75rem, 2712fr) minmax(5.75rem, 942fr) minmax(8rem, 14.5rem) minmax(5.5rem, 891fr) minmax(3.25rem, 517fr) minmax(4.25rem, 13rem) 5rem',
		customers: '4rem minmax(0, 3097fr) minmax(0, 2391fr) minmax(0, 2513fr) minmax(0, 1439fr) 5rem',
		team: '4rem minmax(5rem, 1875fr) minmax(6.5rem, 2362fr) minmax(6rem, 1739fr) minmax(11.5rem, 2310fr) minmax(5.5rem, 1153fr) 5rem',
		transport:
			'4rem minmax(5.5rem, 3807fr) minmax(4rem, 2084fr) minmax(6.5rem, 2174fr) minmax(4.25rem, 1376fr) 5rem',
		facilities:
			'4rem minmax(7rem, 4468fr) minmax(4.5rem, 1277fr) minmax(7.5rem, 2312fr) minmax(4.75rem, 1383fr) 5rem'
	};
	// The desktop table's heading row.
	const HEAD_CLASS =
		'border-b border-neutral-300 text-left text-[11px] tracking-wide text-base-400 uppercase';
</script>

<!-- A record's customers as overlapping logos, the library's stack (#379). -->
{#snippet logoStack(names: string[])}
	<Stack
		items={names.slice(0, 4).map((name) => ({
			...logoOf(name, { shape: 'circle' }),
			id: name,
			ring: 'ring-2 ring-surface'
		}))}
		size={26}
	/>
{/snippet}

{#snippet projectCard(project: ProjectType)}
	<ProjectRow
		{project}
		size={38}
	/>
{/snippet}

{#snippet recordCard(record: RecordType)}
	<RecordRow
		{record}
		size={38}
	/>
{/snippet}

<!-- The desktop table's heading cells, one project's cells and one record's cells. -->
{#snippet headCells()}
	<th class="w-16 py-3 pl-4"></th>
	<th class="py-3">{info.one}</th>
	{#if dataset === 'projects'}
		<th class="py-3">Labels</th>
		<th class="py-3">Route</th>
		<th class="py-3">Team</th>
		<th class="py-3">Files</th>
		<th class="py-3">Progress</th>
	{:else}
		<th class="py-3">Labels</th>
		<th class="py-3">Place</th>
		{#if dataset === 'team'}<th class="py-3">Contact</th>{/if}
		<th class="py-3">{dataset === 'customers' ? 'Team' : 'Customers'}</th>
	{/if}
	<th class="w-20 py-3 pr-4"></th>
{/snippet}

{#snippet projectCells(project: ProjectType)}
	{@const isArchived = project.status === 'Archived'}
	<td class="py-3 {CELL_PADDING} pl-4"
		><ProjectLogo
			{project}
			size={38}
			isMuted={isArchived}
		/></td
	>
	<td
		class="py-3 {CELL_PADDING} font-medium group-hover:text-primary {isArchived
			? 'text-base-500'
			: 'text-secondary'}">{project.title}</td
	>
	<td class="py-3 {CELL_PADDING}"><Chips labels={project.type ? [project.type] : []} /></td>
	<td class="py-3 {CELL_PADDING}"><ProjectRoute {project} /></td>
	<td class="py-3 {CELL_PADDING}"
		><Stack
			items={facesOf(project.team, { isMuted: isArchived })}
			size={30}
		/></td
	>
	<!-- #350: how many photos, videos, PDFs and spreadsheets it holds. -->
	<td class="py-3 {CELL_PADDING} pr-4"
		><FileCounts count={countsOf(rows.workspaces[project.id] ?? [])} /></td
	>
	<td class="py-3 {CELL_PADDING} pr-4"><ProjectProgress {project} /></td>
	<td
		class="py-3 {CELL_PADDING} pr-3"
		onclick={(event) => event.stopPropagation()}
	>
		<span class="flex items-center justify-end">
			<MoreMenu
				page="projects"
				id={project.id}
				isOpenable
			/>
			<span class="icon-[mdi--chevron-right] size-5 text-neutral-500"></span>
		</span>
	</td>
{/snippet}

{#snippet recordCells(record: RecordType)}
	<td class="py-3 {CELL_PADDING} pl-4"
		><RecordMark
			{record}
			size={38}
		/></td
	>
	<td class="py-3 {CELL_PADDING} font-medium text-secondary group-hover:text-primary"
		>{record.key}</td
	>
	<td class="py-3 {CELL_PADDING}"
		><Chips
			labels={record.sub ? [...record.labels, record.sub] : record.labels}
			isWrapped
		/></td
	>
	<td class="py-3 {CELL_PADDING}"
		><PlaceLine
			place={record.location}
			tone={record.tone.text}
			isPlaced={record.page !== 'transport'}
		/></td
	>
	{#if dataset === 'team'}
		<td
			class="py-3 {CELL_PADDING} text-xs leading-5"
			onclick={(event) => event.stopPropagation()}
		>
			<a
				class="block text-secondary-400 hover:text-primary"
				href="tel:{record.member?.phone.replace(/[^+\d]/g, '')}">{record.member?.phone}</a
			>
			<a
				class="block text-base-400 hover:text-primary"
				href="mailto:{record.member?.email}">{record.member?.email}</a
			>
		</td>
	{/if}
	<td class="py-3 {CELL_PADDING}"
		>{#if record.people.length}<Stack
				items={facesOf(record.people)}
				size={28}
			/>{:else}{@render logoStack(record.logos)}{/if}</td
	>
	<td
		class="py-3 {CELL_PADDING} pr-3"
		onclick={(event) => event.stopPropagation()}
	>
		<span class="flex items-center justify-end">
			<MoreMenu
				page={record.page}
				id={record.key}
				isOpenable
			/>
			<span class="icon-[mdi--chevron-right] size-5 text-neutral-500"></span>
		</span>
	</td>
{/snippet}

<div class="flex h-full min-h-0 flex-col">
	<!-- The title; the menus sit over the right of this row (shell.svelte), so it leaves room for them. -->
	<div
		class="mb-1 flex h-10 shrink-0 touch-none items-center pr-44 pl-4 md:pl-0"
		data-sheet-grip
	>
		<h2 class="min-w-0 truncate text-xl font-semibold text-secondary md:text-2xl">
			{info.label}
		</h2>
	</div>

	<!-- The board's columns scroll on their own; the rows and cards scroll here, fading at the top and bottom. -->
	{#if view === 'board'}
		<div class="min-h-0 flex-1">{@render body()}</div>
	{:else}
		<Scroller
			fade="y"
			class="min-h-0 flex-1 touch-pan-y overscroll-contain pb-28"
		>
			{@render body()}
		</Scroller>
	{/if}

	{#snippet body()}
		{#if total === 0}
			<div class="flex flex-col items-center gap-2 py-16 text-base-400">
				<span class="icon-[mdi--sail-boat] size-14"></span>
				<p class="font-medium">Calm waters. Nothing here yet.</p>
			</div>
		{:else if view === 'board'}
			{#if dataset === 'projects'}
				<Board
					columns={columns.map((column) => ({
						...column,
						items: projects.filter((project) => project.status === column.label)
					}))}
					card={projectCard}
					keyOf={(project) => project.id}
				/>
			{:else}
				<Board
					columns={columns.map((column) => ({
						...column,
						items: records.filter((record) => hasLabel(record, column.label))
					}))}
					card={recordCard}
					keyOf={(record) => record.key}
				/>
			{/if}
		{:else if view === 'cards'}
			<div
				class="grid gap-3 px-4 md:px-0 {dataset === 'projects'
					? 'gap-4 sm:grid-cols-2 xl:grid-cols-3'
					: 'grid-cols-2 xl:grid-cols-4'}"
			>
				{#if dataset === 'projects'}
					{#each projects as project (project.id)}
						<div animate:flip={{ duration: 200 }}>
							<ProjectCard {project} />
						</div>
					{/each}
				{:else}
					{#each records as record (record.key)}
						<div animate:flip={{ duration: 200 }}>
							<RecordCard {record} />
						</div>
					{/each}
				{/if}
			</div>
		{:else}
			<!-- Each list is built anew for another list: the rows it measured were the last list's. -->
			{#key dataset}
				{#if isWide && dataset === 'projects'}
					<!-- Desktop: the same data as the phone's rows, in columns, with only the rows on screen built -->
					<List
						variant="table"
						class="w-full text-sm"
						headClass={HEAD_CLASS}
						columns={COLUMNS.projects}
						items={projects}
						key={(project) => project.id}
						rowHeight={ROW_HEIGHT.projects.desktop}
						rowProps={(project) => ({
							class: `group cursor-pointer transition ${project.status === 'Archived' ? 'text-base-400' : 'hover:bg-neutral-100'}`,
							onclick: () => look.open(project.id)
						})}
						head={headCells}
					>
						{#snippet children(project)}{@render projectCells(project)}{/snippet}
					</List>
				{:else if isWide}
					<List
						variant="table"
						class="w-full text-sm"
						headClass={HEAD_CLASS}
						columns={COLUMNS[dataset]}
						items={records}
						key={(record) => record.key}
						rowHeight={ROW_HEIGHT[dataset].desktop}
						rowProps={(record) => ({
							class: 'group cursor-pointer transition hover:bg-neutral-100',
							onclick: () => look.openRecord(record.page, record.key)
						})}
						head={headCells}
					>
						{#snippet children(record)}{@render recordCells(record)}{/snippet}
					</List>
				{:else if dataset === 'projects'}
					<!-- Phone: one row under the other, with only the ones on screen built -->
					<List
						items={projects}
						key={(project) => project.id}
						rowHeight={ROW_HEIGHT.projects.phone}
					>
						{#snippet children(project)}<ProjectRow {project} />{/snippet}
					</List>
				{:else}
					<List
						items={records}
						key={(record) => record.key}
						rowHeight={ROW_HEIGHT[dataset].phone}
					>
						{#snippet children(record)}<RecordRow {record} />{/snippet}
					</List>
				{/if}
			{/key}
		{/if}
	{/snippet}
</div>
