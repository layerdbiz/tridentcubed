<!-- Presentation on the page view (#642; Justin, 2026-12-05): a page's versions one at a time, each filling the room,
     like the app's own presentation mode (`report.presentation.svelte.ts`). A swipe on a touch screen or a drag with
     the mouse slides with the finger and turns when let go past a sixth of the way or flicked; the side arrow keys and
     a press on a letter turn at once. The strip at the bottom says each version by its letter, the one shown lit, and
     with Show names its name too. The slide shown is the page itself, still in use: a press or a scroll on it is the
     page's own. Library pieces only, with the theme's colours. -->
<script lang="ts">
	import { Button, Component } from '@layerd/ui';
	import { onMount, type Snippet } from 'svelte';
	import { toLetters, toSlide, turnOf } from './present.slides';
	import { followKeys, followSwipes, type SwipeType } from './present.swipe';

	type SlideType = { slug: string; label: string };
	type PresentProps = {
		slides: SlideType[];
		/** The slide shown, by its slug. */
		at: string;
		/** Whether the strip shows each name beside its letter. */
		hasNames: boolean;
		/** Another slide is turned to. */
		onpick: (slug: string) => void;
		/** One slide's pages, handed what follows the gestures inside each of its frames. */
		slide: Snippet<[string, (win: Window) => () => void]>;
	};

	let { slides, at, hasNames, onpick, slide }: PresentProps = $props();

	const letters = $derived(toLetters(slides.map((each) => each.label)));
	const index = $derived(
		Math.max(
			0,
			slides.findIndex((each) => each.slug === at)
		)
	);
	/** How far a finger has taken the slides from their place, and whether the next move slides (a swipe let go). */
	let offset = $state(0);
	let isEased = $state(false);
	/** The room the slides fill: a drag is measured against its width. */
	let room: HTMLElement | undefined;

	/** Shows a slide: at once, or sliding on from where a finger left them. */
	function go(to: number, shouldEase = false) {
		offset = 0;
		isEased = shouldEase;
		const next = slides[to];
		if (next && next.slug !== at) onpick(next.slug);
	}

	function turn(by: number) {
		go(toSlide(index, by, slides.length));
	}

	const swipe: SwipeType = {
		grab() {
			isEased = false;
			offset = 0;
		},
		// Past the first or the last only a third as far.
		drag(distance) {
			const isEnd = (distance > 0 && index === 0) || (distance < 0 && index === slides.length - 1);
			isEased = false;
			offset = isEnd ? distance / 3 : distance;
		},
		release(distance, flick) {
			const by = turnOf(distance, flick, room?.clientWidth ?? innerWidth);
			go(toSlide(index, by, slides.length), true);
		}
	};

	/** What a slide's frame is handed: its page turns the slides too. */
	function follow(win: Window): () => void {
		const stopSwipes = followSwipes(win, swipe);
		const stopKeys = followKeys(win, turn);
		return () => {
			stopSwipes();
			stopKeys();
		};
	}

	/** The room follows swipes on play's own parts of it, the strip and the lines between pages. */
	function followRoom(element: HTMLElement): () => void {
		room = element;
		return followSwipes(element, swipe);
	}

	onMount(() => followKeys(window, turn));
</script>

<div
	class="relative flex min-h-0 min-w-0 flex-1 touch-pan-y overflow-hidden"
	{@attach followRoom}
>
	<div
		class="flex size-full {isEased ? 'transition-transform duration-300 ease-out' : ''}"
		style:transform="translateX(calc({-index * 100}% + {offset}px))"
	>
		{#each slides as each, slideIndex (each.slug)}
			<!-- Only the slide shown is in use; the ones either side are ready to slide on. -->
			<div
				class="relative flex size-full shrink-0"
				inert={slideIndex !== index}
			>
				{#if Math.abs(slideIndex - index) <= 1}
					{@render slide(each.slug, follow)}
				{/if}
			</div>
		{/each}
	</div>

	<Component
		class="theme-base absolute bottom-2 left-1/2 z-10 flex max-w-[90%] -translate-x-1/2 gap-0.5 overflow-x-auto rounded-full border border-base-200-800 p-1 shadow-lg"
		role="group"
		aria-label="Versions"
	>
		{#each slides as each, slideIndex (each.slug)}
			{@const isShown = slideIndex === index}
			{@const letter = letters[slideIndex]}
			<Button
				xs
				primary={isShown}
				ghost={!isShown}
				label={hasNames && each.label.toLowerCase() !== letter.toLowerCase()
					? `${letter} · ${each.label}`
					: letter}
				title={each.label}
				aria-label={each.label}
				aria-current={isShown ? 'true' : undefined}
				onclick={() => go(slideIndex)}
			/>
		{/each}
	</Component>
</div>
