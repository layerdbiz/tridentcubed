<!-- The frame that draws UI library components, live (#584). Its address says which, after the `#`: one component by
     its folders in the library, with its story, the props the Props panel set and the background
     (`/render#c=atoms/button&story=color&p=…&bg=grid`), or every component of one first folder at once
     (`/render#all=atoms`). The component files are the library's own, brought in by Vite through the workspace link
     and loaded only when they are drawn: nothing is copied into play, and a new library component is drawn here with
     nothing added. A component that cannot be drawn says so instead of breaking the page. The page scrolls up and
     down only: a drawing wider than the page scrolls inside its own box. -->
<script lang="ts">
	import { Component } from '@layerd/ui';
	import { createRawSnippet, onMount, type Component as PieceType } from 'svelte';
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';
	import {
		findComponent,
		fromRenderHash,
		library,
		toDrawn,
		toStartProps,
		type ComponentInfoType
	} from '#lib';

	type ModuleType = { default: PieceType<Record<string, unknown>> };

	const files = import.meta.glob<ModuleType>(
		'@layerd/ui/components/{atoms,molecules,organisms}/**/*.svelte'
	);
	/** Each file's loader by its place in the library: `components/atoms/button/button.svelte`. */
	const loaders = new Map(
		Object.entries(files).map(([path, load]) => [
			path.replace(/^.*\/components\//, 'components/'),
			load
		])
	);

	let hash = $state(location.hash);
	/** How tall each drawing came out, by its name: one that is nothing tall says so instead of a blank page. */
	const heights = new SvelteMap<string, number>();
	/** Drawings that opened over the whole page while every piece is shown at once: named there, not drawn. */
	const covers = new SvelteSet<string>();

	const request = $derived(fromRenderHash(hash));
	const slug = $derived(request.slug);
	const info = $derived(findComponent(slug));
	const load = $derived(info ? loaders.get(info.file) : undefined);
	const drawn = $derived(info ? toDrawn(info, request.story, request.props) : []);
	/** Every component of one first folder, when the address asks for them all. */
	const everything = $derived(
		request.all ? library.filter((piece) => piece.slug.startsWith(`${request.all}/`)) : []
	);
	const back = $derived(
		request.background === 'grid'
			? 'back-grid'
			: request.background === 'checker'
				? 'back-checker'
				: ''
	);

	onMount(() => {
		const onHash = () => (hash = location.hash);
		window.addEventListener('hashchange', onHash);
		return () => window.removeEventListener('hashchange', onHash);
	});

	/**
	 * With every piece on one page, one that opens over the whole page (a dialog) would hide the rest, and no box
	 * can hold it. This watches a drawing and notes when it does, so its card names it instead.
	 */
	function watchCover(key: string, isOn: boolean) {
		return (node: HTMLElement) => {
			if (!isOn) return;
			const check = () => {
				if (node.querySelector(':modal, :popover-open')) covers.add(key);
			};
			const observer = new MutationObserver(check);
			observer.observe(node, {
				subtree: true,
				childList: true,
				attributes: true,
				attributeFilter: ['open']
			});
			const timer = setTimeout(check, 300);
			check();
			return () => {
				observer.disconnect();
				clearTimeout(timer);
			};
		};
	}

	/**
	 * The props one drawing is given: the panel's, a listener on each of the component's events that tells the shell
	 * when it is told, and its own name inside it when it takes no words any other way.
	 */
	function toGiven(
		piece: ComponentInfoType,
		props: Record<string, unknown>
	): Record<string, unknown> {
		const given: Record<string, unknown> = { ...props };
		for (const prop of piece.props) {
			if (prop.control !== 'event') continue;
			given[prop.name] = () =>
				parent.postMessage({ play: 'event', name: prop.name }, location.origin);
		}
		if (piece.takes.children && !piece.takes.label)
			given.children = createRawSnippet(() => ({ render: () => `<span>${piece.name}</span>` }));
		return given;
	}
</script>

<svelte:head>
	<title>{info?.name ?? 'Components'} · Playground</title>
</svelte:head>

<!-- One drawing: the component with its props, or the plain words that say why it shows nothing. -->
{#snippet drawing(piece: ComponentInfoType, key: string, props: Record<string, unknown>)}
	{@const loader = loaders.get(piece.file)}
	{#if loader}
		{#await loader()}
			<p class="m-0 text-sm text-base-500-400">Loading {piece.name}…</p>
		{:then module}
			{@const Piece = module.default}
			{#if covers.has(key)}
				<p class="m-0 max-w-[44ch] text-center text-sm text-base-500-400">
					{piece.name} opens over the whole page. Open it by its name to see it.
				</p>
			{:else}
				<div
					class="grid max-w-full min-w-0 grid-cols-[minmax(0,auto)] justify-items-center overflow-x-auto"
					bind:clientHeight={() => heights.get(key) ?? 0, (height) => heights.set(key, height)}
					{@attach watchCover(key, Boolean(request.all))}
				>
					<svelte:boundary>
						<Piece {...toGiven(piece, props)} />
						{#snippet failed()}
							<p class="m-0 max-w-[44ch] text-center text-sm text-base-500-400">
								{piece.name} cannot be drawn with these props yet. It needs something the Props panel
								cannot give it, such as a list.
							</p>
						{/snippet}
					</svelte:boundary>
				</div>
				{#if heights.get(key) === 0}
					<p class="m-0 max-w-[44ch] text-center text-sm text-base-500-400">
						{piece.name} shows nothing with these props. It may only show once it is opened, or need something
						put inside it.
					</p>
				{/if}
			{/if}
		{:catch}
			<p class="m-0 text-sm text-base-500-400">
				{piece.name} could not be loaded. Try the page again.
			</p>
		{/await}
	{/if}
{/snippet}

{#if request.all}
	<Component
		tag="main"
		class="theme-base min-h-svh overflow-x-clip px-4 pt-16 pb-10 {back}"
	>
		<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-3">
			{#each everything as piece (piece.slug)}
				<Component
					tag="section"
					class="theme-base flex min-w-0 flex-col overflow-hidden rounded-box border border-base-200-800"
				>
					<a
						href="/component/{piece.slug}"
						target="_top"
						class="block truncate border-b border-base-200-800 px-3 py-2 text-sm font-semibold no-underline"
					>
						{piece.name}
					</a>
					<!-- A box of its own for each: one that pins itself to the screen stays inside its card. -->
					<div
						class="relative grid h-44 place-items-center gap-2 overflow-hidden p-3 [contain:layout_paint]"
					>
						{@render drawing(piece, piece.slug, toStartProps(piece))}
					</div>
				</Component>
			{:else}
				<p class="m-0 text-sm text-base-500-400">No components here.</p>
			{/each}
		</div>
	</Component>
{:else}
	<Component
		tag="main"
		class="theme-base grid min-h-svh grid-cols-[minmax(0,1fr)] place-items-center overflow-x-clip px-5 pt-16 pb-10 {back}"
	>
		{#if info && load}
			<div
				class="flex max-w-full min-w-0 items-center justify-center gap-6 {info.layout === 'vertical'
					? 'flex-col'
					: 'flex-wrap'}"
			>
				{#each drawn as item (item.caption)}
					<figure
						class="m-0 grid max-w-full min-w-0 grid-cols-[minmax(0,auto)] justify-items-center gap-2"
					>
						{@render drawing(info, item.caption, item.props)}
						{#if item.caption}
							<figcaption class="text-xs text-base-500-400">{item.caption}</figcaption>
						{/if}
					</figure>
				{/each}
			</div>
		{:else}
			<p class="m-0 text-sm text-base-500-400">No component here.</p>
		{/if}
	</Component>
{/if}

<style>
	/* The backgrounds his Storybook had: a grid of fine and bold lines, or a checkerboard, in the text's own colour. */
	:global(main.back-grid),
	:global(main.back-checker) {
		--line: color-mix(in oklab, currentColor 8%, transparent);
		--bold: color-mix(in oklab, currentColor 16%, transparent);
	}
	:global(main.back-grid) {
		background-image:
			linear-gradient(var(--bold) 1px, transparent 1px),
			linear-gradient(90deg, var(--bold) 1px, transparent 1px),
			linear-gradient(var(--line) 1px, transparent 1px),
			linear-gradient(90deg, var(--line) 1px, transparent 1px);
		background-size:
			100px 100px,
			100px 100px,
			20px 20px,
			20px 20px;
	}
	:global(main.back-checker) {
		background-image: repeating-conic-gradient(var(--line) 0% 25%, transparent 0% 50%);
		background-size: 20px 20px;
	}
</style>
