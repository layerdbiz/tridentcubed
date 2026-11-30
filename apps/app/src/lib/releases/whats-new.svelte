<script lang="ts">
	// What's New (#363, #396, #399, #400), the one window for what the app has brought, kept plain (Justin, 2026-11-27):
	// each release's day of work under its date in bold (history.utils.ts), newest first, each a section of the library
	// Accordion in the look the page hands it (`fold`), only the newest open each time it opens and one open at a time
	// (Justin, 2026-11-27: the Accordion's `group`); one opened by a tap glides to the top as the one before slides shut,
	// all one move (the Accordion's `snap`), so the head names it, with nothing of the section above it showing; the open
	// section's header never fades (the Scroller's `keep`). A section shows its release and how many features, fixes and
	// cleanups it holds, each count after a dot of its kind's colour (KIND_COLORS), those changes in everyday words, all
	// alike, and the link to the release's notes on GitHub. The head is the release in view on a glow of its own colours
	// from edge to edge, ending on the library's wave, with what it brought under it, each count after its kind's icon:
	// v1.0.0-next.6 at the top, and as the list scrolls down, next.5, next.4 and on, the colours moving with it. On the
	// newest release, when it holds something this person has not seen, it says New release. With no release yet the
	// sections are the same, with no version. A release on dev shows its highlights (highlights.ts), each feature under a
	// short bold title (change-list.svelte). next.app shows two lists on two tabs (Justin, 2026-11-28), named Dev and Next
	// (Justin, 2026-11-30): Dev, its release notes, as dev.app will tell them, the release to come on top as Coming to dev
	// once its highlights are written, so they are read there before next moves to dev, with no link to notes not yet
	// made, then each release on dev; and Next, every change, every line of the work. It opens on the one last picked on
	// this device, Dev the first time, and on Next for a version tapped in the bell. dev.app has one
	// list, its release notes, and no tabs.
	//
	// As the list scrolls, the section that reaches a spot a fifth of the way down it is the one in view (Justin,
	// 2026-11-30): the base component's IntersectionObserver (`observe`) watches each section against that thin band, and
	// the head names the section in it, and at the very top of the list the first one, which the band never meets while it
	// is shut (Justin, 2026-11-30). With Auto Open on, the switch on the left of the tabs' row, that section also opens,
	// sliding down as a tap opens it, where it stands, with no glide to the top, which jolts a list being scrolled
	// (Justin: the scrolling is enough). The sections below it shut at once, which moves nothing above them; the ones
	// above it shut once the scrolling stops, the list held still as they do: shut while the list moves, they shift it
	// under the finger, and a phone ignores any correction made mid-swipe, so the section that just opened jumped instead
	// of sliding open. A tap opens one in place too, the rest shutting. With Auto Open off, a tap glides its section to
	// the top, as before. It answers only the person's own scrolling, never the sections it opens and shuts itself, so one
	// section never opens the next. Each device keeps the switch's pick; it starts on. It is the start of the feature
	// videos to come: the section the scroll opens is the one whose video plays.
	//
	// On next.app's every change, each section's title gives the time it reached next beside its day, right after an
	// @ and smaller, so the day leads (2026-11-29 @10:30pm), and its list ends with its Sources (change-list.svelte,
	// Justin, 2026-11-30); the release notes and dev.app have neither.
	//
	// It opens by itself (releases.state.svelte.ts): on opening the app on something new, and the moment a new version
	// is out, the one way the app offers it (Justin, 2026-11-27: no "New version, tap to update" note anywhere). With a
	// newer version out, the button reloads onto it (update.state.svelte.ts): never while a change is Saving or Not
	// saved, and then the button says it waits. With a newer version out, the X, a tap outside and Escape do the same,
	// so nobody stays on an old version (Justin, 2026-11-26, #401); a reload that still brings an older page takes the
	// last resort once (rescue.ts): the service worker and its files are cleared and the page loads again.
	import { onMount, untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fly } from 'svelte/transition';
	import { updated } from '$app/state';
	import {
		type SaveStatusType,
		noteReload,
		takeLastResort,
		downloadWorker,
		forgetWorker,
		takeOver,
		UpdateState
	} from '#lib';
	import {
		Accordion,
		Button,
		Component,
		Dialog,
		Divider,
		GLIDE,
		Glow,
		ScrollClass,
		Switch,
		Tabs,
		type AccordionProps,
		type ComponentRenderArgs
	} from '@layerd/ui';
	import type { Attachment } from 'svelte/attachments';
	import ChangeList from './change-list.svelte';
	import { CHECK_EVERY, KIND_COLORS, KIND_ICONS } from './releases.constants';
	import { whatsNew } from './releases.state.svelte';
	import { toReleaseGlow, toTag } from './releases.utils';
	import { toBatchTallies, type HistoryBatchType } from './history.utils';

	let {
		save,
		fold = {}
	}: {
		save: Pick<SaveStatusType, 'state'>;
		/** The look of each batch's folding section, as the page wears its folds. */
		fold?: Partial<AccordionProps>;
	} = $props();

	/** next.app's two lists: its release notes, or every change. */
	type ViewType = 'notes' | 'changes';
	const VIEWS: ViewType[] = ['notes', 'changes'];
	// Each list named for the app it tells (Justin, 2026-11-30): Dev, the release notes dev.app shows, and Next, every
	// change on next.app.
	const VIEW_LABELS: Record<ViewType, string> = {
		notes: 'Dev',
		changes: 'Next'
	};
	// The tab last picked, in the browser's storage, so per device; a private window or blocked storage starts on
	// Release notes.
	const VIEW = 'trident.whats-new.view';

	function readView(): ViewType {
		try {
			return localStorage.getItem(VIEW) === 'changes' ? 'changes' : 'notes';
		} catch {
			return 'notes';
		}
	}

	function writeView(next: ViewType) {
		try {
			localStorage.setItem(VIEW, next);
		} catch {
			// Not kept.
		}
	}

	// Whether a section opens as the scroll reaches it, in the browser's storage, so per device; on until switched off.
	const AUTO = 'trident.whats-new.auto';

	function readAuto() {
		try {
			return localStorage.getItem(AUTO) !== 'off';
		} catch {
			return true;
		}
	}

	function writeAuto(isOn: boolean) {
		try {
			localStorage.setItem(AUTO, isOn ? 'on' : 'off');
		} catch {
			// Not kept.
		}
	}

	const update = new UpdateState({
		isNew: () => whatsNew.isNewer,
		save: () => save.state,
		takeOver,
		reload
	});
	const step = $derived(update.step);
	// next.app's two lists, on two tabs; dev.app has every change alone, which is its release notes.
	const notes = $derived(whatsNew.history?.notes ?? []);
	const hasViews = $derived(notes.length > 0);
	let view = $state<ViewType>(readView());
	const isNotes = $derived(hasViews && view === 'notes');
	const batches = $derived(isNotes ? notes : (whatsNew.history?.batches ?? []));
	const freshCount = $derived(whatsNew.fresh.length);
	const version = $derived(whatsNew.history?.version ?? '');
	// The head is the release in view on a glow of its own colours, every time it opens (Justin, 2026-11-27). On a phone
	// the window fills the whole screen with no grab handle, the glow across its top; the glow fills the sheet to its
	// edges, and its wave is the sheet's colour rising into it. The list fades out under it and above the button as it
	// scrolls (the library Scroller, through the Dialog's `fade`).
	const isFresh = $derived(whatsNew.isNewer || freshCount > 0);
	// The section it opens at: the newest, or the release tapped in the bell (Justin, 2026-11-28), open and in view.
	const startAt = $derived(
		Math.max(
			0,
			batches.findIndex((batch) => batch.from === whatsNew.openOn)
		)
	);
	let shownAt = $state(0);
	// The open section, newest first: the one it opens at each time What's New opens, then the one a tap or the scroll
	// opened; -1 with none.
	let openAt = $state(0);
	// Whether the section the scroll reaches opens (Auto Open, the switch on the tabs' row).
	let isAuto = $state(readAuto());
	// With Auto Open on, the open sections above the one the scroll opened, left open until the scrolling stops.
	let waiting = $state<number[]>([]);
	// Until when the band is not listened to: while sections glide and slide, and as What's New settles on opening, the
	// sections moving through it are not the person's scrolling.
	let quietUntil = 0;
	$effect(() => {
		if (!whatsNew.isOpen) return;
		const at = untrack(() => {
			// A version tapped in the bell is one of every change.
			if (whatsNew.openOn) view = 'changes';
			return startAt;
		});
		openAt = at;
		shownAt = at;
		waiting = [];
	});

	/** Whether a section is open: the open one, or one above it waiting for the scrolling to stop to shut. */
	function isOpenAt(at: number) {
		return at === openAt || waiting.includes(at);
	}

	/** A tab picked: its list, from its top, its newest open; the pick kept for the next time on this device. */
	function pick(next: ViewType) {
		view = next;
		writeView(next);
		whatsNew.openOn = '';
		openAt = 0;
		shownAt = 0;
		waiting = [];
		scroller?.scrollTo({ top: 0 });
	}

	/** The section it opened at, when it is not the first: brought to the top of the list once drawn. */
	function bringIntoView(section: HTMLElement) {
		const frame = requestAnimationFrame(() => section.scrollIntoView({ block: 'start' }));
		return () => cancelAnimationFrame(frame);
	}
	const shown = $derived(batches[shownAt] ?? batches[0]);
	const shownVersion = $derived(
		shown?.release ? toTag(shown.release.version) : shown === batches[0] ? version : ''
	);
	const badge = $derived(
		!shownVersion
			? ''
			: shown?.isUpcoming
				? 'Coming to dev'
				: isNotes
					? shown === notes.find((each) => !each.isUpcoming)
						? 'On dev now'
						: 'Earlier release'
					: shownVersion !== version
						? 'Earlier release'
						: isFresh
							? 'New release'
							: 'Latest release'
	);
	const glow = $derived(toReleaseGlow(shownVersion || version));
	// Under the version, what it brought: its features, fixes and cleanups, each after its kind's icon, in the words'
	// colour (Justin, 2026-11-30: in place of its day and time, which its section's title gives).
	const counts = $derived(shown ? toBatchTallies(shown) : []);

	/** A section's title: its day, or Coming to dev for the release to come. */
	function toTitle(batch: HistoryBatchType) {
		return batch.isUpcoming ? 'Coming to dev' : batch.day;
	}

	/**
	 * When a section reached next, on next.app's every change, right after an @ (Justin, 2026-11-30): @10:30 pm, drawn
	 * smaller than the day beside it; none elsewhere.
	 */
	function toAt(batch: HistoryBatchType) {
		return batch.time && !batch.isUpcoming && !isNotes ? `@${batch.time}` : '';
	}

	// The spot a section reaches to be the one in view: a thin band a fifth of the way down the list.
	const BAND = '-20% 0px -79% 0px';
	// The area the list scrolls in, the band's frame (the window where none scrolls), looked for once the list is drawn.
	let scroller = $state<HTMLElement | null>();
	// Each section's watch on the band (the base component's `observe`), once the area is looked for.
	const band = $derived(
		scroller === undefined ? undefined : { threshold: 0, rootMargin: BAND, root: scroller }
	);

	/**
	 * Finds the area the list scrolls in, the nearest box around it that scrolls up and down, else none, as the list is
	 * drawn: each time What's New opens and a tab is picked, while it settles on its section.
	 */
	function findScroller(list: HTMLElement) {
		hush();
		let area = list.parentElement;
		while (area && !/auto|scroll/.test(getComputedStyle(area).overflowY)) area = area.parentElement;
		scroller = area;
		// Shut, or the other tab picked: the next list looks again.
		return () => {
			scroller = undefined;
		};
	}

	/** Leaves the band unheard while a section glides or stays in place and the one before it slides shut. */
	function hush() {
		quietUntil = performance.now() + GLIDE + 100;
	}

	// Each section's box, by its place in the list, for the open one to stay in place as the ones above it shut.
	const sections: HTMLElement[] = [];

	/**
	 * With Auto Open on, the open section stays where it stands on the screen (Justin, 2026-11-30): as the ones above
	 * it slide shut, the list moves up by what they took away, frame by frame, and by nothing else. Only while the list
	 * is still: after a tap, or once the scrolling stops.
	 */
	function keep(section: HTMLElement) {
		if (!scroller) return;
		const area: HTMLElement = scroller;
		// Where it stands in the list, the same however far the list is scrolled.
		const place = () => section.getBoundingClientRect().top + area.scrollTop;
		let last = place();
		const until = performance.now() + GLIDE;
		function step() {
			const now = place();
			if (now !== last) area.scrollTop += now - last;
			last = now;
			if (performance.now() < until) requestAnimationFrame(step);
		}
		requestAnimationFrame(step);
	}

	/**
	 * A section reached the band as the list scrolled: the head names it, and with Auto Open on it slides open. The open
	 * ones below it shut now, which moves nothing above them; the ones above it wait for the scrolling to stop.
	 */
	function reach(at: number) {
		if (performance.now() < quietUntil) return;
		shownAt = at;
		if (!isAuto || openAt === at) return;
		waiting = [...waiting, openAt].filter((each) => each >= 0 && each < at);
		openAt = at;
	}

	/** The scrolling stopped: the sections above the open one shut, and it stays where it stands. */
	function settle() {
		if (waiting.length === 0) return;
		waiting = [];
		hush();
		if (sections[openAt]) keep(sections[openAt]);
	}

	/**
	 * The list is scrolled all the way up: the first section is the one in view (Justin, 2026-11-30). Shut, it sits above
	 * the band, which then never meets it, and the one below it stayed open.
	 */
	function reachTop() {
		if (scroll.isAtTop) reach(0);
	}

	// Tells `reachTop` as the list scrolls, and `settle` each time it stops (the library's scroll helper).
	const scroll = new ScrollClass(() => scroller, {
		onScroll: reachTop,
		onStop: () => {
			reachTop();
			settle();
		}
	});

	/** Tells `reach` each time the section comes into the band. */
	function watch(at: number, observe: ComponentRenderArgs['observe']): Attachment<HTMLElement> {
		return (section) => {
			sections[at] = section;
			if (observe?.isIntersecting) untrack(() => reach(at));
		};
	}

	/**
	 * A tap opened or shut a section: the one it opened is the one in view, in place with Auto Open on, else once it
	 * has glided to the top.
	 */
	function follow(at: number, isOpen: boolean) {
		if (isOpen) {
			openAt = at;
			shownAt = at;
			waiting = [];
			hush();
			if (isAuto && sections[at]) keep(sections[at]);
		} else {
			waiting = waiting.filter((each) => each !== at);
			if (openAt === at) openAt = -1;
		}
	}

	const BUTTON = {
		none: 'Got it',
		offered: 'Reload to update',
		waiting: 'Will update once saved',
		switching: 'Updating…'
	};

	onMount(() => {
		// Asks about once a minute while the app is in view: SvelteKit's own check until it finds a new version,
		// then the newest history, so one more landing joins the list.
		const asking = setInterval(() => {
			if (document.hidden) return;
			if (updated.current) void whatsNew.check();
			else void updated.check();
		}, CHECK_EVERY);
		return () => clearInterval(asking);
	});

	// SvelteKit's version check found a new version: what it brought. Its download starts quietly. Once per new
	// version: the answers must not run this again, or it asks without end (#401).
	$effect(() => {
		if (!updated.current) return;
		untrack(() => {
			void whatsNew.check();
			void downloadWorker();
		});
	});

	$effect(() => update.follow());

	// The first history this page reads says whether the reload made for the newest version brought an older page.
	let isLastResortAsked = false;
	$effect(() => {
		const head = whatsNew.history?.head;
		if (!head || isLastResortAsked) return;
		isLastResortAsked = true;
		if (takeLastResort(whatsNew.isNewer, head)) void forgetWorker().then(() => location.reload());
	});

	function reload() {
		const head = whatsNew.history?.head;
		if (head) noteReload(head);
		location.reload();
	}

	function press() {
		if (whatsNew.acknowledge()) update.tap();
	}

	// The X, a tap outside or Escape: with a newer version out, the same as the button.
	function dismiss() {
		if (whatsNew.dismiss()) update.tap();
	}
</script>

{#if whatsNew.isOpen}
	<Dialog
		label="What's New"
		variant="full"
		fade="y"
		scroller={{ keep: '[aria-expanded="true"]' }}
		onclose={dismiss}
	>
		{#snippet header()}
			<!-- On a phone the glow fills the screen's top, under the status bar too, its words below it, with no light
			     edge along the top of the screen; the box from tablet width keeps it. -->
			<header class="relative -mx-5 -mt-[env(safe-area-inset-top)] shrink-0 md:-mt-5">
				<Glow
					color={glow.color}
					blend={glow.blend}
					class="text-center max-md:shadow-none md:rounded-t-[28px]"
				>
					<!-- Room under the words, so they never sit on the wave. The words change with the release in view. -->
					<div class="px-12 pt-[calc(env(safe-area-inset-top)+1.75rem)] pb-10 md:pt-8 md:pb-14">
						{#key shownVersion}
							<div in:fly={{ y: 10, duration: prefersReducedMotion.current ? 0 : 280 }}>
								{#if badge}
									<p
										class="mb-3 inline-flex items-center gap-1.5 rounded-full bg-on-shade/10 px-3 py-1 text-[11px] font-bold tracking-[0.18em] uppercase ring-1 ring-on-shade/20"
									>
										<span class="icon-[mdi--star-four-points] size-3.5"></span>{badge}
									</p>
								{/if}
								<h2
									class="bg-linear-to-r from-on-shade from-40% to-(--glow-c) bg-clip-text text-4xl leading-tight font-black tracking-tight text-transparent"
								>
									{shownVersion || "What's New"}
								</h2>
								{#if counts.length}
									<p
										class="mt-1.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm text-on-shade/75"
									>
										{#each counts as count (count.kind)}
											<span class="inline-flex items-center gap-1.5 whitespace-nowrap"
												><span
													class="{KIND_ICONS[count.kind]} size-4 shrink-0"
													aria-hidden="true"
												></span>{count.text}</span
											>
										{/each}
									</p>
								{:else if !shown}
									<p class="mt-1 text-sm text-on-shade/75">Every update, newest first</p>
								{/if}
							</div>
						{/key}
					</div>
					<!-- The wave takes its own room under the words, and hangs a pixel past the glow's edge (negative margin),
					     so no thin line of the dark shows under it. -->
					<Divider
						shape="waves"
						color="text-surface"
						bleed={false}
						height="56px"
						class="-mb-px"
					/>
				</Glow>
				<!-- Auto Open on the left, plain on the white, and on next.app the two tabs on its right, one row under the
				     glow (Justin, 2026-11-30); its name switches it too. -->
				<div class="flex items-center gap-3 px-5 pt-1">
					<div class="flex h-11 shrink-0 items-center gap-2">
						<label
							for="whats-new-auto"
							class="cursor-pointer text-[13px] font-semibold whitespace-nowrap text-base-500 select-none"
							>Auto Open</label
						>
						<Switch
							id="whats-new-auto"
							secondary
							sm
							bind:checked={isAuto}
							label="Auto Open"
							title="Open each section as you scroll to it"
							onchange={writeAuto}
						/>
					</div>
					{#if hasViews}
						<Tabs
							class="grid min-w-0 flex-1 grid-cols-2 rounded-full bg-secondary/[0.05] p-1"
							label="Show"
							options={VIEWS}
							value={isNotes ? 'notes' : 'changes'}
							onpick={pick}
						>
							{#snippet option({ value: item, isOn, props })}
								<button
									{...props}
									type="button"
									class="flex h-9 items-center justify-center rounded-full text-[13px] font-semibold whitespace-nowrap transition {isOn
										? 'bg-surface text-secondary shadow-sm'
										: 'text-base-500'}">{VIEW_LABELS[item]}</button
								>
							{/snippet}
						</Tabs>
					{/if}
				</div>
				<Button
					ghost
					md
					icon="icon-[mdi--close]"
					aria-label="Close"
					class="absolute! top-[calc(env(safe-area-inset-top)+0.75rem)] right-3 text-on-shade! hover:bg-on-shade/10! md:top-4"
					onclick={dismiss}
				/>
			</header>
		{/snippet}

		<div class="pt-4 pb-6">
			{#if batches.length}
				<!-- A new list for each tab, its sections drawn afresh. -->
				{#key isNotes}
					<!-- The browser's own scroll anchoring is off here, so it never moves the list as well as `keep`. -->
					<ul
						class="space-y-2 [overflow-anchor:none]"
						{@attach findScroller}
					>
						{#if band}
							{#each batches as batch, at (batch.isUpcoming ? 'upcoming' : batch.from)}
								<Component observe={band}>
									{#snippet component({ props, observe }: ComponentRenderArgs)}
										<li
											{...props}
											{@attach watch(at, observe)}
											{@attach at === startAt && at > 0 ? bringIntoView : undefined}
										>
											<!-- A section a tap opens stands at the top as the first does with nothing scrolled: the
											     list's own room above it, nothing of the one before it showing. -->
											<Accordion
												{...fold}
												class="{fold.class ?? ''} scroll-mt-4"
												open={isOpenAt(at)}
												group={isAuto ? undefined : 'whats-new'}
												snap={!isAuto}
												ontoggle={(isOpen) => follow(at, isOpen)}
											>
												{#snippet head()}
													<span class="min-w-0 flex-1">
														<span
															class="block text-[15px] leading-snug font-bold text-secondary tabular-nums"
															>{toTitle(batch)}
															{#if toAt(batch)}<span class="text-[0.75em] font-semibold"
																	>{toAt(batch)}</span
																>{/if}</span
														>
														<span
															class="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs leading-snug text-base-500"
														>
															{#if batch.release}<span
																	class="font-semibold whitespace-nowrap text-secondary-400"
																	>{toTag(batch.release.version)}</span
																>{/if}
															{#each toBatchTallies(batch) as tally (tally.kind)}
																<span class="inline-flex items-center gap-1.5 whitespace-nowrap">
																	<span
																		class="size-2 shrink-0 rounded-full {KIND_COLORS[tally.kind]
																			.dot}"
																		aria-hidden="true"
																	></span>{tally.text}
																</span>
															{/each}
														</span>
													</span>
												{/snippet}
												<div>
													<ChangeList
														changes={batch.changes}
														sources={isNotes ? [] : batch.sources}
													/>
												</div>
												{#if batch.release && !batch.isUpcoming}
													<Button
														secondary
														ghost
														sm
														href={batch.release.url}
														external
														icon="icon-[mdi--github]"
														label="{toTag(batch.release.version)} release notes"
														class="mt-3 -ml-2"
													/>
												{/if}
											</Accordion>
										</li>
									{/snippet}
								</Component>
							{/each}
						{/if}
					</ul>
				{/key}
			{:else if whatsNew.hasFailed}
				<p class="py-10 text-center text-[15px] leading-relaxed text-base-500">
					What's New could not be read just now. Try again in a moment.
				</p>
			{:else if whatsNew.history}
				<p class="py-10 text-center text-[15px] leading-relaxed text-base-500">
					Nothing here yet. New features and fixes will show here.
				</p>
			{:else}
				<p
					class="flex justify-center py-10"
					role="status"
				>
					<span class="icon-[svg-spinners--ring-resize] size-6 text-base-400"></span>
					<span class="sr-only">Loading</span>
				</p>
			{/if}
		</div>

		{#snippet footer()}
			<div class="-mx-5 border-t border-neutral-300 px-5 pt-3">
				<Button
					secondary
					heavy
					md
					width="full"
					label={BUTTON[step]}
					disabled={step === 'waiting' || step === 'switching'}
					onclick={press}
				/>
			</div>
		{/snippet}
	</Dialog>
{/if}
