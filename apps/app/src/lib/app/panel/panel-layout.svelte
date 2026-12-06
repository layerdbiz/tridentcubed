<script lang="ts">
	// #295 (Justin, 2026-11-25, 2026-11-27 and 2026-11-28): a stage's Per page, its buttons drawing their own grid the
	// way its Direction lays it, then All (every one on one page) and the grid picker, with the Direction (Horizontal,
	// Vertical, Auto) and Fill or Fit on its label's line; under Fit, the Ratio every spot keeps. Fill fills the page
	// with the spots whatever their shape. Each pick is the stage's, saved at once, like any change.
	// #594 (Justin, 2026-12-02, the "Photo Details" prototype's D screen): moved here from the edit panel's body, so the
	// photo editor's Layout tool shows the same controls, on its black (`invert`).
	import { Button, Help, Radio } from '@layerd/ui';
	import {
		directionOf,
		fitOf,
		GRID_MOST,
		gridOf,
		isPresetGrid,
		laidGridOf,
		PRESETS,
		RATIO_VALUES,
		PHOTO_RATIOS,
		ratioOf,
		toPageGrid,
		toPageGridText,
		toStageGrid,
		type PageGridType,
		DIRECTIONS,
		FITS,
		LAYOUTS,
		getRows,
		type GroupType
	} from '#lib/app';

	let {
		group,
		onsave,
		invert = false
	}: {
		/** The stage whose layout it sets. */
		group: GroupType;
		/** Each pick, saved at once. */
		onsave: () => void;
		/** On a black ground, as in the photo editor. */
		invert?: boolean;
	} = $props();

	const rows = getRows();
	const uid = $props.id();

	const PER_PAGE = [...LAYOUTS, 'auto'] as const;
	type PerPageType = (typeof PER_PAGE)[number];
	const GRID_CELLS = Array.from({ length: GRID_MOST * GRID_MOST }, (_, at) =>
		toPageGridText({ columns: (at % GRID_MOST) + 1, rows: Math.floor(at / GRID_MOST) + 1 })
	);
	const RATIO_IDS = PHOTO_RATIOS.map(({ id }) => id);
	// Direction (Justin, 2026-11-28): across, down, or each page whichever way crops the least.
	const DIRECTION_NAMES = { horizontal: 'Horizontal', vertical: 'Vertical', auto: 'Auto' } as const;
	const DIRECTION_ICONS = {
		horizontal: 'icon-[mdi--arrow-left-right]',
		vertical: 'icon-[mdi--arrow-up-down]',
		auto: ''
	} as const;
	const DIRECTION_HINTS = {
		horizontal: 'Across, then down',
		vertical: 'Down, then across',
		auto: 'Each page whichever way crops the photos least'
	} as const;
	// The two looks: on the edit panel's white, and on the photo editor's black.
	const LOOKS = {
		light: {
			label: 'text-base-500',
			help: '',
			track: 'bg-secondary/[0.05]',
			on: 'bg-primary text-on-shade shadow-md shadow-primary/25',
			onSmall: 'bg-primary text-on-shade shadow-sm shadow-primary/25',
			offSmall: 'text-base-500 hover:text-base-600',
			off: 'bg-surface text-base-500 hover:text-primary',
			picking: 'bg-primary/10 text-primary',
			picker: 'bg-surface shadow-[0_18px_40px_-12px_rgb(15_23_42/0.35)] ring-1 ring-secondary/5',
			pickerWords: 'text-base-600',
			cell: 'bg-secondary/[0.07] hover:bg-secondary/15'
		},
		dark: {
			label: 'text-neutral-400',
			help: 'text-neutral-500 hover:text-on-shade [&>.help-icon]:icon-[mdi--help-circle-outline] hover:[&>.help-icon]:icon-[mdi--help-circle]',
			track: 'bg-on-shade/[0.07]',
			on: 'bg-primary text-on-shade',
			onSmall: 'bg-primary text-on-shade',
			offSmall: 'text-neutral-400 hover:text-on-shade',
			off: 'bg-on-shade/[0.07] text-neutral-300 hover:text-on-shade',
			picking: 'bg-primary/25 text-on-shade',
			picker: 'bg-secondary shadow-[0_18px_40px_-12px_rgb(0_0_0/0.7)] ring-1 ring-on-shade/10',
			pickerWords: 'text-neutral-300',
			cell: 'bg-on-shade/10 hover:bg-on-shade/20'
		}
	} as const;

	const look = $derived(LOOKS[invert ? 'dark' : 'light']);
	const labelClass = $derived(`mb-1 flex items-center gap-1 text-xs font-medium ${look.label}`);
	const grid = $derived(gridOf(group));
	const fit = $derived(fitOf(group));
	const ratio = $derived(ratioOf(group));
	const isCustom = $derived(!group.isAuto && !isPresetGrid(grid));
	// The grid picker is open, and the grid the pointer is on in it.
	let isPicking = $state(false);
	let gridAt = $state<PageGridType>({ columns: 0, rows: 0 });

	// The per-page button a stage has picked: none while it has a grid of its own.
	const perPage = $derived<PerPageType | undefined>(
		group.isAuto ? 'auto' : isPresetGrid(grid) ? group.layout : undefined
	);

	function pickPerPage(next: PerPageType) {
		isPicking = false;
		if (next === 'auto') group.isAuto = true;
		else Object.assign(group, { layout: next, grid: undefined, isAuto: false });
		onsave();
	}

	function pickGrid(text: string) {
		const picked = toPageGrid(text);
		if (!picked) return;
		Object.assign(group, toStageGrid(picked), { isAuto: false });
		isPicking = false;
		onsave();
	}

	function toggleGridPicker() {
		isPicking = !isPicking;
		gridAt = gridOf(group);
	}

	// A ratio's shape drawn small on its button: 14 pixels on its longer side, dashed for Free.
	function glyphOf(id: string) {
		const value = RATIO_VALUES[id] ?? 4 / 3;
		return value >= 1 ? { width: 14, height: 14 / value } : { width: 14 * value, height: 14 };
	}
</script>

<div
	class="has-help relative"
	data-panel-layout={invert ? 'dark' : 'light'}
>
	<div class="mb-1 flex items-center justify-between gap-2">
		<p class="{labelClass} mb-0">
			<span id="{uid}-layout">Per page</span>
			{#if rows.helpOf('group.layout')}<Help
					label="Per page"
					text={rows.helpOf('group.layout')}
					class={look.help}
				/>{/if}
		</p>
		<Radio
			class="ml-auto flex rounded-full {look.track} p-0.5 text-[11px] font-semibold"
			label="Direction"
			options={DIRECTIONS}
			value={directionOf(group)}
			onpick={(next) => {
				group.direction = next;
				onsave();
			}}
		>
			{#snippet option({ value, isOn, props })}
				<button
					{...props}
					type="button"
					class="flex h-[22px] items-center justify-center rounded-full transition {value === 'auto'
						? 'px-2.5'
						: 'w-7'} {isOn ? look.onSmall : look.offSmall}"
					aria-label={DIRECTION_NAMES[value]}
					title="{DIRECTION_NAMES[value]}: {DIRECTION_HINTS[value]}"
					data-direction={value}
					>{#if DIRECTION_ICONS[value]}<span class="{DIRECTION_ICONS[value]} size-3.5"
						></span>{:else}{DIRECTION_NAMES[value]}{/if}</button
				>
			{/snippet}
		</Radio>
		<Radio
			class="flex rounded-full {look.track} p-0.5 text-[11px] font-semibold"
			label="Fill or Fit"
			options={FITS}
			value={fit}
			onpick={(next) => {
				group.fit = next;
				onsave();
			}}
		>
			{#snippet option({ value, isOn, props })}
				<button
					{...props}
					type="button"
					class="h-[22px] rounded-full px-2.5 transition {isOn ? look.onSmall : look.offSmall}"
					data-fit={value}>{value === 'fill' ? 'Fill' : 'Fit'}</button
				>
			{/snippet}
		</Radio>
	</div>
	<div class="flex gap-1">
		<Radio
			class="flex min-w-0 flex-[6] gap-1"
			aria-labelledby="{uid}-layout"
			options={PER_PAGE}
			value={perPage}
			onpick={pickPerPage}
		>
			{#snippet option({ value, isOn, props })}
				{@const cells =
					value === 'auto'
						? undefined
						: (laidGridOf({ ...group, layout: value, grid: undefined }) ?? PRESETS[value])}
				<button
					{...props}
					type="button"
					class="flex min-w-0 items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold transition {value ===
					'auto'
						? 'flex-[1.5]'
						: 'flex-1'} {isOn ? look.on : look.off}"
					data-per={value}
				>
					{#if cells}
						<!-- The page in miniature. -->
						<span
							class="grid h-4 w-3 shrink-0 gap-px"
							style="grid-template-columns: repeat({cells.columns}, 1fr); grid-template-rows: repeat({cells.rows}, 1fr)"
							aria-hidden="true"
						>
							{#each Array.from({ length: cells.columns * cells.rows }, (_, at) => at) as cell (cell)}
								<span class="rounded-[1px] bg-current"></span>
							{/each}
						</span>{value}
					{:else}
						<!-- A page filled to its edges. -->
						<span
							class="grid h-4 w-3 shrink-0 grid-cols-6 grid-rows-3 gap-px"
							aria-hidden="true"
						>
							<span class="col-span-3 rounded-[1px] bg-current"></span>
							<span class="col-span-3 rounded-[1px] bg-current"></span>
							<span class="col-span-2 rounded-[1px] bg-current"></span>
							<span class="col-span-2 rounded-[1px] bg-current"></span>
							<span class="col-span-2 rounded-[1px] bg-current"></span>
							<span class="col-span-6 rounded-[1px] bg-current"></span>
						</span>All
					{/if}
				</button>
			{/snippet}
		</Radio>
		<Button
			unstyled
			class="flex min-w-0 flex-1 items-center justify-center gap-0.5 rounded-xl py-2 text-xs font-semibold transition {isCustom
				? look.on
				: isPicking
					? look.picking
					: look.off}"
			icon="icon-[mdi--grid]"
			label={isCustom ? `${grid.columns}×${grid.rows}` : undefined}
			aria-label="More per page"
			aria-expanded={isPicking}
			data-per="grid"
			onclick={toggleGridPicker}
		/>
	</div>
	{#if isPicking}
		<!-- Any grid up to 4 by 4: the cells light up to the one pointed at, and a tap picks it. On the black it opens
		     over what is above it, so nothing under the picture moves. -->
		<div
			class="ml-auto w-[208px] rounded-2xl p-3 {look.picker} {invert
				? 'absolute right-0 bottom-full z-20 mb-2'
				: 'mt-2'}"
			data-grid-picker
		>
			<p class="mb-2 text-center text-xs font-semibold {look.pickerWords} tabular-nums">
				{gridAt.columns} × {gridAt.rows} · {gridAt.columns * gridAt.rows} per page
			</p>
			<Radio
				class="grid grid-cols-4 gap-1.5"
				label="Columns and rows"
				options={GRID_CELLS}
				value={group.isAuto ? undefined : toPageGridText(grid)}
				onpick={pickGrid}
			>
				{#snippet option({ value, props })}
					{@const cell = toPageGrid(value)}
					<button
						{...props}
						type="button"
						class="aspect-[3/4] rounded-md transition {cell &&
						cell.columns <= gridAt.columns &&
						cell.rows <= gridAt.rows
							? 'bg-primary'
							: look.cell}"
						aria-label="{cell?.columns} columns, {cell?.rows} rows"
						data-cell={value}
						onpointerenter={() => {
							if (cell) gridAt = cell;
						}}
						onfocus={() => {
							if (cell) gridAt = cell;
						}}
					></button>
				{/snippet}
			</Radio>
		</div>
	{/if}
</div>
{#if fit === 'fit'}
	<div
		class="has-help"
		data-panel-ratio
	>
		<p class={labelClass}>
			<span id="{uid}-ratio">Ratio</span>
			{#if rows.helpOf('group.ratio')}<Help
					label="Ratio"
					text={rows.helpOf('group.ratio')}
					class={look.help}
				/>{/if}
		</p>
		<Radio
			class="flex gap-1"
			aria-labelledby="{uid}-ratio"
			options={RATIO_IDS}
			value={ratio}
			onpick={(next) => {
				group.ratio = next;
				onsave();
			}}
		>
			{#snippet option({ value, isOn, props })}
				{@const glyph = glyphOf(value)}
				<button
					{...props}
					type="button"
					class="flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition {isOn
						? look.on
						: look.off}"
					data-ratio={value}
				>
					<span
						class="shrink-0 rounded-[2px] border-[1.5px] border-current {value === 'free'
							? 'border-dashed'
							: ''}"
						style="width: {glyph.width}px; height: {glyph.height}px"
						aria-hidden="true"
					></span>{PHOTO_RATIOS.find(({ id }) => id === value)?.label}
				</button>
			{/snippet}
		</Radio>
	</div>
{/if}
