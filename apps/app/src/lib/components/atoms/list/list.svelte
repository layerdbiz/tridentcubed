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
	// Headings may stand among the rows (`isHeading`: Today, Yesterday): the one over the rows at the top of the box is
	// kept built and sticks there while they scroll under it, `headingTop` pixels down, under whatever sticks above the
	// list; the next one slides up over it and takes its place. Every heading built wears `list-heading`, which lifts it
	// over the rows; a place's own class sets how far.
	//
	// It draws the line between rows itself (`hasLines`, on unless told): one under each built row but the last,
	// the last pixel of its `rowHeight`, and one every `rowHeight` behind the rows, so a flick that outruns the
	// drawing shows rows filling in, never an empty hole. Each built row covers the lines behind it. The line and the
	// cover are the theme's, and a place sets its own with `--list-line` and `--list-cover`.
	//
	// It is the app's own piece since 2026-11-30, moved out of the library on Justin's word (the library is left as it
	// is: app pieces live in lib/components). It starts from the library's base component, and its look is set from
	// outside (Justin, 2026-11-26): `color`, `appearance`, `size`, their shorthands and `class` land on its box. The
	// rows on screen are worked out by virtua.
	import type { Snippet } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { Virtualizer, type VirtualizerHandle } from 'virtua/svelte';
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
		/** Whether a line is drawn between rows, built or not. */
		hasLines?: boolean;
		/** What it shows with no items. */
		label?: string;
		/** Which items are headings among the rows: the one over the rows at the top of the box sticks there. */
		isHeading?: (item: T, index: number) => boolean;
		/** How far below the top of the box a heading sticks, in pixels: under what sticks above the list. */
		headingTop?: number;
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
		hasLines = true,
		label = 'list',
		isHeading = undefined,
		headingTop = 0,
		class: className = '',
		...props
	}: ListProps<T> = $props();

	// The box it scrolls in, the height of what shows in it, how much of that is the box's own padding, and how far
	// down the box's content the rows start (under a table's heading row, or anything else above them), in pixels.
	let box = $state<HTMLElement>();
	let height = $state(0);
	let padding = $state(0);
	let start = $state(0);
	// virtua, once it draws, and the rows under the box's own padding. virtua takes the box without its padding for
	// what shows, and while it scrolls it builds the strip only on the side it scrolls to, so these stay built
	// whichever way it goes.
	let virtual = $state<VirtualizerHandle>();
	let kept = $state<number[]>();
	// How far the box is scrolled, followed always, so the heading that sticks is right the moment headings come in:
	// a list without them given some, as the Log's Projects tab turning into All.
	let scrolled = $state(0);

	const isTable = $derived(variant === 'table');
	const look = $derived(
		[
			'list',
			isTable && 'list-table',
			isTable && columns && 'list-columns',
			hasLines && 'list-lines',
			className
		]
			.filter(Boolean)
			.join(' ')
	);
	// The strip built past what shows. virtua takes the box without its padding for what shows, so the padding is
	// added back. Until the box is measured, virtua builds its own small strip.
	const strip = $derived(height ? Math.round(height * buffer + padding) : undefined);
	// Where the headings stand, and the one over the rows at the top of the box: the last that starts at or above it.
	const headings = $derived(
		isHeading ? items.flatMap((item, index) => (isHeading(item, index) ? [index] : [])) : []
	);
	const isHeadingAt = $derived(new Set(headings));
	const pinned = $derived.by(() => {
		if (!virtual || !headings.length) return undefined;
		const at = virtual.findItemIndex(scrolled + headingTop);
		return headings.findLast((index) => index <= at);
	});
	// The rows kept built beyond the strip: those under the box's padding, and the heading that sticks.
	const mounted = $derived(pinned === undefined ? kept : [...(kept ?? []), pinned]);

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
			if (!padding || !virtual) {
				kept = undefined;
				return;
			}
			// Where the padding begins and ends, down the box's content, and the rows virtua has standing there.
			const from = found!.scrollTop + height - padding;
			const first = virtual.findItemIndex(from);
			const last = virtual.findItemIndex(from + padding - 1);
			if (kept?.[0] === first && kept.at(-1) === last) return;
			kept = Array.from({ length: last - first + 1 }, (_, index) => first + index);
		}
		const resize = new ResizeObserver((entries) => {
			for (const entry of entries) {
				if (entry.target !== found) continue;
				const inner = entry.contentRect.height;
				height = found.clientHeight || inner;
				padding = height - inner;
			}
			measure();
			keep();
		});
		resize.observe(found);
		resize.observe(node);
		function follow() {
			scrolled = found!.scrollTop;
		}
		found.addEventListener('scroll', keep, { passive: true });
		found.addEventListener('scroll', follow, { passive: true });
		measure();
		box = found;
		return () => {
			resize.disconnect();
			found.removeEventListener('scroll', keep);
			found.removeEventListener('scroll', follow);
		};
	};

	// virtua walls each row off from the page's layout (`contain: layout`), which would place a fixed box inside a
	// row, a menu where the browser has no popovers, against the row and under the rows after it. A row is already
	// out of the page's flow, so the wall is left out.
	const ROW_STYLE = { contain: 'style' };

	// A row's own attributes: its place's, the mark on the last row, which has no line under it, and on a heading,
	// which sticks to the top of the box while it is the one over the rows there.
	function toRowProps({ item, index }: { item: T; index: number }) {
		const { class: given = '', ...rest } = rowProps?.(item, index) ?? {};
		const marks = [
			given,
			index === items.length - 1 && 'list-last',
			isHeadingAt.has(index) && 'list-heading'
		];
		const style =
			index === pinned ? { ...ROW_STYLE, position: 'sticky', top: `${headingTop}px` } : ROW_STYLE;
		return { ...rest, class: marks.filter(Boolean).join(' '), style };
	}
</script>

{#snippet rows(as: 'ul' | 'tbody', item: 'li' | 'tr')}
	{#if box && items.length}
		<Virtualizer
			bind:this={virtual}
			data={items}
			getKey={key}
			{as}
			{item}
			itemProps={toRowProps}
			itemSize={rowHeight}
			bufferSize={strip}
			keepMounted={mounted}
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
	{#snippet component({ props: attrs }: ComponentRenderArgs)}
		{#if isTable}
			<table
				{...attrs}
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
				{...attrs}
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
		/* The line under each built row but the last, the last pixel of its height, across all of a table row's
		   cells. */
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
		:global(.list-lines > :where(ul, tbody) > .list-last::after) {
			display: none;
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
		/* A heading over the rows that scroll under it. */
		:global(.list-heading) {
			z-index: 1;
		}
	}
</style>
