<!-- What a library component is handed so that it shows what it does (#584; Justin, 2026-12-02: "I want to see exactly
     what the component does"). Most components draw from their own name and the Props panel. The ones here need
     more than a panel can type: a list, rows, something put inside them, or room to stand in. Each gets a small
     made-up example, the way a page that uses it would hand it one. Every name and number is made up; play is public.
     A component with no entry here is drawn as it comes. -->
<script
	module
	lang="ts"
>
	import { Item, type PickOptionType } from '@layerd/ui';

	export type ExampleType = {
		/** The props it starts with; the Props panel's own are laid over them. */
		props: Record<string, unknown>;
		/** Classes for the box it is drawn in, when it needs room to show. */
		box: string;
		/** True for one that takes the whole width of the place it is put in: a bar, a table, a row of slides. */
		isWide: boolean;
		/** A piece that only shows as part of another is drawn as that one: the other's place in the library. */
		within: string;
		/** True for one made to cover the whole screen: it is given the whole frame, with nothing around it. */
		isFull: boolean;
	};

	const JOBS = [
		{ job: 'Dock crane check', place: 'Pier 4, Northgate', hours: 12.5 },
		{ job: 'Warehouse roof survey', place: 'Lot B, Eastfield', hours: 6 },
		{ job: 'Tank wall scan', place: 'Yard 7, Millbrook', hours: 21 },
		{ job: 'Bridge joint review', place: 'Span 2, Riverside', hours: 9.25 }
	];

	const CREW = [
		{ id: 'ana', name: 'Ana Reyes' },
		{ id: 'ben', name: 'Ben Okafor' },
		{ id: 'cho', name: 'Cho Tanaka' },
		{ id: 'dee', name: 'Dee Marsh' },
		{ id: 'eli', name: 'Eli Novak' },
		{ id: 'fay', name: 'Fay Lindqvist' }
	];

	const EXAMPLES: Record<string, (story: string) => Partial<ExampleType>> = {
		'atoms/badge': () => ({ props: { count: 3 } }),
		// An icon to show, and a second one where a story lays the button out with one at each end.
		'atoms/button': (story) => ({
			props: {
				icon: 'icon-[mdi--star-outline]',
				...(story === 'variant' ? { iconEnd: 'icon-[mdi--chevron-right]' } : {})
			}
		}),
		'atoms/forms/input': () => ({ box: 'w-64' }),
		'atoms/forms/radio': () => ({
			props: {
				label: 'How often',
				options: ['Daily', 'Weekly', 'Monthly'],
				value: 'Weekly',
				option: pick,
				class: 'inline-flex gap-1 rounded-full bg-base-200-800 p-1'
			}
		}),
		'atoms/forms/select': () => ({
			props: {
				label: 'Crew',
				value: 'north',
				options: [
					{ value: 'north', label: 'North crew' },
					{ value: 'east', label: 'East crew' },
					{ value: 'night', label: 'Night crew' }
				],
				onadd: undefined,
				onedit: undefined
			},
			box: 'w-64'
		}),
		'atoms/glow': () => ({
			props: { children: glowing, class: 'grid h-40 w-64 place-items-center rounded-box p-6' }
		}),
		'atoms/indicator': () => ({ within: 'atoms/nav' }),
		'atoms/nav': () => ({ props: { children: links }, isWide: true }),
		'atoms/progress-bar': () => ({ props: { value: 60, label: 'Report' }, box: 'w-64' }),
		'atoms/scroller': () => ({
			props: {
				fade: 'y',
				children: rows,
				class: 'h-48 w-64 rounded-box border border-base-200-800'
			}
		}),
		'atoms/table': () => ({
			props: {
				columns: [
					{ key: 'job', label: 'Job' },
					{ key: 'place', label: 'Place' },
					{ key: 'hours', label: 'Hours', align: 'right', type: 'number' }
				],
				data: JOBS
			},
			box: 'max-w-2xl',
			isWide: true
		}),
		'atoms/tabs': () => ({
			props: {
				label: 'View',
				options: ['List', 'Board', 'Map'],
				value: 'List',
				option: pick,
				class: 'inline-flex gap-1 rounded-full bg-base-200-800 p-1'
			}
		}),
		'molecules/chart/controls': () => ({
			props: {
				config: {
					orientation: 'vertical',
					layout: 'node',
					type: 'rounded',
					sweep: 'none',
					curve: null,
					radius: 60
				}
			},
			// It pins itself to the top of the chart it belongs to, so it is given a box to pin to.
			box: 'relative h-72',
			isWide: true
		}),
		'molecules/chart/line': () => ({ isWide: true }),
		'molecules/chart/tree': () => ({
			props: {
				data: [
					{ id: 'Harbor Jobs', name: 'Harbor Jobs', parent: '' },
					{ id: 'Field', name: 'Field', parent: 'Harbor Jobs' },
					{ id: 'Office', name: 'Office', parent: 'Harbor Jobs' },
					{ id: 'North crew', name: 'North crew', parent: 'Field' },
					{ id: 'East crew', name: 'East crew', parent: 'Field' },
					{ id: 'Reports', name: 'Reports', parent: 'Office' }
				]
			},
			box: 'h-96',
			isWide: true
		}),
		'molecules/dialog': () => ({ props: { label: 'Change status', children: asking } }),
		'molecules/grid': () => ({
			props: { items: '3x2', gap: '0.5rem', children: cells, class: 'h-56 w-80' }
		}),
		'molecules/grid/item': () => ({ within: 'molecules/grid' }),
		'molecules/menu': () => ({
			props: {
				label: 'Sort by',
				value: 'new',
				options: [
					{ id: 'new', label: 'Newest first', icon: 'icon-[mdi--sort-clock-descending-outline]' },
					{ id: 'old', label: 'Oldest first', icon: 'icon-[mdi--sort-clock-ascending-outline]' },
					{ id: 'name', label: 'By name', icon: 'icon-[mdi--sort-alphabetical-ascending]' }
				],
				button: { label: 'Sort by', lite: true, iconEnd: 'icon-[mdi--chevron-down]' },
				// Left out, so the list is the plain one: with them it grows an Add new row and a pencil on each choice.
				onadd: undefined,
				onedit: undefined
			}
		}),
		'molecules/slider': () => ({ props: { show: 2, children: slides }, isWide: true }),
		'molecules/stack': () => ({ props: { items: CREW } }),
		'molecules/toast': () => ({ props: { text: 'Report saved' } }),
		'organisms/globe': () => ({
			props: {
				startLocationId: '1',
				data: {
					locations: [
						{ id: '1', location: 'Northgate', lat: 29.7, lng: -95.3 },
						{ id: '2', location: 'Eastfield', lat: 51.9, lng: 4.4 },
						{ id: '3', location: 'Millbrook', lat: 1.3, lng: 103.8 }
					]
				}
			},
			box: 'relative h-svh overflow-hidden',
			isWide: true,
			isFull: true
		}),
		'organisms/header': () => ({ props: { children: bar }, isWide: true }),
		'organisms/page': () => ({ props: { children: sheet, class: 'p-6' }, box: 'w-72' })
	};

	export function toExample(slug: string, story = 'main'): ExampleType {
		return {
			props: {},
			box: '',
			isWide: false,
			within: '',
			isFull: false,
			...EXAMPLES[slug]?.(story)
		};
	}
</script>

<!-- One choice of a row of them (Radio, Tabs): a button that wears what the component hands it. -->
{#snippet pick(option: PickOptionType<string>)}
	<button
		{...option.props}
		type="button"
		class="h-8 rounded-full border-0 px-3 text-sm font-semibold transition {option.isOn
			? 'bg-surface shadow-sm'
			: 'bg-transparent text-base-500-400'}">{option.value}</button
	>
{/snippet}

{#snippet glowing()}
	<b>Glow</b>
{/snippet}

{#snippet links()}
	<a href="#jobs">Jobs</a>
	<a href="#crews">Crews</a>
	<a href="#reports">Reports</a>
{/snippet}

{#snippet rows()}
	<ul class="m-0 list-none p-0">
		{#each [...JOBS, ...JOBS, ...JOBS] as row, index (index)}
			<li class="border-b border-base-200-800 px-3 py-2 text-sm">{row.job}</li>
		{/each}
	</ul>
{/snippet}

{#snippet asking()}
	<div class="grid gap-2 p-5">
		<b>Change status</b>
		<p class="m-0 text-sm text-base-500-400">Mark Dock crane check as done?</p>
	</div>
{/snippet}

{#snippet cells()}
	{#each ['A1', 'B1', 'C1', 'A2', 'B2:C2'] as range (range)}
		<Item
			{range}
			class="grid place-items-center rounded-lg bg-base-200-800 text-sm font-semibold">{range}</Item
		>
	{/each}
{/snippet}

{#snippet slides()}
	{#each JOBS as row (row.job)}
		<div class="embla__slide basis-1/2 ps-3">
			<div class="grid h-28 place-items-center rounded-box bg-base-200-800 text-sm font-semibold">
				{row.job}
			</div>
		</div>
	{/each}
{/snippet}

{#snippet bar()}
	<div class="flex items-center justify-between gap-4">
		<b>Harbor Jobs</b>
		<span class="flex gap-4 text-sm">
			<a href="#jobs">Jobs</a>
			<a href="#crews">Crews</a>
			<a href="#reports">Reports</a>
		</span>
	</div>
{/snippet}

{#snippet sheet()}
	<div class="grid gap-2">
		<b>Dock crane check</b>
		<p class="m-0 text-sm">Pier 4, Northgate</p>
	</div>
{/snippet}
