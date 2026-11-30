<script lang="ts">
	// A day's changes in What's New (#363, #399): each kind under its heading with a rule, the way Discord's changelog
	// sets its sections (Justin's screenshot, 2026-11-26), Features, then Fixes (Justin, 2026-11-27), then on next.app
	// the housekeeping, the work nobody sees, said in plain words (Justin, 2026-11-29) under Cleanup (Justin,
	// 2026-11-30). Each bullet sits in a column as wide
	// as its heading's icon, centred on the first line, so the icons, the bullets and the words line up. Every line of a
	// release looks the same (Justin, 2026-11-27): what is new to this person is told once, at the top of What's New,
	// never line by line. The bullets wear their kind's colour,
	// light (Justin, 2026-11-27): green for a feature, blue for a fix, the theme's success and info, and purple for
	// a cleanup, its purple label colour (KIND_COLORS), apart from the grey of the Sources.
	// A release on dev tells each feature or fix under a short bold title in the dark text, with its highlights on those
	// bullets under it (Justin, 2026-11-28; highlights.ts); the title starts where the heading's icon does. On next.app's
	// every change, Sources ends the list (Justin, 2026-11-30: bullet points, not pills): each ticket, pull request and
	// chat the work came from, the whole line a link on the base component, on a light grey bullet.
	import { Component } from '@layerd/ui';
	import type { HistoryChangeType, HistorySourceType } from './history.utils';
	import { KIND_COLORS } from './releases.constants';
	import type { ChangeKindType } from './releases.utils';

	let {
		changes,
		sources = []
	}: {
		changes: HistoryChangeType[];
		/** The links the list ends with, under Sources; none leaves the heading out. */
		sources?: HistorySourceType[];
	} = $props();

	const SECTIONS: { kind: ChangeKindType; label: string; icon: string; tone: string }[] = [
		{
			kind: 'feature',
			label: 'Features',
			icon: 'icon-[mdi--star-four-points-outline]',
			tone: 'text-success-600 after:bg-success/60'
		},
		{
			kind: 'fix',
			label: 'Fixes',
			icon: 'icon-[mdi--wrench-outline]',
			tone: 'text-label-sky-600 after:bg-label-sky/60'
		},
		{
			kind: 'housekeeping',
			label: 'Cleanup',
			icon: 'icon-[mdi--broom]',
			tone: 'text-label-purple-600 after:bg-label-purple/60'
		}
	];

	const sections = $derived(
		SECTIONS.map((section) => ({
			...section,
			changes: changes.filter((change) => change.kind === section.kind)
		})).filter((section) => section.changes.length > 0)
	);
</script>

<!-- A bullet in a column as wide as the heading's icon, centred on the first line, in a light colour: its kind's. -->
{#snippet bullet(tone: string)}
	<span
		class="flex h-[1lh] w-4 shrink-0 items-center justify-center"
		aria-hidden="true"><span class="size-1.5 rounded-full {tone}"></span></span
	>
{/snippet}

<!-- A heading with its icon and a rule to the right, in its tone. -->
{#snippet heading(label: string, icon: string, tone: string)}
	<h3
		class="mt-4 flex items-center gap-3 text-xs font-bold tracking-wide uppercase after:h-0.5 after:flex-1 after:rounded-full first:mt-1 {tone}"
	>
		<span
			class="{icon} size-4 shrink-0"
			aria-hidden="true"
		></span>{label}
	</h3>
{/snippet}

{#each sections as section (section.kind)}
	{@render heading(section.label, section.icon, section.tone)}
	<ul
		class="mt-2.5 {section.changes.some((change) => change.points) ? 'space-y-4' : 'space-y-2.5'}"
	>
		{#each section.changes as change (change.text)}
			<li class="text-[15px] leading-snug text-base-600">
				{#if change.points}
					<p class="font-bold text-secondary">{change.text}</p>
					<ul class="mt-1.5 space-y-1.5">
						{#each change.points as point (point)}
							<li class="flex gap-3">
								{@render bullet(KIND_COLORS[section.kind].bullet)}
								<span class="min-w-0 flex-1">{point}</span>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="flex gap-3">
						{@render bullet(KIND_COLORS[section.kind].bullet)}
						<span class="min-w-0 flex-1">{change.text}</span>
					</p>
				{/if}
				{#if change.pictures?.length}
					<div class="mt-2 grid gap-2 pl-7">
						{#each change.pictures as picture (picture)}
							<img
								class="w-full rounded-xl border border-neutral-300"
								src={picture}
								alt="Before and after: {change.text}"
								loading="lazy"
							/>
						{/each}
					</div>
				{/if}
			</li>
		{/each}
	</ul>
{/each}

{#if sources.length > 0}
	{@render heading(
		'Sources',
		'icon-[mdi--link-variant]',
		'text-secondary-400 after:bg-secondary/20'
	)}
	<ul class="mt-2.5 space-y-2.5">
		{#each sources as source (source.url)}
			<li class="text-[15px] leading-snug">
				<Component
					tag="a"
					href={source.url}
					target="_blank"
					rel="noopener noreferrer"
					class="group flex gap-3 font-semibold text-secondary"
				>
					{@render bullet('bg-secondary-300')}
					<span
						class="min-w-0 flex-1 underline decoration-secondary/30 underline-offset-2 group-hover:decoration-secondary"
						>{source.label}</span
					>
				</Component>
			</li>
		{/each}
	</ul>
{/if}
