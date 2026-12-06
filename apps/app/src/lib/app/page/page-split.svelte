<script lang="ts">
	// PROTOTYPE (#161) run 13: the dashboard's split, shared by the dashboard and every Page view (Justin, 2026-11-07:
	// a Page "uses that same pop-up panel from the bottom"). A top part, and under it a white sheet with round top
	// corners and a deep shadow that falls under the top part's cards. Drag the sheet's top (its handle, or anything
	// marked data-sheet-grip) and the top part follows; it rests at three heights, and a flick moves one rest. The
	// optional backdrop (a map, a photo) fills the whole width from the very top of the screen down behind the sheet's
	// round corners, and grows with the top part. The top part lets taps through to the backdrop: whatever in `head`
	// takes taps says so with pointer-events-auto. The sheet clips what it holds to its corners.
	// 2026-11-16 (Justin), a desktop: the picture is left as it is, with no fade to white, and runs down to a grey
	// line along the top of the lower part (`isLined`). The line is the handle: it turns blue under the pointer,
	// and dragging it up or down makes the lower part bigger or smaller, staying where it is let go.
	// 2026-11-17 (Justin): the line never rises over what the top part holds. `least` is the lowest height the top
	// part can take, and `at` tells whoever binds it how tall the top part is now, so it can put away what no
	// longer fits (the dashboard's cards). Before, the cards came to lie over the line and it could not be grabbed.
	// 2026-11-30 (#554, Justin): from its middle rest down to its lowest, what the sheet holds fades out behind a soft
	// edge that rises from the bottom up ("the very next drag ... would begin the mask gradient"; "I see the white
	// start at the top instead of the bottom. So that gradient should flip"), and comes back the same way as it is
	// pulled up; the handle stays, and once it has faded the whole strip is a handle. A phone's lowest rest stands as
	// far over the bar as the bar stands over the bottom of the screen ("make those the same space").
	import type { Snippet } from 'svelte';
	import type { Attachment } from 'svelte/attachments';

	let {
		head,
		backdrop,
		children,
		isWide,
		first = 0.35,
		sheetClass = '',
		isTight = false,
		isFlat = false,
		isLined = false,
		rest = $bindable(0),
		least = 160,
		room = 0,
		at = $bindable(0),
		onsettle
	}: {
		head: Snippet;
		backdrop?: Snippet;
		children: Snippet;
		isWide: boolean;
		// The first rest, as a share of the screen's height.
		first?: number;
		sheetClass?: string;
		// Tight: a shorter grip, so the sheet's heading sits higher. Flat: a plain white lower half with no rounding
		// or shadow (a desktop). Lined: a flat lower half is sized by dragging the grey line along its top.
		isTight?: boolean;
		isFlat?: boolean;
		isLined?: boolean;
		// Which of its three rests the sheet is at: 0 the highest, 2 the lowest. Whoever binds it can follow the sheet.
		rest?: number;
		// Lined: the least height the top part is dragged to, the height it wants before it is dragged, and how tall
		// it is now.
		least?: number;
		room?: number;
		at?: number;
		// Each time the sheet is let go, wherever it comes to rest.
		onsettle?: () => void;
	} = $props();

	// How far the backdrop runs on under the sheet, past its round corners.
	const UNDER = 56;
	// The phone's bar (lib/app/shell/shell-bar.svelte): 56 px tall, 14 px over the bottom of the screen and the phone's own
	// bottom edge (an iPhone's home bar), which `inset` measures.
	const BAR = 56;
	const BAR_GAP = 14;
	// The least way the fade takes, how soft its edge is, and how much of the way its edge takes to rise from under
	// the bottom of the screen to over a phone's bar, where what the sheet holds is first seen.
	const FADE = 120;
	const EDGE = 48;
	const RISE = 0.2;

	let innerHeight = $state(0);
	let inset = $state(0);
	let sheetTop = $state<number>();
	let from = { y: 0, t: 0, top: 0 };
	const rests = $derived.by(() => {
		const low = Math.max(
			innerHeight * first,
			isWide ? 368 : 256,
			Math.min(room, innerHeight - 160)
		);
		const high = Math.max(
			low,
			isWide ? innerHeight - 116 : innerHeight - BAR - 2 * (BAR_GAP + inset)
		);
		return [low, (low + high) / 2, high];
	});
	// Where a desktop's line was let go; it stays there, with no rests to settle at.
	let held = $state<number>();
	// The line stays between what the top part needs and a strip of the lower part, also when the window changes.
	const span = $derived([least, Math.max(least, innerHeight - 160)] as const);
	const top = $derived(
		sheetTop ?? (isLined && held !== undefined ? clamp(held, ...span) : undefined) ?? rests[rest]
	);
	$effect(() => {
		at = top;
	});
	// How far it has faded: 0 at its middle rest and over it, 1 at its lowest. A desktop's line fades from halfway
	// between its first height and the lowest it goes.
	const lowest = $derived(isLined ? span[1] : rests[2]);
	const fadeTop = $derived(Math.min(rests[1], lowest - FADE));
	const faded = $derived(clamp((top - fadeTop) / Math.max(1, lowest - fadeTop), 0, 1));
	const isFaded = $derived(faded === 1);
	// Where the fade's edge is, down from the top of what the sheet holds: over it shows, under it is clear. It starts
	// under the bottom of the screen, rises over a phone's bar, then on through what shows of the sheet, and reaches
	// its top as the sheet reaches its lowest.
	const handle = $derived(isLined || isFlat ? 0 : isTight ? 16 : 24);
	const floor = $derived(
		isLined ? innerHeight : innerHeight - (innerHeight - rests[2]) * Math.min(1, faded / RISE)
	);
	const edge = $derived((1 - faded) * (floor - top - handle + EDGE));

	function clamp(value: number, min: number, max: number) {
		return Math.min(max, Math.max(min, value));
	}

	function down(event: PointerEvent) {
		const target = event.target as HTMLElement;
		if (isFlat && !isLined) return;
		if (!isFaded && !target.closest('[data-sheet-handle], [data-sheet-grip]')) return;
		if (!isFaded && target.closest('button, a, input, select, textarea, [role="listbox"]')) return;
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		from = { y: event.clientY, t: event.timeStamp, top };
		sheetTop = top;
	}

	function move(event: PointerEvent) {
		if (sheetTop === undefined) return;
		const [low, high] = isLined ? span : [rests[0], rests[2]];
		sheetTop = clamp(from.top + event.clientY - from.y, low, high);
	}

	function up(event: PointerEvent) {
		if (sheetTop === undefined) return;
		if (isLined) {
			held = sheetTop;
			sheetTop = undefined;
			onsettle?.();
			return;
		}
		const at = sheetTop;
		const speed = (event.clientY - from.y) / Math.max(1, event.timeStamp - from.t);
		const nearest = rests.reduce(
			(best, value, index) => (Math.abs(value - at) < Math.abs(rests[best] - at) ? index : best),
			0
		);
		rest =
			speed > 0.5
				? Math.max(
						nearest,
						rests.findIndex((value) => value > at + 1)
					)
				: speed < -0.5
					? Math.min(
							nearest,
							rests.findLastIndex((value) => value < at - 1)
						)
					: nearest;
		if (rest < 0) rest = nearest;
		sheetTop = undefined;
		onsettle?.();
	}

	const drag: Attachment<HTMLElement> = (node) => {
		node.addEventListener('pointerdown', down);
		node.addEventListener('pointermove', move);
		node.addEventListener('pointerup', up);
		node.addEventListener('pointercancel', up);
		return () => {
			node.removeEventListener('pointerdown', down);
			node.removeEventListener('pointermove', move);
			node.removeEventListener('pointerup', up);
			node.removeEventListener('pointercancel', up);
		};
	};

	const motion = $derived(sheetTop === undefined ? 'duration-300 ease-out' : 'duration-0');
</script>

<svelte:window bind:innerHeight />
<span
	class="pointer-events-none invisible fixed bottom-0 left-0 h-[env(safe-area-inset-bottom)] w-px"
	bind:clientHeight={inset}
	aria-hidden="true"
></span>

<div class="relative flex h-full min-h-0 flex-col">
	{#if backdrop}
		<div
			class="absolute inset-x-0 top-0 overflow-hidden transition-[height] {motion}"
			style="height: {top + UNDER}px"
		>
			{@render backdrop()}
		</div>
	{/if}
	<section
		class="pointer-events-none relative z-10 flex shrink-0 flex-col transition-[height] {motion}"
		style="height: {top}px"
	>
		{@render head()}
	</section>
	<section
		class="relative isolate flex min-h-0 flex-1 flex-col overflow-hidden bg-surface shadow-[0_-24px_70px_-8px_rgb(15_23_42/0.28)] {isFlat
			? ''
			: 'rounded-t-[40px]'} {isFaded ? 'touch-none' : ''} {sheetClass}"
		{@attach drag}
	>
		{#if isLined}
			<!-- A desktop's handle: a grey line that turns blue under the pointer and drags up and down. -->
			<div
				class="group/line absolute inset-x-0 top-0 z-20 flex h-2 cursor-row-resize touch-none items-start"
				data-sheet-handle
				title="Drag to resize"
				aria-hidden="true"
			>
				<span
					class="w-full transition-[height,background-color] group-hover/line:h-0.5 group-hover/line:bg-primary {sheetTop ===
					undefined
						? 'h-px bg-neutral-300'
						: 'h-0.5 bg-primary'}"
				></span>
			</div>
		{:else if !isFlat}
			<div
				class="flex {isTight
					? 'h-4'
					: 'h-6'} shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
				data-sheet-handle
				aria-hidden="true"
			>
				<span class="h-1.5 w-10 rounded-full bg-neutral-500"></span>
			</div>
		{/if}
		<!-- What it holds, faded from the bottom up below its middle rest; faded out, it takes no taps, and the strip
		     drags. -->
		<div
			class="flex min-h-0 flex-1 flex-col transition-[--sheet-edge] {motion}"
			style:--sheet-edge="{edge}px"
			style:mask-image="linear-gradient(to bottom, black calc(var(--sheet-edge) - {EDGE}px),
			transparent var(--sheet-edge))"
			inert={isFaded}
			data-sheet-content
		>
			{@render children()}
		</div>
	</section>
</div>

<style>
	/* The fade's edge eases with the sheet as it slides to a rest by itself. */
	@property --sheet-edge {
		syntax: '<length>';
		inherits: false;
		initial-value: 10000px;
	}
</style>
