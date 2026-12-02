<script lang="ts">
	// Email Signature (#354; Justin, 2026-11-27: "We do need to use the canvas though, because we're actually
	// creating something that we need to preview"): the signature on the report preview's canvas, one white page
	// that is dragged and zoomed like a report's (report.viewport.svelte.ts), with the same zoom bar. The signature is drawn
	// in a frame of its own, so the app's styles never touch it and what shows is what Outlook gets. The bar's last
	// button is Copy, in Download's place: it copies the signature, styling and all, for Outlook's signature box.
	// Code shows the signature's HTML on the page in its place, and Copy then copies that (a default: Justin is not
	// sure yet what Code is for).
	// The signature's photo and banner are Live pictures (#605): it holds addresses that never change, so the frame
	// draws the picture each shows now (`shown`), which changes the moment a save answers, while Copy and Code keep
	// the live addresses, which is what a pasted signature must hold.
	// While a Campaign's banner covers the signature's own (#608), a note right under the page, where the banner is,
	// says which one and until when (signature-running.svelte). It hangs from the page's bottom edge, in the layer
	// that is dragged and zoomed, so it is under the page wherever the page is and however tall it grows; its words
	// stay their own size, and it is no part of the signature: Copy never takes it. A desktop's page that fills the
	// canvas down to the bar at the bottom is fitted a little higher or smaller, so the note is not behind that bar.
	import { untrack } from 'svelte';
	import { Button } from '@layerd/ui';
	import {
		getLook,
		toCampaignNotePlace,
		toShownHtml,
		Viewport,
		ZOOM_MIN,
		ReportZoom as ZoomBar
	} from '#lib';
	import SignatureRunning from './signature-running.svelte';
	import type { CampaignRunningType } from './signature.types';

	let {
		html,
		shown = {},
		running = undefined,
		left = 0,
		top = 0,
		isLeft = false
	}: {
		// The signature as the library's Email writes it, and as it is copied.
		html: string;
		// Each live address in it, to the picture that address shows now.
		shown?: Record<string, string>;
		// The Campaign whose banner it shows now; none while its own or the company banner shows.
		running?: CampaignRunningType;
		// Room taken over the canvas: the Edit column at the left (desktop), the header on top (phone).
		left?: number;
		top?: number;
		// Beside the Edit column the page starts next to it, as the report's do.
		isLeft?: boolean;
	} = $props();

	const look = getLook();

	// The signature is drawn as wide as a mail app's message, on a page with room round it.
	const WIDTH = 600;
	const PAD = 32;
	const PAGE = WIDTH + PAD * 2;
	// The running campaign's note: the room between it and the page's bottom edge, the room it takes under the page
	// with that gap until it is measured (one line), the least width it is given, and the room a phone's zoom bar
	// takes at the canvas's right edge (12 px in, 48 px wide, and a gap).
	const NOTE_GAP = 10;
	const NOTE_ROOM = 44;
	const NOTE_LEAST = 200;
	const NOTE_BAR = 76;
	const PAGE_LOOK =
		'shadow-[0_1px_3px_rgb(15_23_42/0.08),0_24px_48px_-24px_rgb(15_23_42/0.25)] ring-1 ring-secondary/[0.04]';

	const viewport = new Viewport();
	$effect.pre(() => {
		viewport.left = left;
		viewport.top = top;
		viewport.isLeft = isLeft;
	});

	let frame = $state<HTMLIFrameElement>();
	// How tall the signature is once drawn, and the page round it.
	let drawn = $state(0);
	let height = $state(0);
	// How much room the note takes under the page, its gap included, on the screen.
	let noteRoom = $state(0);
	let isCode = $state(false);
	let isCopied = $state(false);
	let copiedTimer: ReturnType<typeof setTimeout> | undefined;

	// How wide the running campaign's note is on the screen: as wide as the page shows. On a phone the zoom bar
	// stands over the canvas's bottom right corner, so the note stops short of it.
	const noteWidth = $derived.by(() => {
		const across = PAGE * viewport.zoom;
		const free = viewport.width - viewport.x - NOTE_BAR;
		return viewport.isWide ? across : Math.max(NOTE_LEAST, Math.min(across, free));
	});

	// The frame's own page: nothing round the signature, as in a message. It never scrolls: the frame is as tall as
	// the signature (Justin, 2026-11-28: a phone showed "a vertical scrolling bar, and that just doesn't look good").
	// It draws the picture each live address shows now, not the live address, which a browser may keep for an hour.
	const page = $derived(
		`<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;overflow:hidden;background:#fff;font-family:Arial,sans-serif}</style></head><body>${toShownHtml(html, shown)}</body></html>`
	);

	// A frame's page is loaded once its pictures are, so it is measured then, and again whenever it grows or shrinks
	// after (a picture or a font come late on a phone).
	let watcher: ResizeObserver | undefined;
	function measure() {
		const document = frame?.contentDocument;
		const view = frame?.contentWindow as (Window & typeof globalThis) | null | undefined;
		if (!document?.body) return;
		const read = () =>
			(drawn = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight));
		read();
		watcher?.disconnect();
		watcher = view?.ResizeObserver ? new view.ResizeObserver(read) : undefined;
		watcher?.observe(document.body);
	}
	$effect(() => () => watcher?.disconnect());

	// Whether the frame's page has loaded, pictures and all: only then is its height the signature's own.
	let isLoaded = false;
	function load() {
		isLoaded = true;
		measure();
	}

	// A frame hidden under the code is not laid out, so it is measured again as it comes back.
	$effect(() => {
		if (!isCode) untrack(measure);
	});

	// The signature fills the canvas, centred, when it is first shown and whenever it changes size: a banner picked,
	// the window resized. Its code, much longer, runs across the canvas from the top, to be read. Otherwise the page
	// stays where it was put.
	function fit(isAnimated = true) {
		if (isCode) viewport.fitWidth({ x: 0, y: 0, width: PAGE, height }, isAnimated);
		else viewport.fitAll(isAnimated);
		if (running && !isCode && viewport.isWide) clearNote(isAnimated);
	}

	// A desktop's page is fitted down to the bar at the canvas's bottom, which would hide the note under it: the
	// page goes a little higher, or gets a little smaller, so the note shows above that bar.
	function clearNote(isAnimated: boolean) {
		const placed = { x: viewport.x, y: viewport.y, zoom: viewport.zoom };
		const cleared = toCampaignNotePlace(
			placed,
			{ width: PAGE, height },
			viewport.room,
			noteRoom || NOTE_ROOM,
			isLeft
		);
		if (cleared === placed) return;
		viewport.moveTo(cleared.x, cleared.y, Math.max(ZOOM_MIN, cleared.zoom), isAnimated);
	}

	// The page glides to a new fit only once it has been fitted at the signature's own height. Until its pictures
	// are in, the frame is a stand-in height: the page then grows to the signature's own in one go, and gliding to
	// the new fit left it low on the screen, cut off at the bottom, for half a second.
	let shape = '';
	let isPlaced = false;
	$effect(() => {
		viewport.content = { width: PAGE, height: Math.max(1, height) };
		const next = `${viewport.width}x${viewport.height}:${height}:${left}:${top}:${isCode}:${Boolean(running)}`;
		if (!viewport.width || !height) return;
		untrack(() => {
			if (next === shape) return;
			shape = next;
			fit(isPlaced);
			isPlaced = isLoaded;
		});
	});

	// Copies what the page shows: the drawn signature as it looks, which Outlook keeps when it is pasted, or the code
	// as text. The signature goes as HTML with its words as plain text beside it, so it pastes styled where it can
	// and as words anywhere else; none of the app's styles go with it.
	async function copyDrawn() {
		const words = frame?.contentDocument?.body.innerText.trim() ?? '';
		if (typeof ClipboardItem === 'function' && navigator.clipboard?.write) {
			await navigator.clipboard.write([
				new ClipboardItem({
					'text/html': new Blob([html], { type: 'text/html' }),
					'text/plain': new Blob([words], { type: 'text/plain' })
				})
			]);
			return;
		}
		selectAndCopy();
	}

	// Points each picture the frame draws back at its live address, and answers how to draw them again.
	function swapLive(signature: ParentNode) {
		const liveOf = new Map(Object.entries(shown).map(([live, fixed]) => [fixed, live]));
		const swapped: { picture: HTMLImageElement; src: string }[] = [];
		for (const picture of signature.querySelectorAll('img')) {
			const src = picture.getAttribute('src') ?? '';
			const live = liveOf.get(src);
			if (!live) continue;
			swapped.push({ picture, src });
			picture.setAttribute('src', live);
		}
		return () => {
			for (const { picture, src } of swapped) picture.setAttribute('src', src);
		};
	}

	// An older browser copies a selection of the signature's own frame instead: its pictures point at their live
	// addresses while it is copied, then draw what they show again.
	function selectAndCopy() {
		const document = frame?.contentDocument;
		const view = frame?.contentWindow;
		const signature = document?.querySelector('.email-signature') ?? document?.body;
		const selection = view?.getSelection();
		if (!document || !signature || !selection) throw new Error('The signature is not drawn yet.');
		view?.focus();
		const range = document.createRange();
		range.selectNodeContents(signature);
		selection.removeAllRanges();
		selection.addRange(range);
		const drawShown = swapLive(signature);
		let isDone = false;
		try {
			isDone = document.execCommand('copy');
		} finally {
			drawShown();
			selection.removeAllRanges();
		}
		if (!isDone) throw new Error('The browser did not copy.');
	}

	async function copy() {
		try {
			if (isCode) await navigator.clipboard.writeText(html);
			else await copyDrawn();
			look.say(isCode ? 'Code copied' : 'Signature copied: paste it into Outlook');
			isCopied = true;
			clearTimeout(copiedTimer);
			copiedTimer = setTimeout(() => (isCopied = false), 2000);
		} catch {
			look.say('That did not copy. Try again.');
		}
	}

	const action = $derived({
		label: isCopied ? 'Copied' : isCode ? 'Copy the code' : 'Copy the signature',
		icon: isCopied ? 'icon-[mdi--check]' : 'icon-[mdi--content-copy]',
		onclick: copy
	});
</script>

<div class="relative h-full overflow-hidden bg-neutral-200">
	<div
		class="absolute inset-0 touch-none select-none [-webkit-touch-callout:none] {viewport.isMoving
			? 'cursor-grabbing'
			: 'cursor-grab'}"
		bind:clientWidth={viewport.width}
		bind:clientHeight={viewport.height}
		{@attach viewport.gestures}
	>
		<div
			class="absolute top-0 left-0 origin-top-left {viewport.isAnimating
				? 'transition-transform duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
				: ''} {viewport.isLayered ? 'will-change-transform' : ''}"
			style="transform: {viewport.transform}; width: {PAGE}px"
		>
			<article
				class="overflow-hidden {isCode ? 'bg-secondary-600' : 'bg-surface'} {PAGE_LOOK}"
				style="padding: {PAD}px"
				bind:offsetHeight={height}
				aria-label={isCode ? 'The signature’s code' : 'The signature'}
			>
				<!-- Drawn whichever is shown, so Copy always has it; the drags go to the canvas, not into the frame. -->
				<iframe
					bind:this={frame}
					class="pointer-events-none block w-full border-0 bg-surface {isCode ? 'hidden' : ''}"
					style="height: {drawn || 240}px"
					title="Email Signature"
					tabindex="-1"
					scrolling="no"
					srcdoc={page}
					onload={load}
				></iframe>
				{#if isCode}
					<pre
						class="m-0 font-mono text-[11px] leading-relaxed break-all whitespace-pre-wrap text-neutral-200">{html.trim()}</pre>
				{/if}
			</article>
			{#if running && !isCode}
				<!-- Laid out under the page's bottom edge, in the page's own layer, so it is never over the page; scaled
				     back by the zoom, so it is as wide as the page shows and its words stay their own size. -->
				<div
					class="pointer-events-none absolute top-full left-0 origin-top-left {viewport.isAnimating
						? 'transition-[transform,width] duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
						: ''}"
					style="transform: scale({1 /
						viewport.zoom}); width: {noteWidth}px; padding-top: {NOTE_GAP}px"
					bind:offsetHeight={noteRoom}
				>
					<SignatureRunning
						{running}
						class="shadow-sm"
					/>
				</div>
			{/if}
		</div>
	</div>

	<div
		class="absolute right-3 bottom-[calc(env(safe-area-inset-bottom)+76px)] z-10 md:top-1/2 md:right-5 md:bottom-auto md:-translate-y-1/2"
	>
		<ZoomBar
			{viewport}
			onfit={() => fit()}
			{action}
		>
			<Button
				appearance={isCode ? 'heavy' : 'ghost'}
				invert
				sm
				icon="icon-[mdi--code-tags]"
				aria-label={isCode ? 'Show the signature' : 'Show the code'}
				aria-pressed={isCode}
				title={isCode ? 'Show the signature' : 'Show the code'}
				onclick={() => (isCode = !isCode)}
			/>
		</ZoomBar>
	</div>
</div>
