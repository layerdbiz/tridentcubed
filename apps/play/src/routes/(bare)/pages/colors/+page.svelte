<!-- Colors (#584): the UI library's colour system, as his Storybook's first page showed it. Every swatch reads the
     theme's own CSS variables, so the Theme and Colour theme controls change them live. -->
<script lang="ts">
	import { Component } from '@layerd/ui';

	// Each step is written out in full: the theme only ships the colours it finds named in the code.
	const SCALES = [
		{
			name: 'base',
			about: 'Backgrounds, text and lines.',
			steps: [
				'bg-base-50',
				'bg-base-100',
				'bg-base-200',
				'bg-base-300',
				'bg-base-400',
				'bg-base-500',
				'bg-base-600',
				'bg-base-700',
				'bg-base-800',
				'bg-base-900',
				'bg-base-950'
			]
		},
		{
			name: 'neutral',
			about: 'Quiet greys.',
			steps: [
				'bg-neutral-50',
				'bg-neutral-100',
				'bg-neutral-200',
				'bg-neutral-300',
				'bg-neutral-400',
				'bg-neutral-500',
				'bg-neutral-600',
				'bg-neutral-700',
				'bg-neutral-800',
				'bg-neutral-900',
				'bg-neutral-950'
			]
		},
		{
			name: 'primary',
			about: 'The main brand colour.',
			steps: [
				'bg-primary-50',
				'bg-primary-100',
				'bg-primary-200',
				'bg-primary-300',
				'bg-primary-400',
				'bg-primary-500',
				'bg-primary-600',
				'bg-primary-700',
				'bg-primary-800',
				'bg-primary-900',
				'bg-primary-950'
			]
		},
		{
			name: 'secondary',
			about: 'The second brand colour.',
			steps: [
				'bg-secondary-50',
				'bg-secondary-100',
				'bg-secondary-200',
				'bg-secondary-300',
				'bg-secondary-400',
				'bg-secondary-500',
				'bg-secondary-600',
				'bg-secondary-700',
				'bg-secondary-800',
				'bg-secondary-900',
				'bg-secondary-950'
			]
		},
		{
			name: 'accent',
			about: 'A highlight, used sparingly.',
			steps: [
				'bg-accent-50',
				'bg-accent-100',
				'bg-accent-200',
				'bg-accent-300',
				'bg-accent-400',
				'bg-accent-500',
				'bg-accent-600',
				'bg-accent-700',
				'bg-accent-800',
				'bg-accent-900',
				'bg-accent-950'
			]
		},
		{
			name: 'info',
			about: 'Something to know.',
			steps: [
				'bg-info-50',
				'bg-info-100',
				'bg-info-200',
				'bg-info-300',
				'bg-info-400',
				'bg-info-500',
				'bg-info-600',
				'bg-info-700',
				'bg-info-800',
				'bg-info-900',
				'bg-info-950'
			]
		},
		{
			name: 'success',
			about: 'It worked.',
			steps: [
				'bg-success-50',
				'bg-success-100',
				'bg-success-200',
				'bg-success-300',
				'bg-success-400',
				'bg-success-500',
				'bg-success-600',
				'bg-success-700',
				'bg-success-800',
				'bg-success-900',
				'bg-success-950'
			]
		},
		{
			name: 'warning',
			about: 'Take care.',
			steps: [
				'bg-warning-50',
				'bg-warning-100',
				'bg-warning-200',
				'bg-warning-300',
				'bg-warning-400',
				'bg-warning-500',
				'bg-warning-600',
				'bg-warning-700',
				'bg-warning-800',
				'bg-warning-900',
				'bg-warning-950'
			]
		},
		{
			name: 'danger',
			about: 'A problem, or a step that deletes.',
			steps: [
				'bg-danger-50',
				'bg-danger-100',
				'bg-danger-200',
				'bg-danger-300',
				'bg-danger-400',
				'bg-danger-500',
				'bg-danger-600',
				'bg-danger-700',
				'bg-danger-800',
				'bg-danger-900',
				'bg-danger-950'
			]
		}
	];

	const PAIRS = [
		{ name: 'Text on surface', value: 'bg-base-950-50' },
		{ name: 'Surface', value: 'bg-base-50-950' },
		{ name: 'Border', value: 'bg-base-200-800' },
		{ name: 'Muted', value: 'bg-base-500-400' },
		{ name: 'Primary', value: 'bg-primary-600-400' },
		{ name: 'Primary hover', value: 'bg-primary-700-300' }
	];
</script>

<svelte:head>
	<title>Colors · Playground</title>
</svelte:head>

<Component
	tag="main"
	class="theme-base min-h-svh overflow-x-clip px-5 pt-20 pb-16"
>
	<div class="mx-auto grid max-w-[1000px] gap-10">
		<article class="prose max-w-[68ch]">
			<h1>Colors</h1>
			<p class="lead">
				Set one colour and the theme makes the rest: eleven steps from light to dark for each, and
				pairs that switch by themselves between light and dark.
			</p>
			<p>
				Use the Controls to see them change: Theme for light and dark, Colour theme for Dracula,
				Retro, Corporate and Cyberpunk.
			</p>
		</article>

		<section class="grid gap-5">
			<h2 class="m-0 text-xl font-bold">Theme colours</h2>
			{#each SCALES as scale (scale.name)}
				<div class="grid gap-1.5">
					<div class="flex flex-wrap items-baseline gap-x-3">
						<b class="capitalize">{scale.name}</b>
						<span class="text-sm text-base-500-400">{scale.about}</span>
					</div>
					<div class="grid grid-cols-11 overflow-hidden rounded-box border border-base-200-800">
						{#each scale.steps as step (step)}
							<div
								class="grid h-14 place-items-end {step}"
								title={step}
							>
								<span
									class="w-full bg-surface/80 py-0.5 text-center text-[10px] tabular-nums max-sm:hidden"
									>{step.split('-').at(-1)}</span
								>
							</div>
						{/each}
					</div>
				</div>
			{/each}
		</section>

		<section class="grid gap-4">
			<div>
				<h2 class="m-0 text-xl font-bold">Light and dark pairs</h2>
				<p class="m-0 text-sm text-base-500-400">
					One name, two colours: each picks its light or dark step from the page's colour scheme.
				</p>
			</div>
			<div class="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
				{#each PAIRS as pair (pair.name)}
					<div class="overflow-hidden rounded-box border border-base-200-800">
						<div class="h-16 {pair.value}"></div>
						<div class="px-3 py-2 text-sm">
							<b class="block">{pair.name}</b>
							<code class="text-[11px] text-base-500-400">{pair.value}</code>
						</div>
					</div>
				{/each}
			</div>
		</section>

		<article class="prose max-w-[68ch]">
			<h2>Using them</h2>
			<p>
				In a component, set the look from outside with its <code>color</code> and
				<code>appearance</code> props. In markup, use the theme's classes, such as
				<code>bg-base-50-950</code>, <code>text-base-950-50</code> and
				<code>border-base-200-800</code>. Never name a palette colour.
			</p>
		</article>
	</div>
</Component>
