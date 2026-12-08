<script lang="ts">
	import { Component } from '@layerd/ui';

	// Words that arrive later: the name shows until they come, and comes back when they go.
	let hasWords = $state(false);
</script>

<!--
	An empty layout snippet writes its own name in its cell (#693), so a piece can be tried before it has words.
	Each row draws the same piece twice: snippets alone take the fast path; any grid prop (here `gap`) takes the full one.
	Both columns must read the same.
-->
<main class="mx-auto grid max-w-3xl gap-6 p-6">
	<h1 class="text-2xl font-bold">Empty snippets show their names</h1>

	<div class="grid grid-cols-[10rem_1fr_1fr] items-center gap-3">
		<span></span>
		<strong>Fast path</strong>
		<strong>Full path</strong>

		<span>One empty snippet</span>
		<Component tag="button">
			{#snippet center()}{/snippet}
		</Component>
		<Component
			tag="button"
			gap="0px"
		>
			{#snippet center()}{/snippet}
		</Component>

		<span>Three empty snippets</span>
		<Component tag="button">
			{#snippet left()}{/snippet}
			{#snippet center()}{/snippet}
			{#snippet right()}{/snippet}
		</Component>
		<Component
			tag="button"
			gap="0px"
		>
			{#snippet left()}{/snippet}
			{#snippet center()}{/snippet}
			{#snippet right()}{/snippet}
		</Component>

		<span>One filled, one empty</span>
		<Component tag="button">
			{#snippet left()}★{/snippet}
			{#snippet center()}{/snippet}
		</Component>
		<Component
			tag="button"
			gap="0px"
		>
			{#snippet left()}★{/snippet}
			{#snippet center()}{/snippet}
		</Component>

		<span>
			Words arrive later
			<button
				type="button"
				class="underline"
				onclick={() => (hasWords = !hasWords)}>{hasWords ? 'Take words away' : 'Add words'}</button
			>
		</span>
		<Component tag="button">
			{#snippet center()}{#if hasWords}Save{/if}{/snippet}
		</Component>
		<Component
			tag="button"
			gap="0px"
		>
			{#snippet center()}{#if hasWords}Save{/if}{/snippet}
		</Component>

		<span>Places with a modifier</span>
		<Component tag="button">
			{#snippet leftCC()}{/snippet}
		</Component>
		<Component
			tag="button"
			gap="0px"
		>
			{#snippet leftCC()}{/snippet}
		</Component>

		<span>A corner</span>
		<Component tag="button">
			{#snippet tl()}{/snippet}
		</Component>
		<Component
			tag="button"
			gap="0px"
		>
			{#snippet tl()}{/snippet}
		</Component>

		<span>A range</span>
		<Component tag="button">
			{#snippet a1c3()}{/snippet}
		</Component>
		<Component
			tag="button"
			gap="0px"
		>
			{#snippet a1c3()}{/snippet}
		</Component>

		<span>Words as a value</span>
		<Component
			tag="button"
			center="Save"
		/>
		<Component
			tag="button"
			gap="0px"
			center="Save"
		/>

		<span>Only spaces as a value</span>
		<Component
			tag="button"
			center=" "
		/>
		<Component
			tag="button"
			gap="0px"
			center=" "
		/>

		<span>An empty value</span>
		<Component
			tag="button"
			center=""
		/>
		<Component
			tag="button"
			gap="0px"
			center=""
		/>
	</div>

	<h2 class="text-xl font-bold">With the debug grid</h2>
	<Component
		tag="button"
		debug
	>
		{#snippet left()}★{/snippet}
		{#snippet center()}{/snippet}
		{#snippet right()}{/snippet}
	</Component>
</main>

<style>
	main :global(button:not(.underline)) {
		padding-block: 0.5rem;
		border: 1px solid var(--color-neutral-400, #999);
		border-radius: 0.5rem;
		padding-inline: 0.75rem;
	}
</style>
