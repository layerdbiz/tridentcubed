<!-- The frame that draws UI library components, live (#584). Its address says which, after the `#`: one component by
     its folders in the library, with its story, the props the Props panel set and the background
     (`/render#c=atoms/button&story=color&p=…&bg=grid`), or every component of one first folder at once
     (`/render#all=atoms`). The component files are the library's own, brought in by Vite through the workspace link
     and loaded only when they are drawn: nothing is copied into play, and a new library component is drawn here with
     nothing added. Every component is drawn for real (Justin, 2026-12-02): one that needs a list, rows or something
     put inside it is handed a small made-up example (examples.svelte). The page of every component draws each in a
     small frame of its own (`&card=1`), so one that opens over the whole screen, or takes its whole width, shows
     there as it does anywhere; the background the Controls set is drawn inside each. A component is drawn alone, from
     the top left at 0,0, straight into the page, with no box, centering or padding around it, so it gets the screen's
     whole width and its own media and container queries answer as on a real page (Justin, 2026-12-04). Several
     values of a story stack top to bottom. -->
<script lang="ts">
	import { Button, Component } from '@layerd/ui';
	import { createRawSnippet, onMount, type Component as PieceType } from 'svelte';
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';
	import {
		findComponent,
		fromRenderHash,
		library,
		toCardUrl,
		toHelperProps,
		toStartProps
	} from '#lib/app';
	import { setStoryInfo, Story } from '#lib/components';
	import type { ComponentInfoType } from '@layerd/tools/files.component';
	import { toExample } from '#lib/app/render/render-examples.svelte';

	type ModuleType = { default: PieceType<Record<string, unknown>> };

	const files = import.meta.glob<ModuleType>(
		'@layerd/ui/components/{atoms,molecules,organisms}/**/*.svelte'
	);
	/** Play's Svelte prototypes (#668), drawn the same way: lettered copies of real pieces. */
	const prototypeFiles = import.meta.glob<ModuleType>('/src/lib/prototypes/components/**/*.svelte');
	/**
	 * Each file's loader by its place: `components/atoms/button/button.svelte` in the library,
	 * `prototypes/components/organisms/app-bar/app-bar-a.svelte` in Play.
	 */
	const loaders = new Map([
		...Object.entries(files).map(([path, load]) => [
			path.replace(/^.*\/components\//, 'components/'),
			load
		]),
		...Object.entries(prototypeFiles).map(([path, load]) => [path.replace('/src/lib/', ''), load])
	] as [string, () => Promise<ModuleType>][]);
	/**
	 * How a prototype is drawn, when its folder says: its Stories (`button.story.svelte` beside `button.svelte`, handed
	 * the version shown as `component`), or a page made up around it (`app-bar.example.svelte`, handed it as `piece`;
	 * Justin, 2026-12-05: "pretend screens are fine"), by its folder.
	 */
	const stories = new Map(
		Object.entries(
			import.meta.glob<ModuleType>('/src/lib/prototypes/components/**/*.story.svelte')
		).map(([path, load]) => [toFolder(path.replace('/src/lib/', '')), load])
	);
	const examples = new Map(
		Object.entries(
			import.meta.glob<ModuleType>('/src/lib/prototypes/components/**/*.example.svelte')
		).map(([path, load]) => [toFolder(path.replace('/src/lib/', '')), load])
	);

	function toFolder(file: string): string {
		return file.slice(0, file.lastIndexOf('/'));
	}

	/** What a card takes on from the page it sits in: light or dark, the colour theme, the icon set. */
	const WORN = ['style', 'data-theme', 'data-icons'];
	/** A card's height before its drawing says its own, and the least and most it may be, in pixels. */
	const CARD = { start: 176, least: 96, most: 560 };
	/** A card's height while its drawing is open over the whole of it (a dialog, a menu), or made to fill a screen. */
	const OVER = 420;
	/** The room a card leaves around its drawing, top and bottom together. */
	const PAD = 24;

	let hash = $state(location.hash);
	/** What was picked in each drawing, by its name, so a menu or a row of tabs answers a press. */
	const picks = new SvelteMap<string, unknown>();
	/** The drawings that were closed (a dialog): a button opens each again. */
	const shut = new SvelteSet<string>();
	/** How tall each card's drawing says it is, on the page of every component. */
	const heights = new SvelteMap<string, number>();

	const request = $derived(fromRenderHash(hash));
	const info = $derived(findComponent(request.slug));
	const own = $derived(toExample(request.slug, request.story));
	/** What is drawn: the component, or the one it is a part of when it only shows inside another. */
	const shown = $derived(own.within ? findComponent(own.within) : info);
	const example = $derived(own.within ? toExample(own.within, request.story) : own);
	// Every Story on the page reads the props of the component the address names.
	setStoryInfo(() => info);
	/** The helpers the Controls set for the whole page, as props every drawing is handed. */
	const helpers = $derived(toHelperProps(request.helpers));
	const isCard = $derived(request.isCard && parent !== window);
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
	/** A card on the page of every component keeps a little room; a drawing on its own has none. */
	const room = $derived(isCard && !example.isFull ? 'p-3' : '');

	onMount(() => {
		const onHash = () => (hash = location.hash);
		const onMessage = (event: MessageEvent) => {
			if (event.origin !== location.origin || event.data?.play !== 'card') return;
			heights.set(String(event.data.slug), Number(event.data.height));
		};
		window.addEventListener('hashchange', onHash);
		window.addEventListener('message', onMessage);
		const stops = isCard ? [wear(), join()] : [];
		return () => {
			window.removeEventListener('hashchange', onHash);
			window.removeEventListener('message', onMessage);
			for (const stop of stops) stop();
		};
	});

	/** A card looks as the page it sits in does, and goes on doing so when the Controls change that page. */
	function wear(): () => void {
		const from = parent.document.documentElement;
		const to = document.documentElement;
		function copy() {
			for (const name of WORN) {
				const value = from.getAttribute(name);
				if (to.getAttribute(name) === value) continue;
				if (value === null) to.removeAttribute(name);
				else to.setAttribute(name, value);
			}
		}
		const observer = new MutationObserver(copy);
		observer.observe(from, { attributes: true, attributeFilter: WORN });
		observer.observe(to, { attributes: true, attributeFilter: WORN });
		copy();
		return () => observer.disconnect();
	}

	/** A card joins the cards of the same component in the shell's other frames, so they are pressed together. */
	function join(): () => void {
		try {
			return window.top?.playJoin?.(document, `card:${request.slug}`) ?? (() => {});
		} catch {
			// Shown somewhere that is not play's shell: it stays on its own.
			return () => {};
		}
	}

	/** A card tells the page around it how tall its drawing is, so its frame is made to fit. */
	function measure(node: HTMLElement) {
		if (!isCard) return;
		const slug = request.slug;
		const isFull = example.isFull;
		function tell() {
			const isOver = Boolean(document.querySelector(':modal, :popover-open'));
			const height = isFull ? OVER : Math.max(node.offsetHeight + PAD, isOver ? OVER : 0);
			parent.postMessage({ play: 'card', slug, height }, location.origin);
		}
		const sizes = new ResizeObserver(tell);
		sizes.observe(node);
		const changes = new MutationObserver(tell);
		changes.observe(document.body, {
			subtree: true,
			childList: true,
			attributes: true,
			attributeFilter: ['open']
		});
		document.addEventListener('toggle', tell, true);
		tell();
		return () => {
			sizes.disconnect();
			changes.disconnect();
			document.removeEventListener('toggle', tell, true);
		};
	}

	function toHeight(slug: string): number {
		return Math.min(CARD.most, Math.max(CARD.least, heights.get(slug) ?? CARD.start));
	}

	function toMessage(error: unknown): string {
		return error instanceof Error ? error.message : String(error);
	}

	/**
	 * The props one drawing is given: its example's, its own name as its words, the panel's, then the helpers the
	 * Controls set for every component; a listener on each
	 * of the component's events that tells the shell when it is told; and its own name inside it when it takes no
	 * words any other way. A pick is kept and handed back as its value, and a close takes it away, as the page that
	 * uses the component would.
	 */
	function toGiven(
		piece: ComponentInfoType,
		key: string,
		props: Record<string, unknown>
	): Record<string, unknown> {
		const given: Record<string, unknown> = {
			...example.props,
			...toStartProps(piece),
			...props,
			...helpers
		};
		const tell = (name: string) => parent.postMessage({ play: 'event', name }, location.origin);
		for (const prop of piece.props) {
			// What the example hands over stays: a prop that may be a function is not always an event.
			if (prop.control !== 'event' || prop.name in example.props) continue;
			given[prop.name] = () => tell(prop.name);
		}
		if (piece.props.some((prop) => prop.name === 'onpick')) {
			if (picks.has(key)) given.value = picks.get(key);
			given.onpick = (value: unknown) => {
				picks.set(key, value);
				tell('onpick');
			};
		}
		if (piece.props.some((prop) => prop.name === 'onclose'))
			given.onclose = () => {
				shut.add(key);
				tell('onclose');
			};
		if (piece.takes.children && !piece.takes.label && !given.children)
			given.children = createRawSnippet(() => ({ render: () => `<span>${piece.name}</span>` }));
		return given;
	}
</script>

<svelte:head>
	<title>{info?.name ?? 'Components'} · Playground</title>
</svelte:head>

<!-- One component with its props, or the error it stopped with. -->
{#snippet alone(
	Piece: PieceType<Record<string, unknown>>,
	given: Record<string, unknown>,
	name: string
)}
	<svelte:boundary>
		<Piece {...given} />
		{#snippet failed(error)}
			<p class="m-0 text-sm text-base-500-400">{name} stopped with an error: {toMessage(error)}</p>
		{/snippet}
	</svelte:boundary>
{/snippet}

<!-- One drawing: the component with its props, in the box its example asks for. -->
{#snippet drawing(piece: ComponentInfoType, key: string, props: Record<string, unknown>)}
	{@const loader = loaders.get(piece.file)}
	{#if loader}
		{#await loader()}
			<p class="m-0 text-sm text-base-500-400">Loading {piece.name}…</p>
		{:then module}
			{@const Piece = module.default}
			<!-- One drawing on the Canvas view is the piece alone, with the props its address gives. -->
			{@const told = request.isDrawing ? undefined : stories.get(toFolder(piece.file))}
			{@const made = request.isDrawing ? undefined : examples.get(toFolder(piece.file))}
			{#if told}
				{#await told() then shown}
					{@render alone(shown.default, { component: Piece }, piece.name)}
				{/await}
			{:else if made}
				{#await made() then shown}
					{@render alone(shown.default, { piece: Piece }, piece.name)}
				{/await}
			{:else if shut.has(key)}
				<Button
					label="Open {piece.name}"
					sm
					onclick={() => shut.delete(key)}
				/>
			{:else}
				<!-- Only a piece that needs room to stand in (a height) gets a box; anything else goes straight in. -->
				{#if example.box}
					<div class={example.box}>
						{@render alone(Piece, toGiven(piece, key, props), piece.name)}
					</div>
				{:else}
					{@render alone(Piece, toGiven(piece, key, props), piece.name)}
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
		class="theme-base min-h-svh overflow-x-clip px-4 pt-16 pb-10"
	>
		<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] items-start gap-3">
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
					<!-- A frame of its own for each: it is drawn there as it is on a page, whatever it covers or fills. -->
					<iframe
						title={piece.name}
						src={toCardUrl(piece.slug, request.background, request.helpers)}
						loading="lazy"
						class="block w-full border-0"
						style:height="{toHeight(piece.slug)}px"
					></iframe>
				</Component>
			{:else}
				<p class="m-0 text-sm text-base-500-400">No components here.</p>
			{/each}
		</div>
	</Component>
{:else}
	<Component
		tag="main"
		class="theme-base min-h-svh {room} {back}"
	>
		{#if info && shown}
			<div {@attach measure}>
				<!-- The story the address names; several values stack one under the other, each named under it. -->
				<Story
					story={request.story}
					direction="vertical"
				>
					{#snippet children(props, caption)}
						{@render drawing(shown, caption, { ...request.props, ...props })}
					{/snippet}
				</Story>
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
