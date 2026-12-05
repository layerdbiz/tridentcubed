<!-- A sheet that rises from the bottom of a phone and leaves the page live (#584; Justin, 2026-12-02). It opens a
     little under half the screen tall, with nothing laid over the page above it, so the page can still be used while
     it is open. Its grab bar slides it between three heights (the whole screen, three quarters, and where it opens);
     let go below that and it closes. The UI library's Dialog always covers the page and has one height, and the
     library is frozen, so this is play's own piece, built on the library's base Component with the theme's sheet
     colours. -->
<script lang="ts">
	import { Button, Component } from '@layerd/ui';
	import type { Snippet } from 'svelte';
	import { fly } from 'svelte/transition';
	import { keep, readKept } from '../shell/shell.keep';

	type SheetProps = {
		label: string;
		onclose: () => void;
		/** The room the sheet takes while it rests, in pixels, so the page above can keep clear of it. */
		rest?: number;
		children: Snippet;
	};

	let { label, onclose, rest = $bindable(0), children }: SheetProps = $props();

	const KEEP_KEY = 'play:v4:sheet';
	/** The heights it rests at, as parts of the screen: where it opens, three quarters, and the whole screen. */
	const STOPS = [0.4, 0.75, 1];
	/** Let go lower than this part of the screen and it closes. */
	const SHUT_UNDER = 0.25;
	/** How fast a finger moves, in pixels each millisecond, for a let-go to count as a flick. */
	const FLICK = 0.5;

	let screen = $state(window.innerHeight);
	let stop = $state(readStop());
	/** Its height while a finger holds the grab bar; null while it rests. */
	let held: number | null = $state(null);
	let grip = { y: 0, height: 0, last: 0, time: 0, speed: 0 };

	const height = $derived(held ?? Math.round(stop * screen));

	$effect(() => {
		// The page above keeps clear of the sheet up to three quarters; taller than that, the sheet covers it.
		rest = Math.round(Math.min(stop, 0.75) * screen);
		return () => (rest = 0);
	});

	function readStop(): number {
		const kept = Number(readKept(KEEP_KEY));
		return STOPS.includes(kept) ? kept : STOPS[0];
	}

	function down(event: PointerEvent) {
		if (!event.isPrimary || event.button !== 0) return;
		if ((event.target as Element).closest('button')) return;
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		grip = { y: event.clientY, height, last: event.clientY, time: event.timeStamp, speed: 0 };
		held = height;
	}

	function move(event: PointerEvent) {
		if (held === null) return;
		held = Math.min(screen, Math.max(0, grip.height + grip.y - event.clientY));
		const dt = Math.max(1, event.timeStamp - grip.time);
		grip.speed = (grip.last - event.clientY) / dt;
		grip.last = event.clientY;
		grip.time = event.timeStamp;
	}

	function up() {
		if (held === null) return;
		const part = held / screen;
		held = null;

		// Where it is let go decides: under the lowest stop it closes, or else it rests at the nearest stop.
		const rungs = [0, ...STOPS];
		const from = rungs.indexOf(stop);
		let to =
			part < SHUT_UNDER
				? 0
				: rungs.indexOf(
						STOPS.reduce((near, each) =>
							Math.abs(each - part) < Math.abs(near - part) ? each : near
						)
					);
		// A quick flick that did not travel far enough to leave its stop carries it one stop that way.
		if (to === from && Math.abs(grip.speed) > FLICK)
			to = Math.max(0, Math.min(rungs.length - 1, from + Math.sign(grip.speed)));

		if (to === 0) return onclose();
		stop = rungs[to];
		keep(KEEP_KEY, String(stop));
	}
</script>

<svelte:window bind:innerHeight={screen} />

<div
	class="absolute inset-x-0 bottom-0 z-35"
	transition:fly={{ y: 320, duration: 200 }}
>
	<Component
		tag="aside"
		aria-label={label}
		class="theme-base flex max-h-[calc(100dvh-env(safe-area-inset-top,0px))] flex-col overflow-hidden rounded-t-[1.25rem] border-t border-base-200-800 shadow-sheet {held ===
		null
			? 'transition-[height] duration-200'
			: ''}"
		style="height: {height}px"
	>
		<!-- The grab bar: the whole strip slides the sheet, so a thumb does not have to find the little bar. -->
		<div
			class="flex shrink-0 cursor-grab touch-none items-center gap-2 py-1 ps-4 pe-1 select-none"
			role="presentation"
			onpointerdown={down}
			onpointermove={move}
			onpointerup={up}
			onpointercancel={up}
		>
			<b class="flex-1 text-sm">{label}</b>
			<span class="absolute top-1.5 left-1/2 h-1.5 w-10 -translate-x-1/2 rounded-full bg-grab"
			></span>
			<Button
				ghost
				sm
				variant="icon"
				icon="icon-[mdi--close]"
				label="Close the {label.toLowerCase()}"
				aria-label="Close the {label.toLowerCase()}"
				onclick={onclose}
			/>
		</div>
		<div
			class="min-h-0 flex-1 overflow-y-auto overscroll-contain"
			style:padding-bottom="env(safe-area-inset-bottom, 0px)"
		>
			{@render children()}
		</div>
	</Component>
</div>
