<!-- The Controls as a bar at the bottom (#654; Justin, 2026-12-05, from controls prototype A, #650). A black bar like
     the app's own phone menu (`apps/app/src/lib/shell/shell-bar.svelte`): round, the theme's shade, icons only, each
     showing what is picked now. Behind it a second bar in the light grey of the app's edit panels, with small corners,
     always shows its grab bar; a press on an icon slides it up with that control's choices (`tray`), and a press on the
     same icon, on the grab bar's sliver or anywhere else slides it back. The icons are always the same ones: a control
     that does nothing on a page shows dim and says why. Only the black bar, the grab bar and an open second bar take a
     press, so the screens under them can still be dragged and pinched everywhere else (Justin, 2026-12-05). The last icon, More, grows it into a tall sheet
     for what is not a quick pick. It stays up while the page under it is used, and its grab bar sets its height by
     dragging; a tap on the grab bar or a drag all the way down closes it (Justin, 2026-12-05, `controls.sheet.ts`).
     Fit (fit every screen in view) is a round button at the bottom right, just above the black bar, that rides up on
     top of the second bar while it is up (Justin, 2026-12-05, controls prototype D, #659). On a phone it runs nearly
     the whole width; on a desktop it sits in the middle. It is
     play's own piece, on the library's base Component, since the library has no such bar and is frozen. -->
<script lang="ts">
	import { Component } from '@layerd/ui';
	import type { Snippet } from 'svelte';
	import { keep, readKept } from '../shell/shell.keep';
	import { fromKeptSheet, toLetGo, toSheetHeight } from './controls.sheet';

	/** One icon in the bar: a control, said by its icon class or by letters (the versions picked). */
	export type BarButtonType = {
		id: string;
		label: string;
		icon?: string;
		letters?: string;
		/** Shown dim: the control does nothing on this view. */
		isOff?: boolean;
		/** Why it does nothing, said in its place of the choices. */
		note?: string;
	};

	type BarProps = {
		buttons: BarButtonType[];
		/** The control whose choices are up; null while the second bar rests behind the first. */
		open?: string | null;
		/** The control that grows the second bar into a tall sheet. */
		tall?: string;
		/** The choices of one control, drawn in the second bar. */
		tray: Snippet<[string]>;
		/** The round Fit button above the bar: what it says, whether it does nothing here, and what it does. */
		fit?: { label: string; isOff: boolean; onfit: () => void };
	};

	let { buttons, open = $bindable(null), tall = 'more', tray, fit }: BarProps = $props();

	/** Where the second bar starts behind the black bar, and how much of it shows while it rests. */
	const TUCKED = 28;
	const RESTING = 46;
	/** The second bar's height while it is up, so Fit rides on top of it. */
	let trayHeight = $state(0);
	const fitBottom = $derived(TUCKED + (open ? trayHeight : RESTING) + 8);

	/** The control last opened: its choices stay in the second bar while it slides away. */
	let last = $state<string | null>(null);
	const shown = $derived(open ?? last ?? buttons[0]?.id ?? '');
	const isTall = $derived(open === tall);
	const shownButton = $derived(buttons.find((button) => button.id === shown));

	/** The tall sheet's height, kept in this browser. */
	const SHEET_KEY = 'play:v4:sheet';
	let sheet = $state(fromKeptSheet(readKept(SHEET_KEY), innerHeight));
	/** A drag on the grab bar while the sheet is up: where it started, and the height it had. */
	let drag: { id: number; y: number; height: number } | null = null;
	let isDragging = $state(false);
	/** The press on the grab bar was taken as a drag or a tap already, so its click does nothing more. */
	let isTaken = false;

	function grabDown(event: PointerEvent) {
		if (!isTall) return;
		drag = { id: event.pointerId, y: event.clientY, height: sheet };
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
	}

	function grabMove(event: PointerEvent) {
		if (!drag || event.pointerId !== drag.id) return;
		isDragging = true;
		sheet = toSheetHeight(drag.height - (event.clientY - drag.y), innerHeight);
	}

	function grabUp(event: PointerEvent) {
		if (!drag || event.pointerId !== drag.id) return;
		const moved = event.clientY - drag.y;
		const was = drag.height;
		drag = null;
		isDragging = false;
		isTaken = event.type === 'pointerup';
		if (toLetGo(moved, was - moved) === 'close') {
			sheet = was;
			open = null;
		} else keep(SHEET_KEY, String(sheet));
	}

	/** A click on the grab bar: a press already taken does nothing more; from the keyboard it closes the sheet. */
	function grabClick() {
		if (isTaken) isTaken = false;
		else if (isTall) open = null;
		else toggle(shown);
	}

	function toggle(id: string) {
		open = open === id ? null : id;
		if (open) last = open;
	}

	/** A press anywhere but the bars slides the second bar back down; More's sheet stays up while the page is used. */
	function closeOutside(node: HTMLElement) {
		const down = (event: PointerEvent) => {
			if (open && open !== tall && !node.contains(event.target as Node)) open = null;
		};
		// A press inside a page's frame never reaches this document; the window losing focus to the frame says it.
		const away = () => {
			if (open && open !== tall && document.activeElement instanceof HTMLIFrameElement) open = null;
		};
		document.addEventListener('pointerdown', down);
		window.addEventListener('blur', away);
		return () => {
			document.removeEventListener('pointerdown', down);
			window.removeEventListener('blur', away);
		};
	}
</script>

<Component
	tag="nav"
	aria-label="Controls"
	class="pointer-events-none absolute inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+14px)] z-40 md:inset-x-auto md:left-1/2 md:w-[28rem] md:-translate-x-1/2"
>
	<div
		class="relative"
		{@attach closeOutside}
	>
		<!-- The second bar: it rests behind the first with only its grab bar showing above it. Its box is as tall as
		     the choices last shown even while it rests, so it takes no press until it is up. -->
		<div
			class="absolute inset-x-7 bottom-7 overflow-hidden rounded-t-[14px]"
			style:height={isTall ? `${sheet}px` : undefined}
		>
			<div
				class="relative flex flex-col rounded-t-[14px] bg-base-100-800 px-2.5 pt-[18px] pb-9 text-base-950-50 shadow-[0_-6px_24px_rgb(15_23_42/0.16)] {isDragging
					? ''
					: 'transition-transform'} duration-300 ease-[cubic-bezier(0.2,0.9,0.3,1)] {isTall
					? 'h-full'
					: 'min-h-[46px]'} {open ? 'pointer-events-auto' : 'translate-y-[calc(100%-46px)]'}"
				bind:offsetHeight={trayHeight}
			>
				<button
					type="button"
					class="pointer-events-auto absolute inset-x-0 top-0 flex h-[18px] items-start justify-center border-0 bg-transparent pt-[7px] {isTall
						? 'h-6 cursor-ns-resize touch-none'
						: 'cursor-pointer'}"
					aria-label={isTall
						? 'Drag to size the sheet, tap or drag down to close it'
						: open
							? 'Slide the choices down'
							: 'Show the last choices'}
					title={isTall
						? 'Drag to size the sheet, tap or drag down to close it'
						: open
							? 'Slide the choices down'
							: 'Show the last choices'}
					onpointerdown={grabDown}
					onpointermove={grabMove}
					onpointerup={grabUp}
					onpointercancel={grabUp}
					onclick={grabClick}
				>
					<span class="h-[5px] w-10 rounded-full bg-base-400-600"></span>
				</button>
				<div
					class="min-h-0 transition-opacity duration-200 {open ? '' : 'opacity-0'} {isTall
						? 'flex-1 overflow-y-auto overscroll-contain'
						: ''}"
					inert={!open}
				>
					{#if shownButton?.isOff && shownButton.note}
						<p class="m-0 px-1 py-2 text-center text-sm text-base-600-300">{shownButton.note}</p>
					{:else}
						{@render tray(shown)}
					{/if}
				</div>
			</div>
		</div>
		{#if fit}
			<button
				type="button"
				class="pointer-events-auto absolute right-7 z-10 grid size-11 place-items-center rounded-full border-0 bg-shade text-on-shade shadow-[0_6px_18px_rgb(0_0_0/0.26)] {isDragging
					? ''
					: 'transition-[bottom,opacity] duration-300 ease-[cubic-bezier(0.2,0.9,0.3,1)]'} {fit.isOff
					? 'cursor-default opacity-50'
					: 'cursor-pointer'}"
				style:bottom="{fitBottom}px"
				aria-label={fit.label}
				aria-disabled={fit.isOff}
				title={fit.label}
				onclick={() => {
					if (!fit.isOff) fit.onfit();
				}}
			>
				<span class="icon-[mdi--fit-to-screen-outline] size-6"></span>
			</button>
		{/if}
		<!-- The first bar: the app's black bar, its icons white at 45% until one is open. -->
		<div
			class="pointer-events-auto relative flex h-14 items-center rounded-full bg-shade px-1.5 text-on-shade"
		>
			{#each buttons as button (button.id)}
				<button
					type="button"
					class="flex h-11 min-w-0 flex-1 cursor-pointer items-center justify-center rounded-full border-0 transition-colors {open ===
					button.id
						? 'bg-primary text-on-shade'
						: 'bg-transparent text-on-shade/45 hover:text-on-shade/70'} {button.isOff
						? 'opacity-50'
						: ''}"
					aria-label={button.label}
					aria-expanded={open === button.id}
					title={button.label}
					onclick={() => toggle(button.id)}
				>
					{#if button.letters}
						<span
							class="flex h-7 min-w-7 items-center justify-center rounded-lg border-2 border-current px-1 text-[11px] leading-none font-bold"
						>
							{button.letters}
						</span>
					{:else}
						<span class="{button.icon} size-7"></span>
					{/if}
				</button>
			{/each}
		</div>
	</div>
</Component>
