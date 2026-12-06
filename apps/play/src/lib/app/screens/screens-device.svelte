<!-- One page on one device (#342, #584), drawn at the device's real size: a phone, a tablet, a laptop, a monitor, a
     sheet of paper, or the bare frame (Custom) with nothing drawn round it. The body grows round the page when the
     page is drawn wider, at its whole height or at its own size (#643): the frame measures it and says so. The body is drawn round the screen, the screen holds the bar the device keeps
     for itself (status bar, notch and browser bar), and the page under it is live, given the screen's true width and
     height. Its plain name and size sit above it, the same size on screen at the fitted zoom; a press on the name
     zooms to this device. Every colour is the UI library's theme: a page in light wears a dark body and a page in dark
     a white one (Justin, 2026-12-02), so the device stands out from what it shows. Its name line has a handle that
     moves it, in any layout, and the Custom screen has an edge and a corner to pull on every side. A smaller screen
     always lies over a larger one (`depth`). -->
<script lang="ts">
	import { Button, Icon } from '@layerd/ui';
	import type { Canvas } from './screens.canvas.svelte';
	import type { KindType } from '../catalog/catalog';
	import {
		toLaptopBase,
		toLid,
		toPanel,
		toStand,
		type BodyType,
		type BoxType
	} from './screens.devices';
	import Page from '../frame/frame.svelte';
	import type { ColourType, FrameType } from '../controls/controls.settings';
	import type { HeightType, PageSizeType, WidthType } from './screens.size';
	import type { SizeType } from './screens.viewport';

	type DeviceProps = {
		frame: FrameType;
		body: BodyType;
		/** Where it lies on the canvas, its name's line included. */
		place: BoxType;
		/** The name line's height on the canvas, and the scale the devices were fitted at. */
		label: number;
		fit: number;
		/** The address the browser bar shows. */
		address: string;
		/** What the page is, its colour theme, and anything more for its frame's address. */
		kind: KindType;
		colour: ColourType;
		extra?: string;
		container: number | null;
		canvas: Canvas;
		/** How near the front it lies: a smaller screen is always over a larger one. */
		depth?: number;
		onfocus: () => void;
		/** Moves the device by this much, in the canvas's own pixels. */
		onmove?: (dx: number, dy: number) => void;
		/** The device's own page size and the width and height the Controls ask for. */
		sizing: { device: SizeType; across: WidthType; down: HeightType };
		/** The size the page turned out to be drawn at. */
		onsize: (size: PageSizeType | null) => void;
		/** Given for the Custom screen: its new size across, down or both, as an edge or a corner is pulled. */
		onresize?: (size: { width?: number; height?: number }) => void;
	};

	let {
		frame,
		body,
		place,
		label,
		fit,
		address,
		kind,
		colour,
		extra = '',
		container,
		canvas,
		depth = 1,
		onfocus,
		onmove = undefined,
		sizing,
		onsize,
		onresize = undefined
	}: DeviceProps = $props();

	/** The eight places a Custom screen is pulled from: which way each grows it, across and down. */
	const GRIPS = [
		{ across: 1, down: 0 },
		{ across: -1, down: 0 },
		{ across: 0, down: 1 },
		{ across: 0, down: -1 },
		{ across: 1, down: 1 },
		{ across: -1, down: 1 },
		{ across: 1, down: -1 },
		{ across: -1, down: -1 }
	];

	let shell: HTMLDivElement | undefined = $state();
	/** How thick a grip is on the canvas, so it is the same on screen at any zoom. */
	const grip = $derived(14 / canvas.scale);

	/** Follows one pointer from a press until it lifts, wherever it goes, and keeps the canvas from moving with it. */
	function follow(
		event: PointerEvent,
		move: (now: PointerEvent, last: PointerEvent) => void,
		isRefitted = false
	) {
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		event.preventDefault();
		event.stopPropagation();
		const handle = event.currentTarget as HTMLElement;
		handle.setPointerCapture(event.pointerId);
		canvas.stopGlide();
		canvas.isHeld = true;
		let last = event;
		const onMove = (now: PointerEvent) => {
			if (now.pointerId !== event.pointerId) return;
			move(now, last);
			last = now;
		};
		const onEnd = (now: PointerEvent) => {
			if (now.pointerId !== event.pointerId) return;
			handle.removeEventListener('pointermove', onMove);
			handle.removeEventListener('pointerup', onEnd);
			handle.removeEventListener('pointercancel', onEnd);
			canvas.isHeld = false;
			// A screen pulled to a new size is fitted again; one only moved leaves the view as it is.
			if (isRefitted && canvas.isFitted) canvas.fit();
		};
		handle.addEventListener('pointermove', onMove);
		handle.addEventListener('pointerup', onEnd);
		handle.addEventListener('pointercancel', onEnd);
	}

	function drag(event: PointerEvent) {
		follow(event, (now, last) =>
			onmove?.(
				(now.clientX - last.clientX) / canvas.scale,
				(now.clientY - last.clientY) / canvas.scale
			)
		);
	}

	/** The pulled edge goes to the pointer: the screen grows by how far the pointer is past it, measured each time. */
	function pull(event: PointerEvent, across: number, down: number) {
		follow(
			event,
			(now) => {
				if (!shell) return;
				const box = shell.getBoundingClientRect();
				const scale = box.width / Math.max(1, body.width);
				const wider =
					across > 0 ? now.clientX - box.right : across < 0 ? box.left - now.clientX : 0;
				const taller = down > 0 ? now.clientY - box.bottom : down < 0 ? box.top - now.clientY : 0;
				onresize?.({
					width: across ? body.screen.width + wider / scale : undefined,
					height: down ? body.screen.height + taller / scale : undefined
				});
			},
			true
		);
	}

	function toGripStyle(across: number, down: number): string {
		const left = across > 0 ? '100%' : across < 0 ? `${-grip}px` : '0';
		const top = down > 0 ? '100%' : down < 0 ? `${-grip}px` : '0';
		const width = across ? `${grip}px` : '100%';
		const height = down ? `${grip}px` : '100%';
		const cursor = across && down ? (across * down > 0 ? 'nwse' : 'nesw') : across ? 'ew' : 'ns';
		return `left:${left};top:${top};width:${width};height:${height};cursor:${cursor}-resize`;
	}

	// The name keeps its size on screen as the canvas zooms in, inside the line kept for it at the fitted zoom.
	const fontSize = $derived((label * 0.44 * fit) / Math.max(fit, canvas.scale));

	const isDark = $derived(frame.theme === 'dark');
	const size = $derived(`${Math.round(body.screen.width)} × ${Math.round(body.screen.height)}`);
	const pageSize = $derived(`${body.page.width} × ${body.page.height}`);
	/** The device's own bars, in the prototype's theme as a real device draws them. */
	const barLook = $derived(isDark ? 'bg-base-950 text-base-50' : 'bg-base-50 text-base-950');
	const browserLook = $derived(isDark ? 'bg-base-800 text-base-200' : 'bg-base-100 text-base-700');
	const pillLook = $derived(isDark ? 'bg-base-900 text-base-300' : 'bg-base-50 text-base-600');
	const homeLook = $derived(isDark ? 'bg-base-50' : 'bg-base-950');
	/** The body: dark round a light page, white round a dark one. Its edge, its face round the screen, its keys. */
	const look = $derived(
		isDark
			? {
					edge: 'bg-base-300',
					face: 'bg-base-50',
					key: 'bg-base-300',
					dot: 'bg-base-300 ring-base-200',
					deck: 'border-base-300 from-base-50 to-base-200',
					neck: 'from-base-200 to-base-300',
					foot: 'from-base-300 to-base-200'
				}
			: {
					edge: 'bg-base-700',
					face: 'bg-base-950',
					key: 'bg-base-700',
					dot: 'bg-base-800 ring-base-900',
					deck: 'border-base-700 from-base-800 to-base-950',
					neck: 'from-base-800 to-base-900',
					foot: 'from-base-900 to-base-800'
				}
	);

	const lid = $derived(toLid(body.screen.width, body.screen.height));
	const laptopBase = $derived(toLaptopBase(lid.width));
	const panel = $derived(toPanel(body.screen.width, body.screen.height));
	const stand = $derived(toStand(panel));
	const left = $derived((place.width - body.width) / 2);
</script>

{#snippet status()}
	<div
		class="absolute inset-x-0 top-0 flex items-center justify-between px-[30px] text-[17px] font-semibold {barLook}"
		style:height="{body.bar.height}px"
	>
		<span class="w-[92px] text-center tracking-tight">9:41</span>
		<span class="flex w-[92px] items-center justify-center gap-[6px]">
			{@render signal()}
			<Icon
				icon="icon-[mdi--wifi]"
				class="size-[18px]"
			/>
			{@render battery()}
		</span>
	</div>
	<div
		class="absolute top-[11px] left-1/2 h-[37px] w-[125px] -translate-x-1/2 rounded-full bg-base-950"
	></div>
{/snippet}

{#snippet tablet()}
	<div
		class="absolute inset-x-0 top-0 flex items-center justify-between px-[22px] text-[13px] font-semibold {barLook}"
		style:height="{body.bar.height}px"
	>
		<span>9:41 <span class="ms-[6px]">Thu 26 Nov</span></span>
		<span class="flex items-center gap-[6px]">
			<Icon
				icon="icon-[mdi--wifi]"
				class="size-[15px]"
			/>
			<span>100%</span>
			{@render battery()}
		</span>
	</div>
{/snippet}

{#snippet signal()}
	<span class="flex h-[11px] items-end gap-[1.5px]">
		{#each [4, 6, 8.5, 11] as height (height)}
			<span
				class="w-[3px] rounded-[1px] bg-current"
				style:height="{height}px"
			></span>
		{/each}
	</span>
{/snippet}

{#snippet battery()}
	<span class="flex items-center gap-[1px]">
		<span class="flex h-[12px] w-[25px] rounded-[4px] border border-current/40 p-[1.5px]">
			<span class="h-full w-full rounded-[2px] bg-current"></span>
		</span>
		<span class="h-[4px] w-[1.5px] rounded-r-full bg-current/40"></span>
	</span>
{/snippet}

{#snippet browser(top: number)}
	<div
		class="absolute inset-x-0 flex items-center gap-[14px] px-[14px] text-[13px] {browserLook}"
		style:top="{top}px"
		style:height="{body.bar.height - top}px"
	>
		<span class="flex gap-[8px]">
			<span class="size-[12px] rounded-full bg-danger"></span>
			<span class="size-[12px] rounded-full bg-warning"></span>
			<span class="size-[12px] rounded-full bg-success"></span>
		</span>
		<span class="flex gap-[6px] opacity-60">
			<Icon
				icon="icon-[mdi--chevron-left]"
				class="size-[20px]"
			/>
			<Icon
				icon="icon-[mdi--chevron-right]"
				class="size-[20px]"
			/>
		</span>
		<span
			class="mx-auto flex h-[28px] w-full max-w-[560px] min-w-0 items-center justify-center gap-[6px] rounded-full px-[14px] {pillLook}"
		>
			<Icon
				icon="icon-[mdi--lock]"
				class="size-[13px] shrink-0 opacity-70"
			/>
			<span class="truncate">{address}</span>
		</span>
		<span class="w-[86px]"></span>
	</div>
{/snippet}

{#snippet notch()}
	<div
		class="absolute inset-x-0 top-0 flex items-center justify-between px-[16px] text-[13px] font-medium {barLook}"
		style:height="37px"
	>
		<span class="flex gap-[18px] opacity-80">
			<b>Browser</b><span>File</span><span>Edit</span><span>View</span><span>Window</span><span
				>Help</span
			>
		</span>
		<span class="flex items-center gap-[12px] opacity-80">
			<Icon
				icon="icon-[mdi--wifi]"
				class="size-[16px]"
			/>
			{@render battery()}
			<span>Thu 26 Nov 9:41</span>
		</span>
	</div>
	<div
		class="absolute top-0 left-1/2 flex h-[32px] w-[190px] -translate-x-1/2 items-center justify-center rounded-b-[10px] bg-base-950"
	>
		<span class="size-[7px] rounded-full bg-base-800 ring-2 ring-base-900"></span>
	</div>
	{@render browser(37)}
{/snippet}

<figure
	class="device absolute m-0"
	style:left="{place.x}px"
	style:top="{place.y}px"
	style:width="{place.width}px"
	style:height="{place.height}px"
	style:z-index={depth}
>
	{#if label > 0}
		<figcaption
			class="flex items-end gap-[0.5em] overflow-hidden pb-[0.3em] whitespace-nowrap text-base-600-300"
			style:height="{label}px"
			style:font-size="{fontSize}px"
		>
			{#if onmove}
				<!-- A plain button: the handle needs the press itself, as it starts, which the library's Button keeps. -->
				<button
					type="button"
					class="grid shrink-0 cursor-grab touch-none place-items-center rounded-md border-0 bg-transparent p-[0.25em] text-current hover:bg-base-500/15 active:cursor-grabbing"
					aria-label="Move this {frame.label.toLowerCase()}"
					title="Drag to move this {frame.label.toLowerCase()}"
					onpointerdown={drag}
				>
					<Icon
						icon="icon-[mdi--drag]"
						class="size-[1.2em]"
					/>
				</button>
			{/if}
			<Button
				ghost
				label={frame.label}
				title="Zoom to this {frame.label.toLowerCase()}"
				class="shrink-0 px-[0.4em]! py-[0.25em]! font-semibold text-base-950-50"
				onclick={onfocus}
			/>
			{#if frame.name}<span class="name min-w-0 truncate pb-[0.25em] font-semibold"
					>{frame.name}</span
				>{/if}
			<span
				class="size shrink-0 pb-[0.25em] tabular-nums"
				title="The page gets {pageSize}">{size}</span
			>
			<Button
				ghost
				href={frame.alone}
				external
				variant="icon"
				icon="icon-[mdi--open-in-new]"
				label="Open standalone"
				aria-label="Open {frame.name || 'this page'} standalone"
				title="Open standalone"
				class="ms-auto shrink-0 p-[0.25em]!"
			/>
		</figcaption>
	{/if}

	<div
		class="body relative"
		bind:this={shell}
		style:left="{left}px"
		style:width="{body.width}px"
		style:height="{body.height}px"
	>
		{#if body.kind === 'phone'}
			<!-- The action button and volume on the left, the side button and Camera Control on the right. -->
			{#each [[120, 34], [190, 62], [268, 62]] as [top, height] (top)}
				<span
					class="absolute left-0 w-[6px] rounded-l-[3px] {look.key}"
					style:top="{top}px"
					style:height="{height}px"
				></span>
			{/each}
			{#each [[230, 100], [560, 64]] as [top, height] (top)}
				<span
					class="absolute right-0 w-[6px] rounded-r-[3px] {look.key}"
					style:top="{top}px"
					style:height="{height}px"
				></span>
			{/each}
			<div
				class="absolute inset-y-0 rounded-[66px] p-[3px] shadow-2xl {look.edge}"
				style:left="{body.screen.x - 19}px"
				style:right="{body.screen.x - 19}px"
			>
				<div class="size-full rounded-[63px] {look.face}"></div>
			</div>
		{:else if body.kind === 'tablet'}
			<span class="absolute top-0 right-[64px] h-[6px] w-[64px] rounded-t-[3px] {look.key}"></span>
			<span class="absolute top-0 right-[150px] h-[6px] w-[48px] rounded-t-[3px] {look.key}"></span>
			<span class="absolute top-0 right-[204px] h-[6px] w-[48px] rounded-t-[3px] {look.key}"></span>
			<div
				class="absolute inset-0 top-[3px] right-[3px] rounded-[58px] p-[3px] shadow-2xl {look.edge}"
			>
				<div class="relative size-full rounded-[55px] {look.face}">
					<span
						class="absolute top-1/2 right-[16px] size-[8px] -translate-y-1/2 rounded-full ring-2 {look.dot}"
					></span>
				</div>
			</div>
		{:else if body.kind === 'laptop'}
			<div
				class="absolute top-0 rounded-t-[22px] rounded-b-[8px] p-[2px] {look.edge}"
				style:left="{(body.width - lid.width) / 2}px"
				style:width="{lid.width}px"
				style:height="{lid.height}px"
			>
				<div class="size-full rounded-t-[20px] rounded-b-[6px] {look.face}"></div>
			</div>
			<div
				class="absolute inset-x-0 bottom-0 rounded-t-[3px] rounded-b-[4%_100%] border-t-2 bg-linear-to-b shadow-2xl {look.deck}"
				style:height="{laptopBase.height}px"
			>
				<span
					class="absolute top-0 left-1/2 h-[40%] -translate-x-1/2 rounded-b-[10px] {look.edge}"
					style:width="{laptopBase.scoop}px"
				></span>
			</div>
		{:else if body.kind === 'desktop'}
			<div
				class="absolute left-1/2 -translate-x-1/2 bg-linear-to-b {look.neck}"
				style:top="{panel.height - 8}px"
				style:width="{stand.neckWidth}px"
				style:height="{stand.neck + 8}px"
			></div>
			<div
				class="absolute bottom-0 left-1/2 -translate-x-1/2 rounded-t-[12px] rounded-b-[4px] bg-linear-to-b shadow-2xl {look.foot}"
				style:width="{stand.footWidth}px"
				style:height="{stand.foot}px"
			></div>
			<div
				class="absolute top-0 left-0 rounded-[10px] p-[2px] shadow-2xl {look.edge}"
				style:width="{panel.width}px"
				style:height="{panel.height}px"
			>
				<div class="relative size-full rounded-[8px] {look.face}">
					<span class="absolute right-[24px] bottom-[14px] size-[5px] rounded-full {look.key}"
					></span>
				</div>
			</div>
		{:else}
			<!-- A sheet of paper, or the bare frame: the page alone, lifted off the canvas by its shadow. -->
			<div class="absolute inset-0 shadow-2xl"></div>
		{/if}

		<div
			class="screen absolute overflow-hidden {isDark ? 'bg-base-950' : 'bg-base-50'}"
			style:left="{body.screen.x}px"
			style:top="{body.screen.y}px"
			style:width="{body.screen.width}px"
			style:height="{body.screen.height}px"
			style:border-radius={body.kind === 'laptop'
				? `${body.screen.radius}px ${body.screen.radius}px 0 0`
				: `${body.screen.radius}px`}
		>
			<div
				class="absolute"
				style:left="{body.page.x}px"
				style:top="{body.page.y}px"
				style:width="{body.page.width}px"
				style:height="{body.page.height}px"
			>
				<Page
					url={frame.url}
					{extra}
					title="{frame.name || 'Page'} on {frame.label}"
					{kind}
					theme={frame.theme}
					{colour}
					{container}
					{canvas}
					{sizing}
					{onsize}
				/>
			</div>

			{#if body.bar.kind === 'status'}
				{@render status()}
			{:else if body.bar.kind === 'tablet'}
				{@render tablet()}
			{:else if body.bar.kind === 'notch'}
				{@render notch()}
			{:else if body.bar.kind === 'browser'}
				{@render browser(0)}
			{/if}

			{#if body.kind === 'phone' || body.kind === 'tablet'}
				<span
					class="pointer-events-none absolute bottom-[8px] left-1/2 h-[5px] -translate-x-1/2 rounded-full {homeLook}"
					style:width={body.kind === 'phone' ? '134px' : '320px'}
				></span>
			{/if}
		</div>

		{#if onresize}
			{#each GRIPS as { across, down } (`${across}:${down}`)}
				<!-- A pointer's pull; the Controls' Width and Height do the same with keys. -->
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<div
					class="grip group/grip absolute grid touch-none place-items-center"
					style={toGripStyle(across, down)}
					data-no-pan
					onpointerdown={(event) => pull(event, across, down)}
				>
					<span
						class="rounded-full bg-base-500/60 group-hover/grip:bg-primary"
						style:width={across && !down ? '40%' : down && !across ? '15%' : '70%'}
						style:height={down && !across ? '40%' : across && !down ? '15%' : '70%'}
						style:max-width={across ? undefined : `${grip * 6}px`}
						style:max-height={down ? undefined : `${grip * 6}px`}
					></span>
				</div>
			{/each}
		{/if}
	</div>
</figure>

<style>
	/* The name line shows what fits: the size goes first when the device is narrow on the canvas. */
	figcaption {
		container-type: inline-size;
	}
	@container (max-width: 26em) {
		.size {
			display: none;
		}
	}
</style>
