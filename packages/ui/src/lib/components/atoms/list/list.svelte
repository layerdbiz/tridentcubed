<script
	lang="ts"
	generics="T"
>
	/**
	 * @tags list, table, rows, scroll, virtual
	 * @layout vertical
	 */
	// The list (#484): it builds only the rows on screen, with a strip above and below, so a list of thousands costs
	// what a list of ten does (Justin, 2026-11-29: "a list that draws only the rows on screen"). It is set inside the
	// library's Scroller, which it finds by itself, and it is given `items`, each row's height (`rowHeight`) and, as
	// its `children`, what one row holds. `buffer` is how much more than what shows is built each way, in screens:
	// one, unless told; while it scrolls, the strip is built on the side it scrolls to. `key` names each item, so a
	// row keeps its place when the items change. `rowProps` gives each row's own element its attributes: a class, a
	// click. A row's own element is measured without its padding and border, so those go on what the row holds.
	//
	// With `variant="table"` it is a table: `head` draws the heading row's cells (`headClass` its look), and the
	// `children` draw one row's cells. Its rows are laid out one by one, since the rows not built cannot size a
	// column: `columns` names every column's width once, as CSS grid tracks (`4rem 2fr 1fr 5rem`), for the heading
	// row and every row alike, and each cell sits in the middle of its row's height. Without `columns` the cells
	// share the width. With no items it shows its `label`, its own name unless told.
	//
	// It draws the line under every row itself (`lines`, on unless told): one under each built row, the last pixel
	// of its `rowHeight`, and one every `rowHeight` behind the rows, so a flick that outruns the drawing shows rows
	// filling in, never an empty hole. Each built row covers the lines behind it. The line and the cover are the
	// theme's, and a place sets its own with `--list-line` and `--list-cover`.
	//
	// It is the base component, and its look is set from outside (Justin, 2026-11-26): `color`, `appearance`, `size`,
	// their shorthands and `class` land on its box. The rows on screen are worked out by virtua.
	import type { Snippet } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { Virtualizer } from 'virtua/svelte';
	import { Component, type ComponentProps, type ComponentRenderArgs } from '@layerd/ui';

	export interface ListProps<T> extends Omit<ComponentProps, 'items' | 'children' | 'label'> {
		/** What it lists, in order. */
		items: readonly T[];
		/** What one row holds: a table's cells, with `variant="table"`. */
		children: Snippet<[item: T, index: number]>;
		/** A row's height in pixels, its line included: where a row not built yet is taken to stand. */
		rowHeight: number;
		/** Each item's name, so its row keeps its place when the items change; its place in the list unless told. */
		key?: (item: T, index: number) => string | number;
		/** Each row's own attributes: a class, a click, anything but a style. */
		rowProps?: (item: T, index: number) => { class?: string; [name: string]: unknown };
		/** A list of rows, or a table with a heading row. */
		variant?: 'list' | 'table';
		/** The heading row's cells, with `variant="table"`. */
		head?: Snippet;
		/** Classes for the heading row's box. */
		headClass?: string;
		/** Every column's width, with `variant="table"`, as CSS grid tracks: `4rem 2fr 1fr 5rem`; equal unless told. */
		columns?: string;
		/** How much more than what shows is built above and below, in screens. */
		buffer?: number;
		/** Whether a line is drawn under every row, built or not. */
		lines?: boolean;
		/** What it shows with no items. */
		label?: string;
	}

	let {
		items,
		children,
		rowHeight,
		key = undefined,
		rowProps = undefined,
		variant = 'list',
		head = undefined,
		headClass = '',
		columns = undefined,
		buffer = 1,
		lines = true,
		label = 'list',
		class: className = '',
		...props
	}: ListProps<T> = $props();

	// The box it scrolls in, the height of what shows in it, how much of that is the box's own padding, and how far
	// down the box's content the rows start (under a table's heading row, or anything else above them), in pixels.
	let box = $state<HTMLElement>();
	let screen = $state(0);
	let padding = $state(0);
	let start = $state(0);
	// The rows under the box's own padding. virtua takes the box without its padding for what shows, and while it
	// scrolls it builds the strip only on the side it scrolls to, so these stay built whichever way it goes.
	let kept = $state<number[]>();

	const isTable = $derived(variant === 'table');
	const look = $derived(
		[
			'list',
			isTable && 'list-table',
			isTable && columns && 'list-columns',
			lines && 'list-lines',
			className
		]
			.filter(Boolean)
			.join(' ')
	);
	// The strip built past what shows. virtua takes the box without its padding for what shows, so the padding is
	// added back. Until the box is measured, virtua builds its own small strip.
	const strip = $derived(screen ? Math.round(screen * buffer + padding) : undefined);

	// Finds the Scroller it is set in, the nearest box above it otherwise, and keeps its measures in step with it.
	const place: Attachment<HTMLElement> = (node) => {
		const found = node.closest<HTMLElement>('.scroller') ?? node.parentElement ?? undefined;
		if (!found) return;
		function measure() {
			const rows = node.querySelector(':scope > :is(ul, tbody)') ?? node;
			start = Math.max(
				0,
				Math.round(
					rows.getBoundingClientRect().top -
						found!.getBoundingClientRect().top -
						found!.clientTop +
						found!.scrollTop
				)
			);
		}
		function keep() {
			const from = found!.scrollTop - start + screen - padding;
			const first = Math.max(0, Math.floor(from / rowHeight));
			const last = Math.floor((from + padding - 1) / rowHeight);
			if (!padding || last < first) kept = undefined;
			else if (kept?.[0] !== first || kept.at(-1) !== last) {
				kept = Array.from({ length: last - first + 1 }, (_, index) => first + index);
			}
		}
		const resize = new ResizeObserver((entries) => {
			for (const entry of entries) {
				if (entry.target !== found) continue;
				const inner = entry.contentRect.height;
				screen = found.clientHeight || inner;
				padding = screen - inner;
			}
			measure();
			keep();
		});
		resize.observe(found);
		resize.observe(node);
		found.addEventListener('scroll', keep, { passive: true });
		measure();
		box = found;
		return () => {
			resize.disconnect();
			found.removeEventListener('scroll', keep);
		};
	};

	function toRowProps({ item, index }: { item: T; index: number }) {
		return rowProps?.(item, index);
	}
</script>

{#snippet rows(as: 'ul' | 'tbody', item: 'li' | 'tr')}
	{#if box && items.length}
		<Virtualizer
			data={items}
			getKey={key}
			{as}
			{item}
			itemProps={rowProps ? toRowProps : undefined}
			itemSize={rowHeight}
			bufferSize={strip}
			keepMounted={kept}
			scrollRef={box}
			startMargin={start}
			{children}
		/>
	{/if}
{/snippet}

<Component
	{...props}
	class={look}
>
	{#snippet component({ props: root }: ComponentRenderArgs)}
		{#if isTable}
			<table
				{...root}
				style:--list-row="{rowHeight}px"
				style:--list-columns={columns}
				{@attach place}
			>
				{#if head}<thead class={headClass}><tr>{@render head()}</tr></thead>{/if}
				{#if items.length}{@render rows('tbody', 'tr')}{:else}<tbody
						><tr><td>{label}</td></tr></tbody
					>{/if}
			</table>
		{:else}
			<div
				{...root}
				style:--list-row="{rowHeight}px"
				{@attach place}
			>
				{#if items.length}{@render rows('ul', 'li')}{:else}{label}{/if}
			</div>
		{/if}
	{/snippet}
</Component>

<style lang="postcss">
	@reference "#ui.css";

	/* In the components layer, where a place's own class beats them. */
	@layer components {
		/* A table whose rows are laid out one by one: the table, its heading and its body are plain boxes, and every
		   row lays its cells out itself, each in the middle of the row's height. Told its columns, a row is a grid of
		   them; otherwise its cells share the width. */
		:global(.list-table),
		:global(.list-table > thead),
		:global(.list-table > tbody) {
			display: block;
		}
		:global(.list-table > :where(thead, tbody) > tr) {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
		}
		:global(.list-table > :where(thead, tbody) > tr > *) {
			flex: 1 1 0;
			min-width: 0;
		}
		:global(.list-columns > :where(thead, tbody) > tr) {
			display: grid;
			grid-template-columns: var(--list-columns);
		}
		/* The line under each built row, the last pixel of its height, across all of a table row's cells. */
		:global(.list-lines > :where(ul, tbody) > *::after) {
			content: '';
			display: block;
			height: 1px;
			background-color: var(--list-line, var(--color-neutral-200));
		}
		:global(.list-lines > tbody > tr::after) {
			flex: 0 0 100%;
			grid-column: 1 / -1;
		}
		/* The same line every row's height behind the rows, and each built row's cover over them. */
		:global(.list-lines > :where(ul, tbody)) {
			background-image: repeating-linear-gradient(
				to bottom,
				transparent 0 calc(var(--list-row) - 1px),
				var(--list-line, var(--color-neutral-200)) calc(var(--list-row) - 1px) var(--list-row)
			);
		}
		:global(.list-lines > :where(ul, tbody) > *) {
			background-color: var(--list-cover, var(--color-surface));
		}
	}
</style>
