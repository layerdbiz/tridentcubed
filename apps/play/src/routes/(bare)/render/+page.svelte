<!-- The frame that draws one UI library component, live (#584). Its address says which, after the `#`: the component by
     its folders in the library, the story, the props the Props panel set and the background
     (`/render#c=atoms/button&story=color&p=…&bg=grid`). The component files are the library's own, brought in by Vite
     through the workspace link and loaded only when their page opens: nothing is copied into play, and a new library
     component is drawn here with nothing added. A component that cannot be drawn says so instead of breaking the page. -->
<script lang="ts">
	import { Component } from '@layerd/ui';
	import { createRawSnippet, onMount, type Component as PieceType } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import { findComponent, fromRenderHash, toDrawn, type ComponentInfoType } from '#lib';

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
	/** How tall each drawing came out, by its caption: one that is nothing tall says so instead of a blank page. */
	const heights = new SvelteMap<string, number>();

	const request = $derived(fromRenderHash(hash));
	const slug = $derived(request.slug);
	const info = $derived(findComponent(slug));
	const load = $derived(info ? loaders.get(info.file) : undefined);
	const drawn = $derived(info ? toDrawn(info, request.story, request.props) : []);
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
	<title>{info?.name ?? 'Component'} · Playground</title>
</svelte:head>

<Component
	tag="main"
	class="theme-base grid min-h-svh place-items-center px-5 pt-16 pb-10 {back}"
>
	{#if info && load}
		{#await load()}
			<p class="m-0 text-sm text-base-500-400">Loading {info.name}…</p>
		{:then module}
			{@const Piece = module.default}
			<div
				class="flex max-w-full min-w-0 items-center justify-center gap-6 {info.layout === 'vertical'
					? 'flex-col'
					: 'flex-wrap'}"
			>
				{#each drawn as item (item.caption)}
					<figure class="m-0 grid max-w-full min-w-0 justify-items-center gap-2">
						<div
							class="grid max-w-full min-w-0 justify-items-center"
							bind:clientHeight={
								() => heights.get(item.caption) ?? 0, (height) => heights.set(item.caption, height)
							}
						>
							<svelte:boundary>
								<Piece {...toGiven(info, item.props)} />
								{#snippet failed()}
									<p class="m-0 max-w-[44ch] text-center text-sm text-base-500-400">
										{info.name} cannot be drawn with these props yet. It needs something the Props panel
										cannot give it, such as a list.
									</p>
								{/snippet}
							</svelte:boundary>
						</div>
						{#if heights.get(item.caption) === 0}
							<p class="m-0 max-w-[44ch] text-center text-sm text-base-500-400">
								{info.name} shows nothing with these props. It may only show once it is opened, or need
								something put inside it.
							</p>
						{/if}
						{#if item.caption}
							<figcaption class="text-xs text-base-500-400">{item.caption}</figcaption>
						{/if}
					</figure>
				{/each}
			</div>
		{:catch}
			<p class="m-0 text-sm text-base-500-400">
				{info.name} could not be loaded. Try the page again.
			</p>
		{/await}
	{:else}
		<p class="m-0 text-sm text-base-500-400">No component here.</p>
	{/if}
</Component>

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
