<!-- One page in a frame (#342, #584): a prototype's HTML file, a library component, or one of play's own pages, with
     the theme, colour theme and container the controls set written straight into it (it shares play's address). What
     is done in it is done in the other frames showing with it (sync.ts). On
     the canvas, two fingers or Ctrl+wheel on the page zoom the canvas (#361); filling its room, the page keeps its
     own. On a screen it is measured (`frame.size.ts`, #643): whether it is a page or a component, and the size it is
     drawn at, told again whenever what it draws changes. -->
<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import type { Canvas } from '../screens/screens.canvas.svelte';
	import type { KindType } from '../catalog/catalog';
	import { forwardGestures } from '../screens/screens.pinch';
	import type { ColourType, ThemeType } from '../controls/controls.settings';
	import { joinSync } from './frame.sync';
	import { fixHeights, measureFrame } from './frame.size';
	import { followThrough } from './frame.through';
	import { THROUGH } from '../site/site.through';
	import { setMoved } from '../shell/shell.current.svelte';
	import type { HeightType, PageSizeType, WidthType } from '../screens/screens.size';
	import type { SizeType } from '../screens/screens.viewport';

	type PageProps = {
		url: string;
		/** More for the frame's address, after what `url` holds: a component's props, as the panel sets them. */
		extra?: string;
		title: string;
		kind: KindType;
		theme: ThemeType;
		colour: ColourType;
		/** The width the page's container is held to, for container queries; null leaves it alone. */
		container: number | null;
		canvas: Canvas | null;
		/** On a screen: the device's own page size and the width and height the Controls ask for. */
		sizing?: { device: SizeType; across: WidthType; down: HeightType } | null;
		/** The size the thing is drawn at on the screen; null when it cannot be measured (another site). */
		onsize?: (size: PageSizeType | null) => void;
		/** The frames that move together (sync.ts): every frame on the page unless named, as one Presentation slide's. */
		group?: string;
		/** Handed the page's window once it has loaded, when play may reach into it; what it returns undoes it. */
		onframe?: (win: Window) => () => void;
	};

	let {
		url,
		extra = '',
		title,
		kind,
		theme,
		colour,
		container,
		canvas,
		sizing = null,
		onsize = undefined,
		group = '',
		onframe
	}: PageProps = $props();

	/** How soon after a change in the page it is measured again, at most, in milliseconds. */
	const SETTLE = 120;
	/**
	 * How long after play measures a page its `resize` is taken as the echo of that measuring, in milliseconds. To
	 * measure, play sets the frame to two widths and back, and the page is told its window changed size. A page that
	 * draws itself again on `resize` then changes, which would be measured again, and so on without end: its presses
	 * landed on buttons already drawn over, or were lost (Justin, 2026-12-05).
	 */
	const ECHO = 250;
	/** How near that `resize` a change in the page must come to be its answer, in milliseconds. */
	const ECHO_SPAN = 60;

	/** The set a library icon named by a plain word is drawn from. */
	const ICONS = 'mdi';

	let iframe: HTMLIFrameElement | undefined = $state();
	let stopGestures = () => {};

	let stopGuard = () => {};
	let stopSync = () => {};
	let stopSizing = () => {};
	/** Whether the page's screen heights are written as pixels now (Full). */
	let isFixed = false;
	/** When play last measured the page. */
	let measuredAt = -Infinity;
	/**
	 * Whether play found nothing drawn when it last measured. A page that draws itself after it loads (the docs pages
	 * do) then changes right after play measured it; that is never an echo, or it would keep the device's height
	 * until a refresh (Justin, 2026-12-05: Colors opened from the menu in Full).
	 */
	let wasEmpty = true;
	let stopFrame = () => {};
	let stopThrough = () => {};
	/** Whether this frame shows a site passed through play (#653). */
	const isThrough = $derived(kind === 'address' && url.startsWith(`${THROUGH}/`));
	/** A hand-written prototype file, which brings its own look; a Svelte prototype is drawn with the library (#668). */
	const isFile = $derived(kind === 'prototype' && !url.startsWith('/render'));
	/**
	 * What the frame loads. A site passed through play that has gone to another page by a link already shows the
	 * address the board then hands back, so it is not loaded again.
	 */
	let src = $state(untrack(() => `${url}${extra}`));
	$effect(() => {
		const next = `${url}${extra}`;
		untrack(() => {
			if (next !== src && !(isThrough && toHere() === new URL(next, location.href).href))
				src = next;
		});
	});
	/** The page the frame shows now, or nothing before it is read. */
	function toHere(): string | null {
		const doc = toDocument();
		return doc && doc.URL !== 'about:blank' ? doc.URL : null;
	}

	/** The page last made ready, so a site passed through play is made ready once per page, as soon as it is read. */
	let shown: Document | null = null;

	// A page that shows every component at once draws each in a small frame of its own, which joins through this.
	window.playJoin = joinSync;

	function onload() {
		shown = toDocument();
		dress();
		guard();
		// What is done in this frame is done in the others showing with it (sync.ts).
		stopSync();
		const doc = toDocument();
		stopSync = doc ? joinSync(doc, group) : () => {};
		stopGestures();
		if (iframe && canvas) stopGestures = forwardGestures(iframe, canvas);
		stopFrame();
		const win = doc?.defaultView;
		stopFrame = win && onframe ? onframe(win) : () => {};
		// A site passed through play: its links load the next page through play too, so it is measured again (#653).
		stopThrough();
		stopThrough = doc && isThrough ? followThrough(doc) : () => {};
		isFixed = false;
		watchSize();
	}

	/** Measures the thing and says the size it is drawn at; in Full its screen heights are held to the device's. */
	function resize() {
		if (!iframe || !sizing) return;
		const size = measureFrame(iframe, sizing.device, sizing.across, sizing.down);
		measuredAt = performance.now();
		wasEmpty = size?.found == null;
		const isFull =
			size !== null &&
			!size.isShell &&
			(sizing.down === 'full' || (sizing.down === 'auto' && size.found === 'page'));
		if (isFull || isFixed) fixHeights(iframe, isFull ? sizing.device.height : null);
		isFixed = isFull;
		onsize?.(size && { width: size.width, height: size.height, found: size.found });
	}

	/** Measures again whenever the page changes what it draws or its size: as it loads, opens something, or grows. */
	function watchSize() {
		stopSizing();
		stopSizing = () => {};
		const doc = toDocument();
		const view = doc?.defaultView;
		if (!sizing || !doc?.body || !view) {
			onsize?.(null);
			return;
		}
		let timer: ReturnType<typeof setTimeout> | undefined;
		/** When the page was last told its window changed size by play's measuring, and when it changed since. */
		let echoAt = -Infinity;
		let changedAt: number[] = [];
		const onEcho = () => {
			if (performance.now() - measuredAt < ECHO) echoAt = performance.now();
		};
		view.addEventListener('resize', onEcho, true);
		/** Every change since play last measured came with the page's answer to being measured. */
		const isEcho = () =>
			!wasEmpty &&
			echoAt > measuredAt &&
			changedAt.every((at) => at > measuredAt && Math.abs(at - echoAt) < ECHO_SPAN);
		const later = () => {
			changedAt.push(performance.now());
			timer ??= setTimeout(() => {
				timer = undefined;
				const skip = isEcho();
				changedAt = [];
				if (!skip) resize();
			}, SETTLE);
		};
		// The page's own observers, so they follow its document.
		const sizes = new view.ResizeObserver(later);
		sizes.observe(doc.documentElement);
		sizes.observe(doc.body);
		const changes = new view.MutationObserver(later);
		changes.observe(doc.body, { childList: true, subtree: true, characterData: true });
		// Styles arriving change what is drawn without changing the page's own box: a style written into the head,
		// or a sheet or picture that finishes loading (load does not bubble, so it is caught on its way down).
		// Many frames loading at once (the Canvas view) are each measured before their styles came otherwise.
		if (doc.head)
			changes.observe(doc.head, { childList: true, subtree: true, characterData: true });
		doc.addEventListener('load', later, true);
		void doc.fonts?.ready.then(later);
		stopSizing = () => {
			clearTimeout(timer);
			view.removeEventListener('resize', onEcho, true);
			doc.removeEventListener('load', later, true);
			sizes.disconnect();
			changes.disconnect();
		};
		resize();
	}

	/**
	 * The theme, for both conventions. A prototype is a file of its own and reads `data-theme="light|dark"` (the
	 * starter does). Every other page is drawn with the UI library, which reads the page's colour scheme for light
	 * and dark and `data-theme` for its colour themes. Each is written only when it differs, so the guard below
	 * can call this as often as it likes.
	 */
	function dress() {
		const doc = toDocument();
		if (!doc) return;

		const root = doc.documentElement;
		if (root.style.colorScheme !== theme) root.style.colorScheme = theme;
		if (isFile) {
			if (root.dataset.theme !== theme) root.dataset.theme = theme;
		} else if (kind === 'address') {
			// A page opened by its address is told light or dark both ways and is otherwise left as it is: it may be
			// a prototype's file, which reads `data-theme`, or a page drawn with the library, which reads the scheme.
			const has = root.dataset.theme;
			if ((has === 'light' || has === 'dark') && has !== theme) root.dataset.theme = theme;
		} else {
			const wanted = colour === 'default' ? null : colour;
			if (root.getAttribute('data-theme') !== wanted) {
				if (wanted) root.dataset.theme = wanted;
				else root.removeAttribute('data-theme');
			}
			if (root.classList.contains('dark') || root.classList.contains('light'))
				root.classList.remove('dark', 'light');
			// The library draws an icon named by a plain word ("menu", "close") only once the page says which set of
			// icons it uses, as the apps' own pages do.
			if (!root.hasAttribute('data-icons')) root.setAttribute('data-icons', ICONS);
		}

		const id = 'play-container';
		doc.getElementById(id)?.remove();
		if (container === null) return;

		// A page marks the box its container queries measure with data-container; without one, it is the body.
		const target = doc.querySelector('[data-container]') ? '[data-container]' : 'body';
		const style = doc.createElement('style');
		style.id = id;
		style.textContent = `${target} { container-type: inline-size; width: ${container}px !important; max-width: 100%; margin-inline: auto !important; outline: 1px dashed; outline-offset: -1px; }`;
		doc.head.append(style);
	}

	/**
	 * Some library pieces set the whole page's theme when they are drawn (Metadata does). In a frame the Controls
	 * choose the theme, so a change one of them makes to the page is put back. A prototype is left to itself.
	 */
	function guard() {
		stopGuard();
		stopGuard = () => {};
		const root = toDocument()?.documentElement;
		if (!root || isFile || kind === 'address') return;

		const observer = new MutationObserver(dress);
		observer.observe(root, { attributes: true, attributeFilter: ['style', 'class', 'data-theme'] });
		stopGuard = () => observer.disconnect();
	}

	function toDocument(): Document | null {
		try {
			return iframe?.contentDocument ?? null;
		} catch {
			return null;
		}
	}

	$effect(() => {
		// Dressed again when the container or colour theme changes; a new theme or screen remakes the page.
		void container;
		void colour;
		dress();
	});

	// A site passed through play waits for every picture before it says it has loaded, which can take seconds on a big
	// page. Its page is made ready as soon as it has been read instead, and again when it has loaded (#653).
	// Where it has gone, by a link or by its own script, is told to the board, which writes it into play's address.
	$effect(() => {
		if (!isThrough) return;
		let told = '';
		const timer = setInterval(() => {
			const doc = toDocument();
			if (doc && doc !== shown && doc.readyState !== 'loading' && doc.URL !== 'about:blank')
				untrack(onload);
			const here = doc?.location;
			if (!here || !here.pathname.startsWith(`${THROUGH}/`)) return;
			const at = `${here.pathname}${here.search}${here.hash}`;
			if (at !== told) setMoved((told = at));
		}, 150);
		return () => clearInterval(timer);
	});

	// The Controls ask for another width or height, or the device's size changes: measured again.
	const sizingKey = $derived(
		sizing ? `${sizing.device.width}x${sizing.device.height}:${sizing.across}:${sizing.down}` : ''
	);
	$effect(() => {
		void sizingKey;
		untrack(resize);
	});

	onDestroy(() => {
		stopSizing();
		stopGestures();
		stopGuard();
		stopSync();
		stopFrame();
		stopThrough();
	});
</script>

<iframe
	bind:this={iframe}
	{src}
	{title}
	{onload}
	class="block size-full border-0"
	style:color-scheme={theme}
></iframe>
