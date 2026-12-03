<!-- One page in a frame (#342, #584): a prototype's HTML file, a library component, or one of play's own pages, with
     the theme, colour theme and container the controls set written straight into it (it shares play's address). On
     the canvas, two fingers or Ctrl+wheel on the page zoom the canvas (#361); filling its room, the page keeps its
     own. -->
<script lang="ts">
	import { onDestroy } from 'svelte';
	import type { Canvas } from './canvas.svelte';
	import type { KindType } from './catalog';
	import { forwardGestures } from './pinch';
	import type { ColourType, ThemeType } from './settings';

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
	};

	let { url, extra = '', title, kind, theme, colour, container, canvas }: PageProps = $props();

	let iframe: HTMLIFrameElement | undefined = $state();
	let stopGestures = () => {};

	let stopGuard = () => {};

	function onload() {
		dress();
		guard();
		stopGestures();
		if (iframe && canvas) stopGestures = forwardGestures(iframe, canvas);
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
		if (kind === 'prototype') {
			if (root.dataset.theme !== theme) root.dataset.theme = theme;
		} else {
			const wanted = colour === 'default' ? null : colour;
			if (root.getAttribute('data-theme') !== wanted) {
				if (wanted) root.dataset.theme = wanted;
				else root.removeAttribute('data-theme');
			}
			if (root.classList.contains('dark') || root.classList.contains('light'))
				root.classList.remove('dark', 'light');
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
		if (!root || kind === 'prototype') return;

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

	onDestroy(() => {
		stopGestures();
		stopGuard();
	});
</script>

<iframe
	bind:this={iframe}
	src="{url}{extra}"
	{title}
	{onload}
	class="block size-full border-0"
	style:color-scheme={theme}
></iframe>
