<script lang="ts">
	import { Button, Component, Cq, mq } from '@layerd/ui';

	// The box's content width (its padding is outside it, as a container query measures): pick one to watch the box's classes and its Cq change at the same lines (`@md:` is 28rem).
	const WIDTHS = ['20rem', '28rem', '32rem', '42rem', '100%'] as const;
	let width: (typeof WIDTHS)[number] = $state('20rem');

	const cq = new Cq();

	const cell = 'rounded-lg p-3 ring-1 ring-current/20';
</script>

<!--
	Three ways to re-arrange one piece's layout snippets (#709, #711). Each piece is the same three snippets, `left`,
	`center` and `right`, side by side on a wide screen or box and stacked on a narrow one.
-->
<div class="grid gap-10">
	<h1 class="text-2xl font-bold">Layout at screen and box sizes</h1>

	<section class="grid gap-3">
		<h2 class="text-lg font-semibold">Screen size: <code>md:</code> classes</h2>
		<p>
			Stacked below 768 px of screen, side by side from there. Now: <code>mq.{mq.bucket}</code>.
		</p>
		<Component
			class="gap-3 max-md:grid-cols-1"
			snippets={{
				left: { class: `${cell} max-md:col-auto max-md:row-auto` },
				center: { class: `${cell} max-md:col-auto max-md:row-auto` },
				right: { class: `${cell} max-md:col-auto max-md:row-auto` }
			}}
		>
			{#snippet left()}Left{/snippet}
			{#snippet center()}Center{/snippet}
			{#snippet right()}Right{/snippet}
		</Component>
	</section>

	<section class="grid gap-3">
		<h2 class="text-lg font-semibold">
			Box size: <code>@md:</code> classes and the <code>Cq</code> helper
		</h2>
		<div class="flex flex-wrap gap-2">
			{#each WIDTHS as option (option)}
				<Button
					sm
					color={option === width ? 'primary' : 'neutral'}
					appearance={option === width ? 'heavy' : 'lite'}
					label={option}
					onclick={() => (width = option)}
				/>
			{/each}
		</div>
		<p>
			Box {Math.round(cq.width)} px: <code>cq.{cq.bucket}</code>. Both pieces below stack under
			28rem.
		</p>

		<div
			class="@container box-content grid max-w-[calc(100%-2rem)] gap-6 rounded-xl p-4 ring-1 ring-current/30"
			style:width
			{@attach cq.container}
		>
			<div class="grid gap-2">
				<strong>Classes: <code>@max-md:</code></strong>
				<Component
					class="gap-3 @max-md:grid-cols-1"
					snippets={{
						left: { class: `${cell} @max-md:col-auto @max-md:row-auto` },
						center: { class: `${cell} @max-md:col-auto @max-md:row-auto` },
						right: { class: `${cell} @max-md:col-auto @max-md:row-auto` }
					}}
				>
					{#snippet left()}Left{/snippet}
					{#snippet center()}Center{/snippet}
					{#snippet right()}Right{/snippet}
				</Component>
			</div>

			<div class="grid gap-2">
				<strong>Helper: <code>{'{#if cq.sm}'}</code> swaps the tree</strong>
				{#if cq.sm}
					<Component
						class="gap-3"
						snippets={{ top: { class: cell }, center: { class: cell }, bottom: { class: cell } }}
					>
						{#snippet top()}Left{/snippet}
						{#snippet center()}Center{/snippet}
						{#snippet bottom()}Right{/snippet}
					</Component>
				{:else}
					<Component
						class="gap-3"
						snippets={{ left: { class: cell }, center: { class: cell }, right: { class: cell } }}
					>
						{#snippet left()}Left{/snippet}
						{#snippet center()}Center{/snippet}
						{#snippet right()}Right{/snippet}
					</Component>
				{/if}
			</div>
		</div>
	</section>
</div>
