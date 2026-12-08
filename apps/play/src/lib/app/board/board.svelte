<!-- One entry in the shell (#342, #584). In the normal view each version, in each theme picked, fills the room the
     page gives it, side by side when there is more than one. With screens picked it is drawn on each device at its
     real size, run the Direction picked (`screens.layout.ts`, `screens.direction.ts`, #644), and every device is the viewer's to drag from there. Where the
     screens lie and the view of them never follow the menu or the Controls opening (Justin, 2026-12-02). The Controls
     are a black bar at the bottom, the same on every page (#654): each icon slides up its choices as icons with their
     names, More holds the rest, and what the viewer sets is kept in this browser for every page. Every control is also written into the address as words
     (`?view=screens&version=a,b&theme=both`, #641), and an address wins over what was kept. `view=standalone` shows
     the first version alone, full screen, with nothing of play around it. On the screens each thing is drawn at the
     Width and Height picked (#643): Auto starts a page on the device's width at its whole height and a component at
     its own size, found by measuring it (`frame/frame.size.ts`). Library pieces only, with the theme's colours. -->
<script lang="ts">
	import { Accordion, Button, Component, Input, Switch } from '@layerd/ui';
	import { page } from '$app/state';
	import { onDestroy, onMount, tick, untrack } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { toGroups, type PropType } from '@layerd/tools/files.component';
	import {
		HELPERS,
		toPropValue,
		toRenderExtra,
		toStartProps,
		type HelperType
	} from '../render/render';
	import { isOutside, toSiteHref } from '../menu/menu.address';
	import { fromThrough, THROUGH } from '../site/site.through';
	import Amount from '../controls/controls-amount.svelte';
	import { Canvas, EDGE } from '../screens/screens.canvas.svelte';
	import type { EntryType } from '../catalog/catalog';
	import Choice from '../controls/controls-choice.svelte';
	import { readMoved, setMoved, setViews } from '../shell/shell.current.svelte';
	import Device from '../screens/screens-device.svelte';
	import { toBody, toBodyAround } from '../screens/screens.devices';
	import { toPageSize, type HeightType, type PageSizeType } from '../screens/screens.size';
	import AppBar, { type AppBarButtonType } from '../../components/organisms/app-bar/app-bar.svelte';
	import AppBarGroup, {
		type AppBarPickType
	} from '../../components/organisms/app-bar/app-bar-group.svelte';
	import { toLetters } from '../present/present.slides';
	import { findComponent } from '../catalog/catalog.entries';
	import { keep, readKept } from '../shell/shell.keep';
	import { toBounds, toLaid, toLaidInRows } from '../screens/screens.layout';
	import { toDrawable, toDrawingFrames } from '../screens/screens.drawings';
	import type { DirectionType } from '../screens/screens.direction';
	import Page from '../frame/frame.svelte';
	import Present from '../present/present.svelte';
	import {
		BACKGROUNDS,
		COLOURS,
		CONTAINER_LIMITS,
		HEIGHTS,
		DIRECTION_NAMES,
		WIDTHS,
		MODES,
		SCREENS,
		SIZE_LIMITS,
		OPENS,
		createSettings,
		fromAddress,
		fromLink,
		joinAddress,
		pickScreen,
		toWords,
		toFrames,
		toKept,
		toView,
		toFlow,
		toGrid,
		toPicked,
		toSettingsText,
		toThemes,
		toggle,
		type BackgroundType,
		type ColourType,
		type FrameType,
		type KeptType,
		type ModeType,
		type ScreenType,
		type ThemeType
	} from '../controls/controls.settings';
	import { isWide, opensScreens, setOpensScreens } from '../menu/menu.side.svelte';
	import Stage from '../screens/screens-stage.svelte';

	type BoardProps = { entry: EntryType };

	let { entry }: BoardProps = $props();

	// The page is remade for each entry ({#key} in its route), so the entry it opened on is the one it keeps.
	const { kind, slug, options } = untrack(() => entry);
	const isComponent = kind === 'component';
	/** An address typed into the menu. A public site is passed through play and measured like play's own pages (#653);
	 * one play cannot pass through (the viewer's own computer) is drawn as that site sends it. */
	const isAddress = kind === 'address';
	const isOut = isAddress && isOutside(options[0]?.url ?? slug);
	/** A library component's props and notes; nothing for the other kinds, or for a page of every component. */
	const info = isComponent ? findComponent(slug) : undefined;
	/** Whether the page draws a component (a library one or a Svelte prototype), so the Canvas view can cut it up. */
	const isDrawable = options.some((option) => toDrawable(option.url) !== null);
	// What the viewer sets is kept for every page, so a choice made on one page is still made on the next.
	const KEY = 'play:v4:controls';
	/** Where the canvas was left, so the next page opens on the same zoom and place. */
	const VIEW_KEY = 'play:v4:view';
	/** How far each screen was moved by hand from where its layout put it. */
	const SPOTS_KEY = 'play:v4:spots';
	/** Whether the Layout control says Free: the screens are the viewer's to place (the start). */
	const FREE_KEY = 'play:v4:free';
	/** Whether each screen's name line shows above it (Justin, 2026-12-03: it gets in the way on a phone). */
	const NAMES_KEY = 'play:v4:names';
	/** The Layout control's own choice for it. */
	const FREE = 'free';
	/** The helpers set for every component, kept from page to page. */
	const HELPERS_KEY = 'play:v4:helpers';
	/**
	 * What the Props panel set, kept per component (Justin, 2026-12-04: every pick in the Controls is kept). Play keeps
	 * it itself until the library's `persist` reaches its Switch and Select; then it moves over to `persist`.
	 */
	const PROPS_KEY = 'play:v4:props';
	/** The strip at the top that the menu's floating button sits over: the devices are fitted under it. */
	const FLOATS = 52;
	/** The strip at the bottom that the Controls' bar sits over (#654): the devices are fitted above it. */
	const BAR = 84;
	/** Where a typed width starts, in pixels. */
	const TYPED = 1024;
	/** The choice a prop's dropdown shows while the component is left to its own. */
	const OWN = '-';
	/** On screen at the fitted zoom: each device's name line, and the space between devices (less on a phone). */
	let isNamed = $state(readKept(NAMES_KEY) !== 'no');
	const gap = $derived(isWide() ? 28 : 20);

	const dark = new MediaQuery('prefers-color-scheme: dark');
	const system: ThemeType = $derived(dark.current ? 'dark' : 'light');

	const kept = readKept(KEY) ?? '';
	/** The controls the viewer has set themselves: only these are kept, so the rest keep each page's own start. */
	const picked = new Set<KeptType>(toPicked(kept));
	/**
	 * The address as it came: its words, and an older link's letters after a `#`. The page that opens an address
	 * typed into the menu keeps its own `u` first, so the words are added after it. Both are read from the router: a
	 * new page is drawn before the browser's own address has moved to it.
	 */
	const opened = untrack(() => `${page.url.search}&${page.url.hash.slice(1)}`);
	/**
	 * Where a site passed through play is now: a link pressed inside it moves every frame there, and play's address
	 * says the new page (#653; Justin, 2026-12-05). Nothing has moved when the board opens.
	 */
	setMoved('');
	const opening = isAddress ? (options[0]?.url ?? '') : '';
	let here = $state(opening);
	$effect(() => {
		const to = readMoved();
		if (isAddress && to && opening.startsWith(`${THROUGH}/`)) untrack(() => (here = to));
	});
	const own = $derived.by(() => {
		if (!isAddress) return untrack(() => page.url.pathname);
		const site = here === opening ? null : fromThrough(here);
		return site ? toSiteHref(site.href) : untrack(() => entry.href);
	});
	/** The versions as the frames load them: a site passed through play, at the page it has gone to. */
	const shownOptions = $derived(
		here === opening ? options : options.map((option) => ({ ...option, url: here }))
	);
	/** The Standalone view: the first version alone, full screen, nothing of play around it. */
	const isAlone = $derived(toView(page.url.search) === 'standalone');
	// What was kept, then whatever the address names on top: a link with version=b changes the version and nothing
	// else, and one that names no version shows them all (spec #640).
	let settings = $state(toStart());

	function toStart() {
		const start = fromLink(
			opened,
			fromAddress(kept, createSettings(options, kind), options),
			options
		);
		// A page opened with no view in its address (typed, or a link from outside) follows the Controls' Opens in, as
		// the menu's own links do.
		if (toView(opened) === null && opensScreens()) start.screens = [...start.devices];
		return start;
	}
	/** How far each screen was moved from where the layout put it, by its frame's key, in the canvas's pixels. */
	let spots: Record<string, { x: number; y: number }> = $state(readSpots());
	/** What the Props panel has set on a library component. */
	let given: Record<string, unknown> = $state(readGiven());
	/** The helpers every library component is built with, set here for every drawing on the page. */
	let helped: Record<string, unknown> = $state(readHelped());
	/** How many times the component has told each of its events, since the page opened. */
	let told: Record<string, number> = $state({});
	/** The control whose choices are up in the bar's second bar; null while it rests (#654). */
	let openControl: string | null = $state(null);
	let copyNote = $state({ link: '', settings: '' });
	let copied = $state('');
	let copyTimer: ReturnType<typeof setTimeout> | undefined;

	const canvas = new Canvas();
	canvas.top = FLOATS;
	canvas.bottom = BAR;
	/**
	 * The Canvas view (Justin, 2026-12-08): every value of the component, each straight on the canvas in a bare frame
	 * of its own size, a row for each prop (`screens/screens.drawings.ts`).
	 */
	const isCanvas = $derived(settings.isCanvas && isDrawable);
	const frames: (FrameType & { row?: string })[] = $derived(
		isCanvas
			? toDrawingFrames(settings, shownOptions, findComponent, system, own)
			: toFrames(settings, shownOptions, system, own)
	);
	/** What Standalone shows: the first version, in the viewer's own theme unless one was picked. */
	const aloneFrame = $derived(
		isAlone
			? toFrames(
					{
						...settings,
						views: settings.views.slice(0, 1),
						mode: settings.mode === 'both' ? 'system' : settings.mode,
						screens: []
					},
					shownOptions,
					system
				)[0]
			: undefined
	);
	const themes = $derived(toThemes(settings.mode, system));
	/**
	 * The line above each screen for its name, in screen pixels; none while the names are hidden. A drawing on the
	 * Canvas always has its value's name.
	 */
	const label = $derived(isNamed || isCanvas ? (isWide() ? 30 : 22) : 0);
	const isNormal = $derived(settings.screens.length === 0 && !isCanvas);
	/**
	 * Presentation (#642): on the page view, a page with more than one version shows them one at a time, the first one
	 * picked filling the room, and a swipe, an arrow key or a drag turns to the next.
	 */
	const isPresenting = $derived(isNormal && settings.isPresenting && options.length > 1);
	/** Each version's pages as a slide: the version alone, in each theme picked. */
	const slideFrames = $derived(
		isPresenting
			? Object.fromEntries(
					options.map((option) => [
						option.slug,
						toFrames({ ...settings, views: [option.slug], screens: [] }, options, system, own)
					])
				)
			: {}
	);
	/** Whether the window is wider than it is tall: the page view's Auto runs Horizontal when it is, Vertical when not. */
	const landscape = new MediaQuery('min-aspect-ratio: 1/1');
	const grid = $derived(
		toGrid(settings.views.length, themes.length, toFlow(settings.layout, landscape.current))
	);
	/** A slide's one version, in each theme picked. */
	const slideGrid = $derived(toGrid(1, themes.length, toFlow(settings.layout, landscape.current)));
	const address = isAddress ? untrack(() => entry.label) : `${location.host}${location.pathname}`;
	const container = $derived(settings.isContainerOn ? settings.container : null);
	/** A component's frame is told its props and background in its address, so a change needs no reload. */
	const extra = $derived(isComponent ? toRenderExtra(given, settings.background, helped) : '');
	const helpedCount = $derived(Object.keys(helped).length);
	const groups = info ? toGroups(info.props) : [];

	/**
	 * What each frame on a screen is told: the device's own page size, and the width and height the Controls ask for.
	 * The frame measures the thing in it and says the size it is drawn at (`measured`).
	 */
	const sizings = $derived(
		frames.map((frame) => {
			if (!frame.kind || !frame.width || !frame.height) return null;
			const page = toBody(frame.kind, frame.width, frame.height).page;
			// A drawing on the Canvas is always its own size.
			return {
				device: { width: page.width, height: page.height },
				across: isCanvas ? ('fit' as const) : settings.across,
				down: isCanvas ? ('fit' as const) : settings.down
			};
		})
	);
	/** The size each frame said its thing is drawn at, by the frame's key. */
	let measured: Record<string, PageSizeType> = $state({});
	/** What the things shown were found to be: a page or a component (the first that has been measured). */
	const found = $derived(
		frames.map((frame) => measured[frame.key]?.found).find((each) => each) ?? null
	);
	/** Each device, grown round its page at the size it is drawn at; the device's own size until it is measured. */
	const bodies = $derived(
		frames.map((frame, index) => {
			const sizing = sizings[index];
			if (!frame.kind || !sizing) return null;
			const size =
				measured[frame.key] ?? toPageSize(sizing.device, sizing.across, sizing.down, null);
			return toBodyAround(frame.kind, size);
		})
	);
	/**
	 * The room the screens were last laid out for. It is read when they are laid out and not again when a side panel
	 * opens or shuts (Justin, 2026-12-02: the panels "should be independent from the view of these device screens"),
	 * so where the screens lie never depends on the menu or the Controls. Null until the canvas has been measured.
	 */
	let room: { width: number; height: number } | null = $state(null);
	const packed = $derived.by(() => {
		if (isNormal || !room) return null;
		if (isCanvas)
			return toLaidInRows(
				frames.map((frame, index) => ({
					width: bodies[index]?.width ?? 0,
					height: bodies[index]?.height ?? 0,
					group: frame.row ?? frame.key
				})),
				room,
				gap,
				label
			);
		return toLaid(
			frames.map((frame, index) => ({
				width: bodies[index]?.width ?? 0,
				height: bodies[index]?.height ?? 0,
				// One version in one theme on every device belongs together.
				group: `${frame.view}:${frame.theme}`
			})),
			room,
			settings.layout,
			gap,
			label,
			settings.isStacked
		);
	});

	/** Where each device lies: where the layout put it, moved by however far the viewer dragged it. */
	const places = $derived(
		(packed?.places ?? []).map((place, index) => {
			const spot = spots[frames[index]?.key ?? ''];
			return spot ? { ...place, x: place.x + spot.x, y: place.y + spot.y } : place;
		})
	);
	const hasMoved = $derived(frames.some((frame) => spots[frame.key]));
	/**
	 * Free is where the Direction control starts (Justin, 2026-12-02: "there should always be a free mode where you can
	 * default to"): the screens start in the last direction picked and are the viewer's to drag, in any direction. The
	 * control says Free until a direction is picked, and again as soon as a screen is dragged.
	 */
	let isFree = $state(readKept(FREE_KEY) !== 'no');
	/**
	 * Which screen lies over which: always the smaller over the larger, so a phone dragged onto a monitor, or a
	 * monitor dragged onto a phone, leaves the phone in front (Justin, 2026-12-02).
	 */
	const depths = $derived.by(() => {
		const order = bodies
			.map((body, index) => ({ index, area: (body?.width ?? 0) * (body?.height ?? 0) }))
			.toSorted((a, b) => b.area - a.area);
		const found: number[] = [];
		for (const [at, each] of order.entries()) found[each.index] = at + 1;
		return found;
	});
	/** What the screens show, whatever page they show it for: the same on the next page keeps the same view. */
	const shape = $derived(
		`${settings.layout}|${frames.map((frame) => `${frame.theme}:${frame.screen}`).join()}`
	);

	/** Auto says what it found: Device or Fit across, Full, Fit or Device down. */
	const widthOptions = $derived(
		toOptions(WIDTHS).map((option) =>
			option.value === 'auto' && found
				? { ...option, label: `Auto · ${found === 'component' ? 'Fit' : 'Device'}` }
				: option
		)
	);
	const heightOptions = $derived(
		toOptions(HEIGHTS).map((option) =>
			option.value === 'auto' && found
				? { ...option, label: `Auto · ${found === 'component' ? 'Fit' : 'Full'}` }
				: option
		)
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
		set('devices', () => {
			settings.screens = pickScreen(settings.screens, screen);
			if (settings.screens.length) settings.devices = [...settings.screens];
		});
	}

	/** Presentation on or off; on, the first version picked is the one shown. */
	function setPresenting(isOn: boolean) {
		set('present', () => {
			settings.isPresenting = isOn;
			if (isOn) settings.views = settings.views.slice(0, 1);
		});
	}

	/** A version picked in the Controls: beside the others, or while presenting the one shown. */
	function pickView(view: string) {
		settings.views = isPresenting ? [view] : toggle(settings.views, view);
	}

	/** The quick way between the Page and Screens views, for this page; the Controls' Opens in stays as it is. */
	function openOnScreens(isOn: boolean) {
		settings.isCanvas = false;
		settings.screens = isOn ? [...settings.devices] : [];
	}

	/** The Canvas view: every value of the component laid on the canvas, with no devices and no presenting. */
	function openOnCanvas() {
		if (!isDrawable) return;
		settings.screens = [];
		if (settings.isPresenting) setPresenting(false);
		settings.isCanvas = true;
	}

	/** Every component's kept props, by its place in the library. */
	function readAllGiven(): Record<string, Record<string, unknown>> {
		try {
			const kept: unknown = JSON.parse(readKept(PROPS_KEY) ?? '{}');
			return kept && typeof kept === 'object'
				? (kept as Record<string, Record<string, unknown>>)
				: {};
		} catch {
			return {};
		}
	}

	/** The props a link names (a Client link carries them), else the ones this component was left with, or its start. */
	function readGiven(): Record<string, unknown> {
		if (!info) return {};
		try {
			const sent: unknown = JSON.parse(new URLSearchParams(opened).get('props') ?? 'null');
			if (sent && typeof sent === 'object' && !Array.isArray(sent))
				return { ...(sent as Record<string, unknown>) };
		} catch {
			// A link cut short: the props kept here are used instead.
		}
		const kept = readAllGiven()[slug];
		return kept && typeof kept === 'object' ? { ...kept } : toStartProps(info);
	}

	/** Keeps the props as they are now; Reset takes this component off the list, so it starts afresh next time. */
	function keepGiven(isReset = false) {
		if (!info) return;
		const all = readAllGiven();
		if (isReset) delete all[slug];
		else all[slug] = $state.snapshot(given);
		keep(PROPS_KEY, JSON.stringify(all));
	}

	function resetGiven() {
		given = info ? toStartProps(info) : {};
		keepGiven(true);
	}

	function readHelped(): Record<string, unknown> {
		try {
			const kept: unknown = JSON.parse(readKept(HELPERS_KEY) ?? '{}');
			return kept && typeof kept === 'object' ? (kept as Record<string, unknown>) : {};
		} catch {
			return {};
		}
	}

	function setHelper(helper: HelperType, value: unknown) {
		if (value === undefined || value === '' || value === false) delete helped[helper.name];
		else helped[helper.name] = value;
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

	function readRoom() {
		return {
			width: Math.max(1, canvas.room.width - 2 * EDGE),
			height: Math.max(1, canvas.room.height - 2 * EDGE)
		};
	}

	/** Lays the screens out for the room there is now; nothing changes when it is the room they were laid out for. */
	function setRoom() {
		const now = readRoom();
		if (room?.width !== now.width || room?.height !== now.height) room = now;
	}

	/**
	 * A direction is picked: every screen goes to where that direction puts it, in the room there is now. Free changes
	 * nothing: the screens stay where they are, the viewer's to drag.
	 */
	function setLayout(layout: string) {
		isFree = layout === FREE;
		if (isFree) return;
		set('layout', () => (settings.layout = layout as DirectionType));
		putBack();
	}

	/** The screens moved by hand go back to their layout, laid out again for the room there is now, and are fitted. */
	async function putBack() {
		spots = {};
		if (isNormal) return;
		setRoom();
		await tick();
		canvas.fit();
	}

	/** Fits every screen in view. Screens nobody moved are laid out again first, for the room there is now. */
	async function fitAll() {
		if (!hasMoved) setRoom();
		await tick();
		canvas.fit();
	}

	/** A screen is dragged; when stacked, its whole pile goes with it (Justin, 2026-12-02). */
	function moveScreen(key: string, dx: number, dy: number) {
		isFree = true;
		const moved = frames.find((frame) => frame.key === key);
		const keys =
			settings.isStacked && moved
				? frames
						.filter((frame) => frame.view === moved.view && frame.theme === moved.theme)
						.map((frame) => frame.key)
				: [key];
		for (const each of keys) {
			const spot = spots[each] ?? { x: 0, y: 0 };
			spots[each] = { x: spot.x + dx, y: spot.y + dy };
		}
	}

	/** Stacked turned on or off: the screens are piled, or unpiled, in the layout there is, and fitted. */
	function setStacked(isOn: boolean) {
		set('stacked', () => (settings.isStacked = isOn));
		putBack();
	}

	/**
	 * The Custom screen pulled to a new size, on every device that shows it. A side pulled is held where it was let
	 * go: a typed width is typed again, and a width or height the thing chose for itself (Fit, Full) becomes the
	 * screen's own.
	 */
	function resizeScreen(size: { width?: number; height?: number }) {
		const hold = (value: number) =>
			Math.round(Math.min(SIZE_LIMITS.most, Math.max(SIZE_LIMITS.least, value)));
		set('size', () => {
			if (size.width !== undefined) {
				settings.width = hold(size.width);
				if (typeof settings.across === 'number')
					set('width', () => (settings.across = settings.width));
				else if (settings.across === 'fit' || (settings.across === 'auto' && found === 'component'))
					set('width', () => (settings.across = 'device'));
			}
			if (size.height !== undefined) {
				settings.height = hold(size.height);
				if (settings.down !== 'device') set('height', () => (settings.down = 'device'));
			}
		});
	}

	/** The Width control: a typed number starts where the last one was, or at `TYPED`. */
	function setWidth(value: string) {
		set('width', () => {
			if (value !== 'number') settings.across = value as 'auto' | 'device' | 'fit';
			else if (typeof settings.across !== 'number') settings.across = TYPED;
		});
	}

	/** A frame says the size its thing is drawn at; the same size again changes nothing. */
	function setMeasured(key: string, size: PageSizeType | null) {
		const was = measured[key];
		if (!size) {
			if (was) delete measured[key];
			return;
		}
		if (was?.width === size.width && was.height === size.height && was.found === size.found) return;
		measured[key] = size;
	}

	function setProp(prop: PropType, value: unknown) {
		const next = toPropValue(prop, value);
		if (next === undefined) delete given[prop.name];
		else given[prop.name] = next;
		keepGiven();
	}

	$effect(() => {
		const address = joinAddress(own, toWords(settings, isAlone ? 'standalone' : undefined));
		keep(KEY, toKept(settings, picked));
		// Straight to the browser and in order, keeping SvelteKit's own history state: only the words change.
		history.replaceState(history.state, '', address);
		setViews(settings.views);
	});

	// The canvas is measured, or its size changes. The first time, the screens are laid out for the room. After that
	// only the window itself changing size counts: a side panel that opens or shuts changes nothing here, neither
	// where the screens lie nor the view (Justin, 2026-12-02). A window that changes size lays out again screens
	// nobody has moved or zoomed, and fits again a view that was fitted.
	let lastWindow = '';
	$effect(() => {
		const stage = canvas.stage;
		if (isNormal || stage.width <= 1) return;
		untrack(() => {
			const size = `${innerWidth}x${innerHeight}`;
			const isResized = lastWindow !== '' && size !== lastWindow;
			lastWindow = size;
			if (!room) room = readRoom();
			else if (isResized && canvas.isFitted && !canvas.isHeld) {
				if (hasMoved) canvas.fit();
				else setRoom();
			}
		});
	});

	// Other screens are picked: they are laid out for the room there is now, not the one the last ones were laid out
	// for.
	const shownKey = $derived(frames.map((frame) => frame.key).join());
	$effect(() => {
		void shownKey;
		untrack(() => {
			if (room && !isNormal && canvas.stage.width > 1) setRoom();
		});
	});

	// The box that holds every screen, wherever each was put: what Fit fits.
	$effect(() => {
		if (packed) canvas.content = toBounds(places);
	});

	// The screens are laid out: fit them. A page opened on the same screens as the one before opens on the view that
	// one was left on, so nothing jumps from page to page, and a view the viewer zoomed or moved is left where it is
	// when the same screens are only laid out again.
	let laidOut = '';
	$effect(() => {
		if (!packed) return;
		const key = `${settings.layout}|${settings.isStacked}|${isNamed}|${frames.map((frame) => frame.key).join()}`;
		const isFirst = laidOut === '';
		const isNew = key !== laidOut;
		laidOut = key;
		untrack(() => {
			canvas.content = toBounds(places);
			// An address opened from the menu always starts fitted, every screen in view (Justin, 2026-12-02).
			const left = isFirst && !isAddress ? readView() : null;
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

	$effect(() => keep(SPOTS_KEY, JSON.stringify(spots)));
	$effect(() => keep(HELPERS_KEY, JSON.stringify(helped)));
	$effect(() => keep(FREE_KEY, isFree ? 'yes' : 'no'));
	$effect(() => keep(NAMES_KEY, isNamed ? 'yes' : 'no'));

	// A link in the menu to another file of this entry, or to its screens, changes only the address's words: they are
	// read over what is showing. The board writes its own words straight to the browser, so this follows links only;
	// the address it opened on was read already, with an older link's `#` (`toStart`).
	const openedUrl = untrack(() => page.url);
	$effect(() => {
		const url = page.url;
		if (url === openedUrl) return;
		untrack(() => {
			settings = fromLink(url.search, settings, options);
		});
	});

	onMount(() => {
		// A component's frame says when one of its events is told (lib/render, the render page).
		const onMessage = (event: MessageEvent) => {
			if (event.origin !== location.origin || event.data?.play !== 'event') return;
			const name = String(event.data.name);
			told[name] = (told[name] ?? 0) + 1;
		};
		window.addEventListener('message', onMessage);
		return () => {
			window.removeEventListener('message', onMessage);
		};
	});

	/**
	 * The link to send a client: the first version shown, Standalone, with every control as it is now and a
	 * component's props. A page on another site is sent as its own address.
	 */
	function toClientLink(): string {
		if (isAddress && isOutside(slug)) return slug;
		const words = toWords({ ...settings, views: settings.views.slice(0, 1) }, 'standalone');
		const props =
			isComponent && Object.keys(given).length
				? `&props=${encodeURIComponent(JSON.stringify(given))}`
				: '';
		return joinAddress(`${location.origin}${own}`, `${words}${props}`);
	}

	async function copy(what: 'link' | 'settings') {
		const text =
			what === 'link'
				? toClientLink()
				: toSettingsText(settings, options, `${location.origin}${own}`);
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

	// ===== The bar at the bottom (#654) =====
	/** Each version's letter, as Presentation's strip says it. */
	const LETTERS = toLetters(options.map((option) => option.label));
	const MODE_ICONS: Record<ModeType, string> = {
		system: 'icon-[mdi--brightness-auto]',
		light: 'icon-[mdi--white-balance-sunny]',
		dark: 'icon-[mdi--weather-night]',
		both: 'icon-[mdi--theme-light-dark]'
	};
	const SCREEN_ICONS: Record<ScreenType, string> = {
		desktop: 'icon-[mdi--monitor]',
		laptop: 'icon-[mdi--laptop]',
		tablet: 'icon-[mdi--tablet]',
		phone: 'icon-[mdi--cellphone]',
		paper: 'icon-[mdi--file-outline]',
		custom: 'icon-[mdi--crop-free]'
	};
	const SCREEN_NAMES = Object.fromEntries(
		(Object.keys(SCREENS) as ScreenType[]).map((screen) => [screen, SCREENS[screen].label])
	) as Record<ScreenType, string>;
	const DIRECTION_ICONS: Record<DirectionType | typeof FREE, string> = {
		free: 'icon-[mdi--cursor-move]',
		horizontal: 'icon-[mdi--view-column-outline]',
		vertical: 'icon-[mdi--view-agenda-outline]',
		auto: 'icon-[mdi--view-dashboard-outline]'
	};
	const BACKGROUND_ICONS: Record<BackgroundType, string> = {
		none: 'icon-[mdi--checkbox-blank-off-outline]',
		grid: 'icon-[mdi--grid]',
		checker: 'icon-[mdi--checkerboard]'
	};
	/** The Direction control as it stands: Free on the screens until a direction is picked, and once one is dragged. */
	const direction = $derived(!isNormal && (isFree || hasMoved) ? FREE : settings.layout);

	/** What a page of its own brings itself, so the Colour theme leaves it be. */
	const ownColours = $derived(
		kind === 'prototype' && !entry.options[0]?.url.startsWith('/render')
			? 'A prototype'
			: isAddress
				? 'A site'
				: ''
	);

	/**
	 * The bar's icons, each showing what is picked now. They are the same on every page (Justin, 2026-12-05): a control
	 * that does nothing here shows dim and says why in its choices.
	 */
	const barButtons: AppBarButtonType[] = $derived([
		{
			id: 'view',
			label: `View: ${isPresenting ? 'Present' : isCanvas ? 'Canvas' : isNormal ? 'Page' : 'Screens'}`,
			icon: isPresenting
				? 'icon-[mdi--presentation-play]'
				: isCanvas
					? 'icon-[mdi--view-grid-plus-outline]'
					: isNormal
						? 'icon-[mdi--file-document-outline]'
						: 'icon-[mdi--monitor-cellphone]'
		},
		{
			id: 'versions',
			label: 'Versions',
			letters: toPickedLetters(settings.views),
			isOff: options.length < 2,
			note: 'This page has only one version.'
		},
		{ id: 'theme', label: `Theme: ${MODES[settings.mode]}`, icon: MODE_ICONS[settings.mode] },
		{
			id: 'colour',
			label: `Colour theme: ${COLOURS[settings.colour]}`,
			icon: 'icon-[mdi--palette-outline]',
			isOff: Boolean(ownColours),
			note: `${ownColours} brings its own colours.`
		},
		{
			id: 'background',
			label: `Background: ${BACKGROUNDS[settings.background]}`,
			icon: BACKGROUND_ICONS[settings.background],
			isOff: !isComponent,
			note: 'Only a component gets a background. A page brings its own.'
		},
		{
			id: 'devices',
			label: 'Devices',
			icon:
				settings.screens.length === 1 ? SCREEN_ICONS[settings.screens[0]] : 'icon-[mdi--devices]'
		},
		{
			id: 'direction',
			label: `Direction: ${direction === FREE ? 'Free' : DIRECTION_NAMES[direction as DirectionType]}`,
			icon: DIRECTION_ICONS[direction as DirectionType]
		},
		{ id: 'more', label: 'More: props, helpers, size and links', icon: 'icon-[mdi--tune-variant]' }
	]);

	/**
	 * The View control's choices, the same three everywhere (Justin, 2026-12-05: choices that came and went with the
	 * view confused him). Present needs more than one version, and says so when there is only one.
	 */
	const viewPicks: AppBarPickType[] = $derived([
		{
			value: 'page',
			label: 'Page',
			icon: 'icon-[mdi--file-document-outline]',
			isOn: isNormal && !isPresenting
		},
		{
			value: 'screens',
			label: 'Screens',
			icon: 'icon-[mdi--monitor-cellphone]',
			isOn: !isNormal && !isCanvas
		},
		{
			value: 'canvas',
			label: 'Canvas',
			icon: 'icon-[mdi--view-grid-plus-outline]',
			isOn: isCanvas,
			isOff: !isDrawable,
			title: isDrawable
				? 'Every value of the component, each on the canvas at its own size'
				: 'Canvas lays out a component; this page is not one'
		},
		{
			value: 'present',
			label: 'Present',
			icon: 'icon-[mdi--presentation-play]',
			isOn: isPresenting,
			isOff: options.length < 2,
			title:
				options.length < 2
					? 'This page has only one version to present'
					: 'The versions one at a time, like slides'
		}
	]);

	/** Names on the slides and over the screens, one switch for both (More's Show card). */
	const hasNames = $derived(isNormal ? settings.hasSlideNames : isNamed);

	function setNames(isOn: boolean) {
		isNamed = isOn;
		set('names', () => (settings.hasSlideNames = isOn));
	}

	/** The letters of the versions picked, as the bar's icon says them. */
	function toPickedLetters(views: string[]): string {
		const said = options
			.map((option, index) => (views.includes(option.slug) ? LETTERS[index] : ''))
			.filter(Boolean);
		return said.length > 3 ? `${said.slice(0, 2).join('')}+` : said.join('');
	}

	/** A control's choices as icons with their names, the picked ones lit. */
	function toPicks<T extends string>(
		names: Record<T, string>,
		icons: Record<T, string>,
		isOn: (value: T) => boolean
	): AppBarPickType[] {
		return (Object.keys(names) as T[]).map((value) => ({
			value,
			label: names[value],
			icon: icons[value],
			isOn: isOn(value)
		}));
	}

	function pickInView(value: string) {
		if (value === 'canvas') return openOnCanvas();
		if (value === 'screens') return openOnScreens(true);
		if (value === 'present' && options.length < 2) return;
		openOnScreens(false);
		if (settings.isPresenting !== (value === 'present')) setPresenting(value === 'present');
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

<!-- A component's props, each kind in a panel of its own that folds away (Justin, 2026-12-02). -->
{#snippet propsPanels()}
	<div class="flex items-center justify-between gap-2 border-t border-base-200-800 py-1 ps-3 pe-2">
		<b class="text-[11px] tracking-[0.08em] text-base-500-400 uppercase">Props</b>
		<Button
			ghost
			xs
			label="Reset"
			icon="icon-[mdi--restore]"
			onclick={resetGiven}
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

<!-- The helpers built into every library component (Justin, 2026-12-02), apart from a component's own props: set
     here, every drawing on the page wears them, on this page and the next. -->
{#snippet helpersBody()}
	<div class="grid gap-2">
		{#each HELPERS as helper (helper.name)}
			{#if helper.control === 'switch'}
				<label
					class="flex items-center justify-between gap-3 text-sm"
					title={helper.hint}
				>
					<span>{helper.name}</span>
					<Switch
						label={helper.name}
						bind:checked={() => helped[helper.name] === true, (isOn) => setHelper(helper, isOn)}
					/>
				</label>
			{:else if helper.control === 'choice'}
				<div title={helper.hint}>
					<Choice
						label={helper.name}
						options={[
							{ value: OWN, label: 'Off' },
							...(helper.options ?? []).map((value) => ({ value, label: value }))
						]}
						value={typeof helped[helper.name] === 'string' ? (helped[helper.name] as string) : OWN}
						onpick={(value) => setHelper(helper, value === OWN ? undefined : value)}
					/>
				</div>
			{:else}
				<div title={helper.hint}>
					<Input
						sm
						label={helper.name}
						bind:value={
							() => (helped[helper.name] === undefined ? '' : String(helped[helper.name])),
							(value) => setHelper(helper, value)
						}
					/>
				</div>
			{/if}
		{/each}
		<Button
			ghost
			xs
			label="Turn them all off"
			icon="icon-[mdi--restore]"
			onclick={() => (helped = {})}
		/>
	</div>
{/snippet}

<!-- Pages filling the room, side by side: the page view's, or one Presentation slide's. Frames of one `group` move
     together. -->
{#snippet pages(
	list: FrameType[],
	layout: { columns: number; rows: number; flow: 'row' | 'column' },
	group: string,
	follow: ((win: Window) => () => void) | undefined
)}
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
		{#each list as frame (frame.key)}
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
					{group}
					onframe={follow}
				/>
				{#if frame.name && !follow}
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
{/snippet}

<!-- One control's choices in the bar's second bar, or More's tall sheet (#654). -->
{#snippet trayOf(id: string)}
	{#if id === 'view'}
		<AppBarGroup
			name="View"
			picks={viewPicks}
			onpick={pickInView}
		/>
	{:else if id === 'versions'}
		<AppBarGroup
			name={isPresenting ? 'Version shown' : 'Versions'}
			picks={options.map((option, index) => ({
				value: option.slug,
				label: option.label,
				letters: LETTERS[index],
				isOn: settings.views.includes(option.slug)
			}))}
			onpick={pickView}
		/>
	{:else if id === 'theme'}
		<AppBarGroup
			name="Theme"
			picks={toPicks(MODES, MODE_ICONS, (mode) => settings.mode === mode)}
			onpick={(mode) => set('theme', () => (settings.mode = mode as ModeType))}
		/>
	{:else if id === 'devices'}
		<AppBarGroup
			name={isNormal ? 'Show on a device' : 'Devices'}
			picks={toPicks(SCREEN_NAMES, SCREEN_ICONS, (screen) => settings.screens.includes(screen))}
			onpick={(screen) => showScreen(screen as ScreenType)}
		/>
	{:else if id === 'direction'}
		<AppBarGroup
			name="Direction"
			picks={[
				...(isNormal
					? []
					: [{ value: FREE, label: 'Free', icon: DIRECTION_ICONS.free, isOn: direction === FREE }]),
				...toPicks(DIRECTION_NAMES, DIRECTION_ICONS, (each) => direction === each)
			]}
			onpick={setLayout}
		/>
	{:else if id === 'background'}
		<AppBarGroup
			name="Background"
			picks={toPicks(BACKGROUNDS, BACKGROUND_ICONS, (each) => settings.background === each)}
			onpick={(background) =>
				set('background', () => (settings.background = background as BackgroundType))}
		/>
	{:else if id === 'colour'}
		<AppBarGroup
			name="Colour theme"
			picks={(Object.keys(COLOURS) as ColourType[]).map((colour) => ({
				value: colour,
				label: COLOURS[colour],
				colour: colour === 'default' ? '' : colour,
				isOn: settings.colour === colour
			}))}
			onpick={(colour) => set('colour', () => (settings.colour = colour as ColourType))}
		/>
	{:else}
		{@render moreSheet()}
	{/if}
{/snippet}

<!-- More: what is not a quick pick, one card each, the way the app's edit panels group their fields (#654). -->
{#snippet moreSheet()}
	<div class="grid gap-2.5">
		<section class="grid gap-2 rounded-xl bg-base-50-900 p-3">
			<b class="text-sm">This page</b>
			<!-- Where every page opens from the menu, or from a link that names no view (Justin, 2026-12-05). -->
			<Choice
				label="Opens in"
				options={toOptions(OPENS)}
				value={opensScreens() ? 'screens' : 'page'}
				onpick={(view) => setOpensScreens(view === 'screens')}
			/>
			{#if isOut}
				<p class="m-0 text-xs text-base-500-400">
					This page is on your own computer, so it keeps its own light or dark and its frames do not
					move together.
				</p>
			{/if}
		</section>
		<!-- What shows with the things shown (Justin, 2026-12-05, prototype D): moved here from View, where they came
		     and went with the view. -->
		<section class="grid gap-2 rounded-xl bg-base-50-900 p-3">
			<b class="text-sm">Show</b>
			<label
				class="flex items-center justify-between gap-3 text-sm"
				title="The names over the screens, and beside the letters while presenting"
			>
				<span>Names over the screens and slides</span>
				<Switch
					label="Names"
					bind:checked={() => hasNames, setNames}
				/>
			</label>
			<label
				class="flex items-center justify-between gap-3 text-sm"
				title="On the Canvas, each appearance in every colour, a row for each appearance"
			>
				<span>Every combination on the Canvas</span>
				<Switch
					label="Every combination"
					bind:checked={
						() => settings.isCombined, (isOn) => set('combine', () => (settings.isCombined = isOn))
					}
				/>
			</label>
			<label
				class="flex items-center justify-between gap-3 text-sm"
				title="Each version in each theme piled on each other, on the screens"
			>
				<span>Stacked screens</span>
				<Switch
					label="Stacked"
					bind:checked={() => settings.isStacked, setStacked}
				/>
			</label>
		</section>
		{#if !isNormal}
			<!-- How wide and tall the thing is drawn on every screen (#643); Auto says what it found. -->
			<section class="grid gap-2 rounded-xl bg-base-50-900 p-3">
				<b class="text-sm">Size on the screens</b>
				<div class="grid grid-cols-2 gap-2">
					<Choice
						label="Width"
						options={widthOptions}
						value={typeof settings.across === 'number' ? 'number' : settings.across}
						onpick={setWidth}
					/>
					<Choice
						label="Height"
						options={heightOptions}
						value={settings.down}
						onpick={(down) => set('height', () => (settings.down = down as HeightType))}
					/>
				</div>
				{#if typeof settings.across === 'number'}
					<Amount
						label="Width in pixels"
						bind:value={
							() => (typeof settings.across === 'number' ? settings.across : TYPED),
							(width) => set('width', () => (settings.across = width))
						}
						least={SIZE_LIMITS.least}
						most={SIZE_LIMITS.most}
					/>
				{/if}
				{#if settings.screens.includes('custom')}
					<div class="grid grid-cols-2 gap-2">
						<Amount
							label="Custom width"
							bind:value={
								() => settings.width, (width) => set('size', () => (settings.width = width))
							}
							least={SIZE_LIMITS.least}
							most={SIZE_LIMITS.most}
						/>
						<Amount
							label="Custom height"
							bind:value={
								() => settings.height, (height) => set('size', () => (settings.height = height))
							}
							least={SIZE_LIMITS.least}
							most={SIZE_LIMITS.most}
						/>
					</div>
				{/if}
			</section>
		{/if}
		{#if info}
			<section class="overflow-hidden rounded-xl bg-base-50-900 pb-1">
				{@render propsPanels()}
			</section>
		{/if}
		{#if isComponent}
			<section class="grid gap-2 rounded-xl bg-base-50-900 p-3">
				<b class="text-sm"
					>Helpers <span class="font-normal text-base-500-400"
						>{helpedCount ? `${helpedCount} on` : 'Off'}</span
					></b
				>
				{@render helpersBody()}
			</section>
		{/if}
		<section class="grid gap-2 rounded-xl bg-base-50-900 p-3">
			<b class="text-sm">Container</b>
			{@render containerBody()}
		</section>
		<!-- The two links to copy, last: they are not what the Controls are opened for. -->
		<section class="grid gap-2 rounded-xl bg-base-50-900 p-3">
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
		</section>
	</div>
{/snippet}

{#snippet containerBody()}
	<label class="flex items-center justify-between gap-3 text-sm">
		<span>Hold the container's width</span>
		<Switch
			label="Hold the container's width"
			bind:checked={
				() => settings.isContainerOn,
				(isOn) => set('container', () => (settings.isContainerOn = isOn))
			}
		/>
	</label>
	{#if settings.isContainerOn}
		<Amount
			label="Container width"
			bind:value={
				() => settings.container, (width) => set('container', () => (settings.container = width))
			}
			least={CONTAINER_LIMITS.least}
			most={CONTAINER_LIMITS.most}
		/>
	{/if}
{/snippet}

{#if isAlone && aloneFrame}
	<!-- Standalone (#641): the first version alone, full screen, over the shell, which hides its menu too. -->
	<Component class="theme-base fixed inset-0 z-50 flex">
		<div class="relative flex min-h-0 min-w-0 flex-1">
			<Page
				url={aloneFrame.url}
				{extra}
				title={entry.label}
				{kind}
				theme={aloneFrame.theme}
				colour={settings.colour}
				{container}
				canvas={null}
			/>
		</div>
	</Component>
{:else}
	<Component class="theme-heavy relative flex min-h-0 flex-1">
		<div class="relative flex min-h-0 min-w-0 flex-1">
			{#if isPresenting}
				<Present
					slides={options}
					at={settings.views[0] ?? ''}
					hasNames={settings.hasSlideNames}
					onpick={(view) => (settings.views = [view])}
				>
					{#snippet slide(slug, follow)}
						<!-- Each version's frames move together, never with another version's. -->
						{@render pages(slideFrames[slug] ?? [], slideGrid, `slide:${slug}`, follow)}
					{/snippet}
				</Present>
			{:else if isNormal}
				{@render pages(frames, grid, '', undefined)}
			{:else}
				<!-- The canvas is there before the screens are, so it can be measured and they can be laid out for it. -->
				<Stage {canvas}>
					{#if packed}
						<div class="relative">
							{#each frames as frame, index (frame.key)}
								{@const body = bodies[index]}
								{@const place = places[index]}
								{#if body && place}
									<Device
										{frame}
										{body}
										{place}
										label={isCanvas ? label : label / packed.scale}
										fit={packed.scale}
										{address}
										{kind}
										colour={settings.colour}
										{extra}
										{container}
										{canvas}
										depth={depths[index] ?? 1}
										onfocus={() => canvas.show(place)}
										onmove={(dx, dy) => moveScreen(frame.key, dx, dy)}
										sizing={sizings[index] ?? { device: body.page, across: 'auto', down: 'auto' }}
										onsize={(size) => setMeasured(frame.key, size)}
										onresize={frame.screen === 'custom' ? resizeScreen : undefined}
									/>
								{/if}
							{/each}
						</div>
					{/if}
				</Stage>
			{/if}
		</div>

		<!-- The Controls: a black bar at the bottom like the app's own, each icon sliding up its choices (#654; Justin,
		     2026-12-05, prototype A of #650). -->
		<AppBar
			buttons={barButtons}
			bind:open={openControl}
			tray={trayOf}
			fit={{
				isOff: isNormal,
				label: isNormal ? 'Fit works on the Screens view' : 'Fit every screen in view',
				onfit: fitAll
			}}
		/>
	</Component>
{/if}
