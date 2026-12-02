<!-- One entry in the shell (#342, #584). In the normal view each version, in each theme picked, fills the room the
     page gives it, side by side when there is more than one. With screens picked it is drawn on each device at its
     real size, laid out by the packer so together they fill the page. The Controls are the same on every page:
     Versions, Theme, Direction, Background, Colour theme and Screens, then a component's Props. Every control is
     written into the address, and an address wins over what this browser kept. Library pieces only, with the
     theme's colours. -->
<script lang="ts">
	import { Accordion, Button, Component, Input, Switch } from '@layerd/ui';
	import { page } from '$app/state';
	import { onDestroy, onMount, untrack, type Snippet } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { toGroups, type PropType } from '../library/library';
	import { toPropValue, toRenderExtra, toStartProps } from '../library/render';
	import Amount from './amount.svelte';
	import { Canvas, EDGE } from './canvas.svelte';
	import type { EntryType } from './catalog';
	import Choices from './choices.svelte';
	import { setViews } from './current.svelte';
	import Device from './device.svelte';
	import { toBody } from './devices';
	import Dock from './dock.svelte';
	import { findComponent } from './entries';
	import Float from './float.svelte';
	import { keep, readKept } from './keep';
	import { toPacked } from './pack';
	import Page from './page.svelte';
	import {
		BACKGROUNDS,
		COLOURS,
		CONTAINER_LIMITS,
		DIRECTIONS,
		MODES,
		SCREENS,
		SIZE_LIMITS,
		createSettings,
		fromHash,
		pickScreen,
		toFrames,
		toHash,
		toKept,
		toLayout,
		toSettingsText,
		toThemes,
		toggle,
		type ScreenType,
		type ThemeType
	} from './settings';
	import { isWide } from './side.svelte';
	import Stage from './stage.svelte';

	type BoardProps = { entry: EntryType };

	let { entry }: BoardProps = $props();

	// The page is remade for each entry ({#key} in its route), so the entry it opened on is the one it keeps.
	const { kind, slug, options } = untrack(() => entry);
	/** A library component's props and notes; nothing for the other kinds. */
	const info = kind === 'component' ? findComponent(slug) : undefined;
	// What is kept is kept per kind: a component stays in both themes while a prototype stays in the viewer's own.
	const KEY = `play:v3:${kind}`;
	const DOCK_KEY = 'play:v3:dock';
	/** The desktop controls panel's width and its gap from the edge. */
	const DOCK_ROOM = 324;
	/** On screen at the fitted zoom: each device's name line, and the space between devices (less on a phone). */
	const label = $derived(isWide() ? 30 : 22);
	const gap = $derived(isWide() ? 28 : 20);

	const dark = new MediaQuery('prefers-color-scheme: dark');
	const system: ThemeType = $derived(dark.current ? 'dark' : 'light');

	// What was kept, then whatever the address names on top: a link with #v=b changes the version and nothing else.
	let settings = $state(
		fromHash(
			untrack(() => page.url.hash) || location.hash,
			fromHash(readKept(KEY) ?? '', createSettings(options, kind), options),
			options
		)
	);
	/** What the Props panel has set on a library component. */
	let given: Record<string, unknown> = $state(info ? toStartProps(info) : {});
	/** How many times the component has told each of its events, since the page opened. */
	let told: Record<string, number> = $state({});
	let isDockOpen = $state(isWide() && readKept(DOCK_KEY) === 'open');
	let copyNote = $state({ link: '', settings: '' });
	let copied = $state('');
	let copyTimer: ReturnType<typeof setTimeout> | undefined;

	const canvas = new Canvas();
	const frames = $derived(toFrames(settings, options, system));
	const themes = $derived(toThemes(settings.mode, system));
	const isNormal = $derived(settings.screens.length === 0);
	const layout = $derived(toLayout(settings.views.length, themes.length, settings.direction));
	const address = `${location.host}${location.pathname}`;
	const container = $derived(settings.isContainerOn ? settings.container : null);
	/** A component's frame is told its props and background in its address, so a change needs no reload. */
	const extra = $derived(info ? toRenderExtra(given, settings.background) : '');
	const groups = info ? toGroups(info.props) : [];

	const bodies = $derived(
		frames.map((frame) =>
			frame.kind && frame.width && frame.height
				? toBody(frame.kind, frame.width, frame.height)
				: null
		)
	);
	const packed = $derived.by(() => {
		if (isNormal) return null;
		const room = canvas.room;
		return toPacked(
			bodies.map((body) => ({ width: body?.width ?? 0, height: body?.height ?? 0 })),
			{ width: Math.max(1, room.width - 2 * EDGE), height: Math.max(1, room.height - 2 * EDGE) },
			gap,
			label,
			// One version in one theme on every device stays together.
			frames.map((frame) => `${frame.view}:${frame.theme}`)
		);
	});
	/** With more than one version or theme, a soft panel behind each one's devices shows which belong together. */
	const blocks = $derived.by(() => {
		if (!packed || settings.views.length * themes.length < 2) return [];
		const margin = gap / 2 - 4;
		const found = new Map<string, { x: number; y: number; right: number; bottom: number }>();
		for (const [index, frame] of frames.entries()) {
			const place = packed.places[index];
			if (!place) continue;
			const key = `${frame.view}:${frame.theme}`;
			const block = found.get(key) ?? { x: place.x, y: place.y, right: 0, bottom: 0 };
			found.set(key, {
				x: Math.min(block.x, place.x),
				y: Math.min(block.y, place.y),
				right: Math.max(block.right, place.x + place.width),
				bottom: Math.max(block.bottom, place.y + place.height)
			});
		}
		const pad = margin / packed.scale;
		return [...found].map(([key, block]) => ({
			key,
			x: block.x - pad,
			y: block.y - pad,
			width: block.right - block.x + 2 * pad,
			height: block.bottom - block.y + 2 * pad,
			radius: 12 / packed.scale
		}));
	});

	const viewOptions = options.map((option) => ({ value: option.slug, label: option.label }));
	const screenOptions = toOptions(
		Object.fromEntries(
			(Object.keys(SCREENS) as ScreenType[]).map((screen) => [screen, SCREENS[screen].label])
		) as Record<ScreenType, string>
	);
	const viewNames = $derived(
		settings.views
			.map((view) => options.find((option) => option.slug === view)?.label ?? view)
			.join(', ')
	);
	const screenNames = $derived(
		settings.screens.map((screen) => SCREENS[screen].label).join(', ') || 'None'
	);

	function toOptions<T extends string>(names: Record<T, string>): { value: T; label: string }[] {
		return (Object.keys(names) as T[]).map((value) => ({ value, label: names[value] }));
	}

	function showScreen(screen: ScreenType) {
		settings.screens = pickScreen(settings.screens, screen);
		if (settings.screens.length) settings.devices = [...settings.screens];
	}

	function setProp(prop: PropType, value: unknown) {
		const next = toPropValue(prop, value);
		if (next === undefined) delete given[prop.name];
		else given[prop.name] = next;
	}

	$effect(() => {
		const hash = toHash(settings);
		keep(KEY, toKept(settings));
		// Straight to the browser and in order, keeping SvelteKit's own history state: only the hash changes.
		history.replaceState(history.state, '', `#${hash}`);
		setViews(settings.views);
	});

	// The devices change, or the room they fill does: lay them out again and fit them. A view the viewer zoomed is
	// left where it is when only the room changes.
	let laidOut = '';
	$effect(() => {
		if (!packed) return;
		canvas.content = { width: packed.width, height: packed.height };
		const key = frames.map((frame) => `${frame.key}:${frame.width}x${frame.height}`).join();
		const isNew = key !== laidOut;
		laidOut = key;
		untrack(() => {
			if (isNew || canvas.isFitted) canvas.fit();
		});
	});

	$effect(() => {
		if (isWide()) keep(DOCK_KEY, isDockOpen ? 'open' : 'shut');
		// On a desktop the panel floats over the canvas: the devices are laid out in the room beside it.
		canvas.inset = isWide() && isDockOpen ? DOCK_ROOM : 0;
	});

	onMount(() => {
		// A link in the menu to another file of this entry, or to its devices, changes only the address's hash.
		const onHash = () => (settings = fromHash(location.hash, settings, options));
		// A component's frame says when one of its events is told (lib/library, the render page).
		const onMessage = (event: MessageEvent) => {
			if (event.origin !== location.origin || event.data?.play !== 'event') return;
			const name = String(event.data.name);
			told[name] = (told[name] ?? 0) + 1;
		};
		window.addEventListener('hashchange', onHash);
		window.addEventListener('message', onMessage);
		return () => {
			window.removeEventListener('hashchange', onHash);
			window.removeEventListener('message', onMessage);
		};
	});

	/** The link to send a client: the first version shown, on a page of its own, with nothing of play around it. */
	function toClientLink(): string {
		const view = options.find((option) => option.slug === settings.views[0]) ?? options[0];
		return `${location.origin}${view?.page ?? '/'}${extra}`;
	}

	async function copy(what: 'link' | 'settings') {
		const text =
			what === 'link'
				? toClientLink()
				: toSettingsText(settings, options, `${location.origin}${location.pathname}`);
		try {
			await navigator.clipboard.writeText(text);
			copied = '';
			copyNote[what] = 'Copied';
		} catch {
			// No clipboard here (an older phone, or no permission): show the text to select instead.
			copied = text;
			copyNote[what] = 'Select and copy';
		}
		clearTimeout(copyTimer);
		copyTimer = setTimeout(() => (copyNote = { link: '', settings: '' }), 1600);
	}

	onDestroy(() => {
		clearTimeout(copyTimer);
		setViews([]);
	});
</script>

<svelte:head>
	<title>{entry.label} · Playground</title>
</svelte:head>

{#snippet fold(name: string, now: string, body: Snippet, isOpen = true)}
	<Accordion
		sm
		open={isOpen}
		icon="icon-[mdi--chevron-down]"
		class="border-b border-base-200-800"
	>
		{#snippet head()}
			<b class="shrink-0">{name}</b>
			<span class="min-w-0 flex-1 truncate text-end text-base-500-400">{now}</span>
		{/snippet}
		{@render body()}
	</Accordion>
{/snippet}

{#snippet note(words: string)}
	<p class="m-0 text-xs text-base-500-400">{words}</p>
{/snippet}

{#snippet versionsBody()}
	<Choices
		label="Versions"
		options={viewOptions}
		picked={settings.views}
		onpick={(view) => (settings.views = toggle(settings.views, view))}
	/>
	{#if options.length > 1}
		<Button
			ghost
			sm
			label="Show all {options.length}"
			icon="icon-[mdi--view-grid-outline]"
			onclick={() => (settings.views = options.map((option) => option.slug))}
		/>
		{@render note('Pick one, or several to see them side by side.')}
	{/if}
{/snippet}

{#snippet themeBody()}
	<Choices
		label="Theme"
		options={toOptions(MODES)}
		picked={[settings.mode]}
		onpick={(mode) => (settings.mode = mode)}
	/>
	{@render note('System follows this device. Both shows light and dark side by side.')}
{/snippet}

{#snippet directionBody()}
	<Choices
		label="Direction"
		options={toOptions(DIRECTIONS)}
		picked={[settings.direction]}
		onpick={(direction) => (settings.direction = direction)}
	/>
	{@render note(
		isNormal
			? 'Which way things run when they sit side by side.'
			: 'On the devices, they are packed to fill the page instead.'
	)}
{/snippet}

{#snippet backgroundBody()}
	<Choices
		label="Background"
		options={toOptions(BACKGROUNDS)}
		picked={[settings.background]}
		disabled={!info}
		onpick={(background) => (settings.background = background)}
	/>
	{@render note(
		info ? 'What the component sits on.' : 'For components. A whole page covers its background.'
	)}
{/snippet}

{#snippet colourBody()}
	<Choices
		label="Colour theme"
		options={toOptions(COLOURS)}
		picked={[settings.colour]}
		disabled={kind === 'prototype'}
		onpick={(colour) => (settings.colour = colour)}
	/>
	{#if kind === 'prototype'}
		{@render note('A prototype brings its own colours. These are the UI library’s.')}
	{/if}
{/snippet}

{#snippet screensBody()}
	<Choices
		label="Screens"
		options={screenOptions}
		picked={settings.screens}
		onpick={showScreen}
	/>
	{@render note(
		'With none picked the page fills this screen. Pick some to see it on each at its real size: Monitor 1920 × 1080, Laptop 1470 × 956, Tablet 820 × 1180, Phone 393 × 852, Paper 816 × 1056.'
	)}
	{#if settings.screens.includes('custom')}
		<div class="grid grid-cols-2 gap-2">
			<Amount
				label="Width"
				bind:value={settings.width}
				least={SIZE_LIMITS.least}
				most={SIZE_LIMITS.most}
			/>
			<Amount
				label="Height"
				bind:value={settings.height}
				least={SIZE_LIMITS.least}
				most={SIZE_LIMITS.most}
			/>
		</div>
	{/if}
	{#if !isNormal}
		<div class="flex flex-wrap gap-1">
			<Button
				ghost
				sm
				label="Fit them all"
				icon="icon-[mdi--fit-to-screen-outline]"
				onclick={() => canvas.fit()}
			/>
			<Button
				ghost
				sm
				label="Back to the normal view"
				icon="icon-[mdi--close]"
				onclick={() => (settings.screens = [])}
			/>
		</div>
	{/if}
{/snippet}

{#snippet propsBody()}
	<Button
		ghost
		sm
		label="Reset"
		icon="icon-[mdi--restore]"
		onclick={() => (given = info ? toStartProps(info) : {})}
	/>
	{#each groups as group (group.name)}
		<div class="grid gap-2">
			<b class="text-[11px] tracking-[0.08em] text-base-500-400 uppercase">{group.name}</b>
			{#each group.props as prop (prop.name)}
				{#if prop.control === 'switch'}
					<label
						class="flex items-center justify-between gap-3 text-sm"
						title={prop.description}
					>
						<span>{prop.name}</span>
						<Switch
							label={prop.name}
							bind:checked={() => given[prop.name] === true, (isOn) => setProp(prop, isOn)}
						/>
					</label>
				{:else if prop.control === 'choice'}
					<div
						class="grid gap-1 text-sm"
						title={prop.description}
					>
						<span>{prop.name}</span>
						<Choices
							label={prop.name}
							options={(prop.options ?? []).map((value) => ({ value, label: value }))}
							picked={typeof given[prop.name] === 'string' ? [given[prop.name] as string] : []}
							onpick={(value) => setProp(prop, given[prop.name] === value ? undefined : value)}
						/>
					</div>
				{:else if prop.control === 'event'}
					<p
						class="m-0 flex items-center justify-between gap-3 text-sm"
						title={prop.description}
					>
						<span>{prop.name}</span>
						<span class="text-base-500-400 tabular-nums">
							{told[prop.name] ? `told ${told[prop.name]}×` : 'not yet'}
						</span>
					</p>
				{:else}
					<Input
						sm
						type={prop.control === 'number' ? 'number' : 'text'}
						label={prop.name}
						help={prop.description}
						bind:value={
							() => (given[prop.name] === undefined ? '' : String(given[prop.name])),
							(value) => setProp(prop, value)
						}
					/>
				{/if}
			{/each}
		</div>
	{:else}
		{@render note('This component takes no props a control can set.')}
	{/each}
{/snippet}

{#snippet containerBody()}
	<label class="flex items-center justify-between gap-3 text-sm">
		<span>Hold the container's width</span>
		<Switch
			label="Hold the container's width"
			bind:checked={settings.isContainerOn}
		/>
	</label>
	{#if settings.isContainerOn}
		<Amount
			label="Container width"
			bind:value={settings.container}
			least={CONTAINER_LIMITS.least}
			most={CONTAINER_LIMITS.most}
		/>
	{/if}
	{@render note(
		'For container queries: the box marked data-container (or the page’s body) is held to this width while the screen keeps its own size.'
	)}
{/snippet}

<Component class="theme-heavy relative flex min-h-0 flex-1">
	{#if isNormal}
		<div
			class="grid min-w-0 flex-1 gap-px bg-base-300-700"
			style:grid-auto-flow={layout.flow}
			style:grid-template-columns={layout.flow === 'row'
				? `repeat(${layout.columns}, minmax(0, 1fr))`
				: undefined}
			style:grid-template-rows={layout.flow === 'column'
				? `repeat(${layout.rows}, minmax(0, 1fr))`
				: undefined}
			style:grid-auto-columns="minmax(0, 1fr)"
			style:grid-auto-rows="minmax(0, 1fr)"
		>
			{#each frames as frame (frame.key)}
				<div class="theme-base flex min-h-0 min-w-0 flex-col">
					{#if frame.name}
						<div class="shrink-0 truncate px-3 py-1 text-center text-xs font-semibold">
							{frame.name}
						</div>
					{/if}
					<div class="min-h-0 flex-1">
						<Page
							url={frame.url}
							{extra}
							title={frame.name || entry.label}
							{kind}
							theme={frame.theme}
							colour={settings.colour}
							{container}
							canvas={null}
						/>
					</div>
				</div>
			{/each}
		</div>
	{:else if packed}
		<!-- Room above the devices for the two floating buttons, so no device's name sits under one. -->
		<div class="flex min-h-0 min-w-0 flex-1 pt-12">
			<Stage {canvas}>
				<div
					class="relative"
					style:width="{packed.width}px"
					style:height="{packed.height}px"
				>
					{#each blocks as block (block.key)}
						<div
							class="absolute bg-base-100-800/60"
							style:left="{block.x}px"
							style:top="{block.y}px"
							style:width="{block.width}px"
							style:height="{block.height}px"
							style:border-radius="{block.radius}px"
						></div>
					{/each}
					{#each frames as frame, index (frame.key)}
						{@const body = bodies[index]}
						{@const place = packed.places[index]}
						{#if body && place}
							<Device
								{frame}
								{body}
								{place}
								label={label / packed.scale}
								fit={packed.scale}
								{address}
								{kind}
								colour={settings.colour}
								{extra}
								{container}
								{canvas}
								onfocus={() => canvas.show(place)}
							/>
						{/if}
					{/each}
				</div>
			</Stage>
		</div>
	{/if}

	{#if !isDockOpen}
		<Float side="right">
			<Button
				ghost
				variant="icon"
				icon="icon-[mdi--tune-variant]"
				label="Controls"
				aria-label="Controls"
				aria-expanded={false}
				onclick={() => (isDockOpen = true)}
			/>
		</Float>
	{/if}

	<Dock bind:isOpen={isDockOpen}>
		<div class="grid gap-2 border-b border-base-200-800 p-3">
			<Button
				primary
				sm
				width="full"
				icon="icon-[mdi--link-variant]"
				label={copyNote.link || 'Copy client link'}
				title="The link to send: this page on its own, with no menu and no buttons"
				onclick={() => copy('link')}
			/>
			<Button
				lite
				sm
				width="full"
				icon="icon-[mdi--content-copy]"
				label={copyNote.settings || 'Copy settings'}
				title="This page in play, with every control as it is now"
				onclick={() => copy('settings')}
			/>
			{#if copied}
				<textarea
					readonly
					rows="3"
					aria-label="What was copied, as text"
					class="theme-heavy w-full resize-none rounded-box border-0 p-2 font-mono text-[11px]"
					value={copied}></textarea>
			{/if}
		</div>
		{@render fold('Versions', viewNames, versionsBody)}
		{@render fold('Theme', MODES[settings.mode], themeBody)}
		{@render fold('Direction', DIRECTIONS[settings.direction], directionBody)}
		{@render fold('Background', BACKGROUNDS[settings.background], backgroundBody)}
		{@render fold('Colour theme', COLOURS[settings.colour], colourBody)}
		{@render fold('Screens', screenNames, screensBody)}
		{#if info}
			{@render fold('Props', info.name, propsBody)}
		{/if}
		{@render fold(
			'Container',
			settings.isContainerOn ? `${settings.container} px` : 'Off',
			containerBody,
			false
		)}
	</Dock>
</Component>
