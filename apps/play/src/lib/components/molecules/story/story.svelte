<!-- Story (Justin, 2026-12-08): one way to draw a component, as Play shows it. On its own it wraps the component as it
     is used. Asked for props, it draws the component once for each of their values, read from the component's own
     types: `base` names the base component's props (`size`, `color`), `props` the component's own (`variant`), and
     either on its own takes every one with a short list of values. Each prop is a row of its values, side by side, or
     with `combine` every combination, one row for each pick of the other props. What it draws is its `children`,
     handed each drawing's props and the words under it, or else its `component` with those props. Which component's
     types it reads is set by the page that draws it (`/render`, `setStoryInfo`). It is Play's own piece, on the
     library's base Component. -->
<script lang="ts">
	import { Component } from '@layerd/ui';
	import type { Component as PieceType, Snippet } from 'svelte';
	import { getStoryInfo, hasStoryInfo, toRows, type StoryPickType } from './story';

	type StoryProps = {
		/** The words over it: what it shows. */
		title?: string;
		/** The component it draws when it has no children. */
		component?: PieceType<Record<string, unknown>>;
		/** The base component's props to draw every value of: `['size', 'color']`, or `true` for all of them. */
		base?: StoryPickType;
		/** The component's own props to draw every value of: `['variant']`, or `true` for all of them. */
		props?: StoryPickType;
		/** Every combination of the values instead of a row for each prop. */
		combine?: boolean;
		/** One of the component's menu stories (`main`, `color`), drawn as the menu shows it. */
		story?: string;
		/** Values side by side (`horizontal`), or each under the one before (`vertical`). */
		direction?: 'horizontal' | 'vertical';
		/** One drawing, handed its props and the words under it. */
		children?: Snippet<[Record<string, unknown>, string]>;
	};

	let {
		title = '',
		component: Piece,
		base,
		props: own,
		combine = false,
		story,
		direction = 'horizontal',
		children
	}: StoryProps = $props();

	const info = hasStoryInfo() ? getStoryInfo() : () => undefined;
	const rows = $derived(toRows(info(), { base, props: own, combine, story }));
	const isPlain = $derived(!title && rows.length === 1);
	const line = $derived(
		direction === 'vertical'
			? 'grid grid-cols-[minmax(0,1fr)] gap-6'
			: 'flex flex-wrap items-end gap-x-4 gap-y-3'
	);
</script>

<!-- One drawing: the children with its props, or the component. -->
{#snippet drawing(props: Record<string, unknown>, caption: string)}
	{#if children}
		{@render children(props, caption)}
	{:else if Piece}
		<Piece {...props} />
	{/if}
{/snippet}

<!-- One row: its drawings, each named under it when there are several. -->
{#snippet row(drawn: { caption: string; props: Record<string, unknown> }[])}
	{#if drawn.length === 1 && !drawn[0].caption}
		{@render drawing(drawn[0].props, '')}
	{:else}
		<div class={line}>
			{#each drawn as item (item.caption)}
				<figure class="m-0 grid grid-cols-[minmax(0,1fr)] gap-1">
					<div>{@render drawing(item.props, item.caption)}</div>
					{#if item.caption}
						<figcaption class="text-xs text-base-500-400">{item.caption}</figcaption>
					{/if}
				</figure>
			{/each}
		</div>
	{/if}
{/snippet}

{#if isPlain}
	{@render row(rows[0].drawn)}
{:else}
	<Component
		tag="section"
		class="flex flex-col gap-3"
	>
		{#if title}
			<h2 class="m-0 text-sm font-semibold">{title}</h2>
		{/if}
		{#each rows as each (each.title)}
			{#if rows.length > 1}
				<h3 class="m-0 text-xs font-semibold text-base-500-400">{each.title}</h3>
			{/if}
			{@render row(each.drawn)}
		{/each}
	</Component>
{/if}
