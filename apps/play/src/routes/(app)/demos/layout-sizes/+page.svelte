<script lang="ts">
	import { Component, Cq, mq, type CqBucketType, type MqBucketType } from '@layerd/ui';

	// Open it on the Screens view's Custom screen and drag its edges: the screen's width moves MQ, and the box below,
	// which always takes the full width, moves CQ. Each band is coloured twice, by the helper (the band) and by
	// Tailwind's classes (its cells), so a band and its cells always show the same colour.
	const cq = new Cq();

	// One colour per Bucket, the same ladder for both.
	const COLOURS = {
		sm: 'bg-label-rose',
		md: 'bg-label-amber',
		lg: 'bg-label-emerald',
		xl: 'bg-label-sky',
		xxl: 'bg-label-violet'
	} as const satisfies Record<MqBucketType & CqBucketType, string>;

	// The same colours by class, written out whole so Tailwind builds them.
	const SCREEN_CELL =
		'rounded-lg p-3 ring-2 ring-white/80 max-md:bg-label-rose md:bg-label-amber lg:bg-label-emerald xl:bg-label-sky 2xl:bg-label-violet max-md:col-auto max-md:row-auto';
	const BOX_CELL =
		'rounded-lg p-3 ring-2 ring-white/80 @max-md:bg-label-rose @md:bg-label-amber @lg:bg-label-emerald @xl:bg-label-sky @2xl:bg-label-violet @max-md:col-auto @max-md:row-auto';
</script>

<!--
	Two ways to re-arrange one piece's layout snippets (#709, #711, #713): classes (`md:` for the screen, `@md:` for a
	box) and the helpers (`mq`, `Cq`). Each piece is the same three snippets, side by side when there is room and
	stacked when there is not: below md (768 px) for the screen, below @md (28rem) for the box.
-->
<div class="grid gap-8">
	<h1 class="text-2xl font-bold">Layout at screen and box sizes</h1>

	<section class="grid gap-3 rounded-2xl p-4 text-white {COLOURS[mq.bucket]}">
		<h2 class="text-lg font-semibold">Screen: <code>mq.{mq.bucket}</code></h2>
		<p>The band's colour comes from <code>mq</code>, the cells' from <code>md:</code> classes.</p>
		<Component
			class="gap-3 max-md:grid-cols-1"
			snippets={{
				left: { class: SCREEN_CELL },
				center: { class: SCREEN_CELL },
				right: { class: SCREEN_CELL }
			}}
		>
			{#snippet left()}Left{/snippet}
			{#snippet center()}Center{/snippet}
			{#snippet right()}Right{/snippet}
		</Component>
	</section>

	<section
		class="@container grid w-full gap-3 rounded-2xl p-4 text-white {COLOURS[cq.bucket]}"
		{@attach cq.container}
	>
		<h2 class="text-lg font-semibold">
			Box: <code>cq.{cq.bucket}</code>, {Math.round(cq.width)} px
		</h2>
		<p>The band's colour comes from <code>Cq</code>, the cells' from <code>@md:</code> classes.</p>
		<Component
			class="gap-3 @max-md:grid-cols-1"
			snippets={{
				left: { class: BOX_CELL },
				center: { class: BOX_CELL },
				right: { class: BOX_CELL }
			}}
		>
			{#snippet left()}Left{/snippet}
			{#snippet center()}Center{/snippet}
			{#snippet right()}Right{/snippet}
		</Component>
	</section>
</div>
