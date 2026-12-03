<!-- One entry in the shell (#342, #584). In the normal view each version, in each theme picked, fills the room the
     page gives it, side by side when there is more than one. With screens picked it is drawn on each device at its
     real size, laid out by the packer so together they fill the page, right up under the two floating buttons. The
     Controls are the same on every page and small (Justin, 2026-12-02): each choice is a dropdown, with no words of
     explanation, and what the viewer sets is kept in this browser for every page. Every control is also written into
     the address, and an address wins over what was kept. Library pieces only, with the theme's colours. -->
<script lang="ts">
	import { Accordion, Button, Component, Input, Select, Switch } from '@layerd/ui';
	import { page } from '$app/state';
	import { onDestroy, onMount, untrack, type Snippet } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { toGroups, type PropType } from '../library/library';
	import { toPropValue, toRenderExtra, toStartProps } from '../library/render';
	import Amount from './amount.svelte';
	import { Canvas, EDGE } from './canvas.svelte';
	import type { EntryType } from './catalog';
	import Choice from './choice.svelte';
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
		toPicked,
		toSettingsText,
		toThemes,
		toggle,
		type BackgroundType,
		type ColourType,
		type DirectionType,
		type KeptType,
		type ModeType,
		type ScreenType,
		type ThemeType
	} from './settings';
	import { isWide, opensScreens, setOpensScreens } from './side.svelte';
	import Stage from './stage.svelte';

	type BoardProps = { entry: EntryType };

	let { entry }: BoardProps = $props();

	// The page is remade for each entry ({#key} in its route), so the entry it opened on is the one it keeps.
	const { kind, slug, options } = untrack(() => entry);
	const isComponent = kind === 'component';
	/** A library component's props and notes; nothing for the other kinds, or for a page of every component. */
	const info = isComponent ? findComponent(slug) : undefined;
	// What the viewer sets is kept for every page, so a choice made on one page is still made on the next.
	const KEY = 'play:v4:controls';
	const DOCK_KEY = 'play:v4:dock';
	/** Where the canvas was left, so the next page opens on the same zoom and place. */
	const VIEW_KEY = 'play:v4:view';
	/** Whether the screens are kept together, and where each was put when they are not. */
	const GROUP_KEY = 'play:v4:group';
	const SPOTS_KEY = 'play:v4:spots';
	/** The strip at the top that the two floating buttons sit over: the devices are fitted under it. */
	const FLOATS = 52;
	/** The choice a prop's dropdown shows while the component is left to its own. */
	const OWN = '-';
	/** The Controls' dropdown choices in the theme's ink, not its second colour. */
	const INK =
		'[--theme-color-secondary:var(--color-base-950)] [--color-secondary-400:var(--color-base-700)]';
	/** On screen at the fitted zoom: each device's name line, and the space between devices (less on a phone). */
	const label = $derived(isWide() ? 30 : 22);
	const gap = $derived(isWide() ? 28 : 20);

	const dark = new MediaQuery('prefers-color-scheme: dark');
	const system: ThemeType = $derived(dark.current ? 'dark' : 'light');

	const kept = readKept(KEY) ?? '';
	/** The controls the viewer has set themselves: only these are kept, so the rest keep each page's own start. */
	const picked = new Set<KeptType>(toPicked(kept));
	// What was kept, then whatever the address names on top: a link with #v=b changes the version and nothing else.
	let settings = $state(toStart());

	function toStart() {
		const address = untrack(() => page.url.hash) || location.hash;
		const start = fromHash(
			address,
			fromHash(kept, createSettings(options, kind), options),
			options
		);
		// A page opened with no word on screens in its address (typed, or a link from outside) follows the Controls'
		// choice of where pages open, as the menu's own links do.
		if (!/(^|[#&])s=/.test(address) && opensScreens()) start.screens = [...start.devices];
		return start;
	}
	/** Together, laid out to fill the page; or free, each where the viewer put it. */
	let isGrouped = $state(readKept(GROUP_KEY) !== 'free');
	/** How far each screen was moved from where the layout put it, by its frame's key, in the canvas's pixels. */
	let spots: Record<string, { x: number; y: number }> = $state(readSpots());
	/** What the Props panel has set on a library component. */
	let given: Record<string, unknown> = $state(info ? toStartProps(info) : {});
	/** How many times the component has told each of its events, since the page opened. */
	let told: Record<string, number> = $state({});
	let isDockOpen = $state(readKept(DOCK_KEY) === 'open');
	/** On a phone, the room the open Controls take at the bottom: the page keeps clear of it. */
	let dockRest = $state(0);
	let copyNote = $state({ link: '', settings: '' });
	let copied = $state('');
	let copyTimer: ReturnType<typeof setTimeout> | undefined;

	const canvas = new Canvas();
	canvas.top = FLOATS;
	const frames = $derived(toFrames(settings, options, system));
	const themes = $derived(toThemes(settings.mode, system));
	const isNormal = $derived(settings.screens.length === 0);
	const layout = $derived(toLayout(settings.views.length, themes.length, settings.direction));
	const address = `${location.host}${location.pathname}`;
	const container = $derived(settings.isContainerOn ? settings.container : null);
	/** A component's frame is told its props and background in its address, so a change needs no reload. */
	const extra = $derived(isComponent ? toRenderExtra(given, settings.background) : '');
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
		if (!packed || !isGrouped || settings.views.length * themes.length < 2) return [];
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

	/** Where each device lies: where the layout put it, moved by the viewer when the screens are free. */
	const places = $derived(
		(packed?.places ?? []).map((place, index) => {
			const spot = isGrouped ? undefined : spots[frames[index]?.key ?? ''];
			return spot ? { ...place, x: place.x + spot.x, y: place.y + spot.y } : place;
		})
	);
	/** What the screens show, whatever page they show it for: the same on the next page keeps the same view. */
	const shape = $derived(frames.map((frame) => `${frame.theme}:${frame.screen}`).join());

	const viewOptions = options.map((option) => ({ value: option.slug, label: option.label }));
	const screenOptions = toOptions(
		Object.fromEntries(
			(Object.keys(SCREENS) as ScreenType[]).map((screen) => [screen, SCREENS[screen].label])
		) as Record<ScreenType, string>
	);
	function toOptions<T extends string>(names: Record<T, string>): { value: T; label: string }[] {
		return (Object.keys(names) as T[]).map((value) => ({ value, label: names[value] }));
	}

	/** The viewer sets a control: it is changed, and kept for every page from now on. */
	function set(key: KeptType, change: () => void) {
		picked.add(key);
		change();
	}

	function showScreen(screen: ScreenType) {
		set('e', () => {
			settings.screens = pickScreen(settings.screens, screen);
			if (settings.screens.length) settings.devices = [...settings.screens];
		});
		setOpensScreens(settings.screens.length > 0);
	}

	/**
	 * Where pages open, here and from the menu from now on: on the screens last shown, or filling the page.
	 */
	function openOnScreens(isOn: boolean) {
		settings.screens = isOn ? [...settings.devices] : [];
		setOpensScreens(isOn);
	}

	function readSpots(): Record<string, { x: number; y: number }> {
		try {
			const kept: unknown = JSON.parse(readKept(SPOTS_KEY) ?? '{}');
			return kept && typeof kept === 'object'
				? (kept as Record<string, { x: number; y: number }>)
				: {};
		} catch {
			return {};
		}
	}

	/** The views the canvas was left on, by what the screens showed (`shape`). */
	function readLeft(): Record<string, { scale: number; x: number; y: number }> {
		try {
			const kept: unknown = JSON.parse(readKept(VIEW_KEY) ?? '{}');
			return kept && typeof kept === 'object'
				? (kept as Record<string, { scale: number; x: number; y: number }>)
				: {};
		} catch {
			return {};
		}
	}

	/** The view left on these same screens, when the viewer had moved or zoomed it. */
	function readView(): { scale: number; x: number; y: number } | null {
		const left = readLeft()[shape];
		const isKnown = left && [left.scale, left.x, left.y].every((each) => Number.isFinite(each));
		return isKnown ? { scale: left.scale, x: left.x, y: left.y } : null;
	}

	/** Keeps the view as it is now for these screens; a fitted view is not kept, so the next page fits too. */
	function keepView() {
		const left = readLeft();
		if (canvas.isFitted) delete left[shape];
		else left[shape] = canvas.view;
		keep(VIEW_KEY, JSON.stringify(left));
	}

	function moveScreen(key: string, dx: number, dy: number) {
		const spot = spots[key] ?? { x: 0, y: 0 };
		spots[key] = { x: spot.x + dx, y: spot.y + dy };
	}

	/** The Custom screen pulled to a new size, on every device that shows it. */
	function resizeScreen(width: number, height: number) {
		const hold = (value: number) =>
			Math.round(Math.min(SIZE_LIMITS.most, Math.max(SIZE_LIMITS.least, value)));
		set('w', () => {
			settings.width = hold(width);
			settings.height = hold(height);
		});
	}

	function setProp(prop: PropType, value: unknown) {
		const next = toPropValue(prop, value);
		if (next === undefined) delete given[prop.name];
		else given[prop.name] = next;
	}

	$effect(() => {
		const hash = toHash(settings);
		keep(KEY, toKept(settings, picked));
		// Straight to the browser and in order, keeping SvelteKit's own history state: only the hash changes.
		history.replaceState(history.state, '', `#${hash}`);
		setViews(settings.views);
	});

	// The devices change, or the room they fill does: lay them out again and fit them. A view the viewer zoomed or
	// moved is left where it is when only the room changes, and a page opened on the same screens as the one before
	// opens on the view that one was left on, so nothing jumps from page to page (Justin, 2026-12-02).
	let laidOut = '';
	$effect(() => {
		if (!packed) return;
		canvas.content = { width: packed.width, height: packed.height };
		const key = frames.map((frame) => frame.key).join();
		const isFirst = laidOut === '';
		const isNew = key !== laidOut;
		laidOut = key;
		untrack(() => {
			const left = isFirst ? readView() : null;
			if (left) canvas.set(left);
			else if (isNew || (canvas.isFitted && !canvas.isHeld)) canvas.fit();
		});
	});

	// Where the canvas is left, once it has stopped moving.
	let viewTimer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => {
		if (isNormal) return;
		// Read so that every move, zoom and fit is followed.
		void [canvas.isFitted, canvas.scale, canvas.x, canvas.y, shape];
		clearTimeout(viewTimer);
		viewTimer = setTimeout(keepView, 200);
	});

	$effect(() => keep(GROUP_KEY, isGrouped ? 'together' : 'free'));
	$effect(() => keep(SPOTS_KEY, JSON.stringify(spots)));

	$effect(() => keep(DOCK_KEY, isDockOpen ? 'open' : 'shut'));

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
		clearTimeout(viewTimer);
		// The view is kept as it is now, in case the timer had not run yet.
		if (!isNormal && laidOut) keepView();
		setViews([]);
	});
</script>

<svelte:head>
	<title>{entry.label} · Playground</title>
</svelte:head>

{#snippet fold(name: string, now: string, body: Snippet)}
	<Accordion
		sm
		open={false}
		icon="icon-[mdi--chevron-down]"
		class="border-t border-base-200-800"
	>
		{#snippet head()}
			<b class="shrink-0">{name}</b>
			<span class="min-w-0 flex-1 truncate text-end text-base-500-400">{now}</span>
		{/snippet}
		{@render body()}
	</Accordion>
{/snippet}

<!-- A component's props, each kind in a panel of its own that folds away (Justin, 2026-12-02). -->
{#snippet propsPanels()}
	<div class="flex items-center justify-between gap-2 border-t border-base-200-800 py-1 ps-3 pe-2">
		<b class="text-[11px] tracking-[0.08em] text-base-500-400 uppercase">Props</b>
		<Button
			ghost
			xs
			label="Reset"
			icon="icon-[mdi--restore]"
			onclick={() => (given = info ? toStartProps(info) : {})}
		/>
	</div>
	{#each groups as group (group.name)}
		<Accordion
			sm
			open={false}
			icon="icon-[mdi--chevron-down]"
			class="border-t border-base-200-800"
		>
			{#snippet head()}
				<b class="shrink-0">{group.name}</b>
				<span class="min-w-0 flex-1 truncate text-end text-base-500-400 tabular-nums">
					{group.props.length}
				</span>
			{/snippet}
			<div class="grid gap-2">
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
						<Choice
							label={prop.name}
							options={[
								{ value: OWN, label: 'Its own' },
								...(prop.options ?? []).map((value) => ({ value, label: value }))
							]}
							value={typeof given[prop.name] === 'string' ? (given[prop.name] as string) : OWN}
							onpick={(value) => setProp(prop, value === OWN ? undefined : value)}
						/>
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
							bind:value={
								() => (given[prop.name] === undefined ? '' : String(given[prop.name])),
								(value) => setProp(prop, value)
							}
						/>
					{/if}
				{/each}
			</div>
		</Accordion>
	{:else}
		<p class="m-0 px-3 pb-2 text-sm text-base-500-400">No props a control can set.</p>
	{/each}
{/snippet}

{#snippet containerBody()}
	<label class="flex items-center justify-between gap-3 text-sm">
		<span>Hold the container's width</span>
		<Switch
			label="Hold the container's width"
			bind:checked={
				() => settings.isContainerOn, (isOn) => set('c', () => (settings.isContainerOn = isOn))
			}
		/>
	</label>
	{#if settings.isContainerOn}
		<Amount
			label="Container width"
			bind:value={() => settings.container, (width) => set('c', () => (settings.container = width))}
			least={CONTAINER_LIMITS.least}
			most={CONTAINER_LIMITS.most}
		/>
	{/if}
{/snippet}

<Component class="theme-heavy relative flex min-h-0 flex-1">
	<div
		class="relative flex min-h-0 min-w-0 flex-1"
		style:padding-bottom="{isWide() ? 0 : dockRest}px"
	>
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
					<div class="theme-base relative min-h-0 min-w-0">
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
						{#if frame.name}
							<!-- Its name lies over the page's foot, so the page keeps the whole room. -->
							<Component
								class="theme-base pointer-events-none absolute bottom-2 left-1/2 max-w-[90%] -translate-x-1/2 truncate rounded-full border border-base-200-800 px-2.5 py-0.5 text-[11px] font-semibold shadow-sm"
							>
								{frame.name}
							</Component>
						{/if}
					</div>
				{/each}
			</div>
		{:else if packed}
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
						{@const place = places[index]}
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
								onmove={isGrouped ? undefined : (dx, dy) => moveScreen(frame.key, dx, dy)}
								onresize={frame.screen === 'custom' ? resizeScreen : undefined}
							/>
						{/if}
					{/each}
				</div>
			</Stage>
		{/if}

		<Float side="right">
			<div class="flex">
				<!-- The quick way between the two views: the page filling the room, or the page on the screens. -->
				<Button
					ghost
					variant="icon"
					icon={isNormal ? 'icon-[mdi--monitor-cellphone]' : 'icon-[mdi--fullscreen]'}
					label={isNormal ? 'Show on the screens' : 'Show the page alone'}
					aria-label={isNormal ? 'Show on the screens' : 'Show the page alone'}
					title={isNormal ? 'Show on the screens' : 'Show the page alone'}
					onclick={() => openOnScreens(isNormal)}
				/>
				{#if !isDockOpen}
					<Button
						ghost
						variant="icon"
						icon="icon-[mdi--tune-variant]"
						label="Controls"
						aria-label="Controls"
						aria-expanded={false}
						onclick={() => (isDockOpen = true)}
					/>
				{/if}
			</div>
		</Float>
	</div>

	<Dock
		bind:isOpen={isDockOpen}
		bind:rest={dockRest}
	>
		<!-- The library's dropdown writes its choices in the theme's second colour, which is rose in the library's
		     own theme. Here they are plain words, so that colour is the theme's ink for everything in the Controls. -->
		<div class={INK}>
			<div class="grid gap-2 px-3 pt-1 pb-3">
				{#if options.length > 1}
					<Select
						sm
						variant="text icon"
						label="Versions"
						multiple
						many="versions"
						isSearchable={false}
						options={viewOptions}
						value={settings.views}
						onpick={(view) => (settings.views = toggle(settings.views, view))}
					/>
				{/if}
				<div class="grid grid-cols-2 gap-2">
					<Choice
						label="Theme"
						options={toOptions(MODES)}
						value={settings.mode}
						onpick={(mode) => set('t', () => (settings.mode = mode as ModeType))}
					/>
					<Choice
						label="Direction"
						options={toOptions(DIRECTIONS)}
						value={settings.direction}
						onpick={(direction) =>
							set('d', () => (settings.direction = direction as DirectionType))}
					/>
					{#if isComponent}
						<Choice
							label="Background"
							options={toOptions(BACKGROUNDS)}
							value={settings.background}
							onpick={(background) =>
								set('b', () => (settings.background = background as BackgroundType))}
						/>
					{/if}
					{#if kind !== 'prototype'}
						<Choice
							label="Colour theme"
							options={toOptions(COLOURS)}
							value={settings.colour}
							onpick={(colour) => set('k', () => (settings.colour = colour as ColourType))}
						/>
					{/if}
				</div>
				<Select
					sm
					variant="text icon"
					label="Screens"
					multiple
					many="screens"
					placeholder="None"
					isSearchable={false}
					options={screenOptions}
					value={settings.screens}
					onpick={(screen) => showScreen(screen as ScreenType)}
				/>
				{#if settings.screens.includes('custom')}
					<div class="grid grid-cols-2 gap-2">
						<Amount
							label="Width"
							bind:value={() => settings.width, (width) => set('w', () => (settings.width = width))}
							least={SIZE_LIMITS.least}
							most={SIZE_LIMITS.most}
						/>
						<Amount
							label="Height"
							bind:value={
								() => settings.height, (height) => set('w', () => (settings.height = height))
							}
							least={SIZE_LIMITS.least}
							most={SIZE_LIMITS.most}
						/>
					</div>
				{/if}
				{#if !isNormal}
					<Button
						lite
						sm
						width="full"
						label="Fit them all"
						icon="icon-[mdi--fit-to-screen-outline]"
						onclick={() => canvas.fit()}
					/>
				{/if}
				<label class="flex items-center justify-between gap-3 px-1 text-sm">
					<span>Open pages on the screens</span>
					<Switch
						label="Open pages on the screens"
						bind:checked={() => !isNormal, (isOn) => openOnScreens(isOn)}
					/>
				</label>
				<label
					class="flex items-center justify-between gap-3 px-1 text-sm"
					title="On, the screens are laid out together. Off, each one is yours to move by the handle beside its name."
				>
					<span>Keep the screens together</span>
					<Switch
						label="Keep the screens together"
						bind:checked={() => isGrouped, (isOn) => (isGrouped = isOn)}
					/>
				</label>
			</div>
			{#if info}
				{@render propsPanels()}
			{/if}
			{@render fold(
				'Container',
				settings.isContainerOn ? `${settings.container} px` : 'Off',
				containerBody
			)}
			<!-- The two links to copy, last: they are not what the Controls are opened for. -->
			<div class="grid gap-2 border-t border-base-200-800 px-3 pt-3 pb-3">
				<div class="grid grid-cols-2 gap-2">
					<Button
						primary
						sm
						width="full"
						icon="icon-[mdi--link-variant]"
						label={copyNote.link || 'Client link'}
						title="Copy the link to send: this page on its own, with no menu and no buttons"
						onclick={() => copy('link')}
					/>
					<Button
						lite
						sm
						width="full"
						icon="icon-[mdi--content-copy]"
						label={copyNote.settings || 'Settings'}
						title="Copy this page in play, with every control as it is now"
						onclick={() => copy('settings')}
					/>
				</div>
				{#if copied}
					<textarea
						readonly
						rows="3"
						aria-label="What was copied, as text"
						class="theme-heavy w-full resize-none rounded-box border-0 p-2 font-mono text-[11px]"
						value={copied}></textarea>
				{/if}
			</div>
		</div>
	</Dock>
</Component>
