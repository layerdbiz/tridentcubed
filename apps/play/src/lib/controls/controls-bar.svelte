<!-- The Controls as a bar at the bottom (#654; Justin, 2026-12-05, from controls prototype A, #650). A black bar like
     the app's own phone menu (`apps/app/src/lib/shell/shell-bar.svelte`): round, the theme's shade, icons only, each
     showing what is picked now. Behind it a second bar in the light grey of the app's edit panels, with small corners,
     always shows its grab bar; a press on an icon slides it up with that control's choices (`tray`), and a press on the
     same icon, on the grab bar's sliver or anywhere else slides it back. The icons are always the same ones: a control
     that does nothing on a page shows dim and says why. Only the black bar, the grab bar and an open second bar take a
     press, so the screens under them can still be dragged and pinched everywhere else (Justin, 2026-12-05). The last icon, More, grows it into a tall sheet
     for what is not a quick pick. On a phone it runs nearly the whole width; on a desktop it sits in the middle. It is
     play's own piece, on the library's base Component, since the library has no such bar and is frozen. -->
<script lang="ts">
	import { Component } from '@layerd/ui';
	import type { Snippet } from 'svelte';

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
	};

	let { buttons, open = $bindable(null), tall = 'more', tray }: BarProps = $props();

	/** The control last opened: its choices stay in the second bar while it slides away. */
	let last = $state<string | null>(null);
	const shown = $derived(open ?? last ?? buttons[0]?.id ?? '');
	const isTall = $derived(open === tall);
	const shownButton = $derived(buttons.find((button) => button.id === shown));

	function toggle(id: string) {
		open = open === id ? null : id;
		if (open) last = open;
	}

	/** A press anywhere but the bars slides the second bar back down. */
	function closeOutside(node: HTMLElement) {
		const down = (event: PointerEvent) => {
			if (open && !node.contains(event.target as Node)) open = null;
		};
		document.addEventListener('pointerdown', down);
		return () => document.removeEventListener('pointerdown', down);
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
			class="absolute inset-x-2.5 bottom-7 overflow-hidden rounded-t-[14px] {isTall
				? 'h-[min(70dvh,600px)]'
				: ''}"
		>
			<div
				class="relative flex flex-col rounded-t-[14px] bg-base-100-800 px-2.5 pt-[18px] pb-9 text-base-950-50 shadow-[0_-6px_24px_rgb(15_23_42/0.16)] transition-transform duration-300 ease-[cubic-bezier(0.2,0.9,0.3,1)] {isTall
					? 'h-full'
					: 'min-h-[46px]'} {open ? 'pointer-events-auto' : 'translate-y-[calc(100%-46px)]'}"
			>
				<button
					type="button"
					class="pointer-events-auto absolute inset-x-0 top-0 flex h-[18px] cursor-pointer items-start justify-center border-0 bg-transparent pt-[7px]"
					aria-label={open ? 'Slide the choices down' : 'Show the last choices'}
					title={open ? 'Slide the choices down' : 'Show the last choices'}
					onclick={() => toggle(shown)}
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
