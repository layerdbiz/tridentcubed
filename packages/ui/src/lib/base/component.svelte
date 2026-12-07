<script
	lang="ts"
	module
>
	import { createAttachmentKey } from 'svelte/attachments';

	// Where the light path hands a watched element to its watch: an attachment on the element, as the full path's.
	const TRACK = createAttachmentKey();
</script>

<script lang="ts">
	// The base component (ADR 0001): every library component starts from it (Justin, 2026-11-26), and it turns the
	// styling props into theme classes. A component that asks for no layout and none of the base props (debug, scroll,
	// persist, total, a bound value) takes the light path: it is drawn straight from here, the same element with the
	// same attributes and content Root would give it, so a piece that repeats in every list row costs little more than
	// a plain element. `observe` takes it too (#563, Justin, 2026-11-30): the element is watched as on the full path,
	// handed to a `component` snippet as `observe` and marked `active` while in view, without Root and the debug and
	// scroll watchers the full path builds beside it. Anything else takes the full path, `rooted.svelte`, where Root lays
	// it out and the base props work.
	import {
		isLightRequest,
		isQuickRequest,
		mergeStyles,
		normalizeComponentTag,
		pickItemSources,
		toQuickLayout,
		ObserveTrackClass,
		toLightRootProps,
		toPlainProps,
		type ComponentProps,
		type ComponentRenderProps
	} from '@layerd/ui';
	import type { Snippet } from 'svelte';
	import Rooted from './rooted.svelte';

	let { value = $bindable(), checked = $bindable(false), ...props }: ComponentProps = $props();

	// What was handed, read once into a plain object: the light path asks of it twice, and reading the props proxies
	// again cost more than drawing the element in a long list (#381, measured). The full path takes the props as
	// they came.
	const handed = $derived(toPlainProps(props));
	const isLight = $derived(isLightRequest(handed));
	// The quick path (#681): layout snippets and nothing else of Root's, placed without Root.
	const quick = $derived.by(() => {
		if (isLight || !isQuickRequest(handed)) return undefined;
		const sources = pickItemSources(handed);
		if (!Object.keys(sources).length) return undefined;
		const tag = String(normalizeComponentTag(handed.tag as ComponentProps['tag']));
		const layout = toQuickLayout(sources, handed.mode, tag);
		const element = toLightRootProps(handed);
		return {
			tag,
			items: layout.items,
			props: {
				...element,
				class: `${layout.className} ${element.class}`.trim(),
				style: mergeStyles(element.style as string | undefined, layout.style)
			}
		};
	});
	// The light path's watch, only for a piece that asks for one, made again only when `observe` itself changes.
	const watching = $derived(
		isLight && props.observe ? new ObserveTrackClass(props.observe) : undefined
	);

	/** The element's props on the light path, with the watch's attachment and `active` while in view, as Root gives. */
	function toLightProps(): ComponentRenderProps {
		const element = toLightRootProps(handed);
		if (!watching) return element;
		const isActive = watching.observe.isIntersecting;
		return {
			...element,
			[TRACK]: watching.track,
			class: isActive ? `${element.class} active`.trim() : element.class
		};
	}

	// On the full path a drawn element's input and change go to the bound value, in place of any the caller gave;
	// the light path keeps that, so the two behave alike.
	function ignore(): void {}
</script>

{#snippet content(text: string = 'Component')}
	{#if handed.children}
		{@render (handed.children as Snippet)()}
	{:else if handed.label !== undefined && handed.label !== null && handed.label !== ''}
		{handed.label}
	{:else}
		{text}
	{/if}
{/snippet}

{#snippet layout()}
	{#if handed.children}
		{@render (handed.children as Snippet)()}
	{:else if handed.label}
		{handed.label}
	{/if}
{/snippet}

{#if isLight && handed.component}
	{@render (handed.component as NonNullable<ComponentProps['component']>)({
		props: toLightProps(),
		layout,
		content,
		observe: watching?.observe
	})}
{:else if isLight}
	<svelte:element
		this={normalizeComponentTag(handed.tag as ComponentProps['tag'])}
		{...toLightProps()}
		oninput={ignore}
		onchange={ignore}
	>
		{@render layout()}
	</svelte:element>
{:else if quick}
	<svelte:element
		this={quick.tag}
		{...quick.props}
		oninput={ignore}
		onchange={ignore}
	>
		{#each quick.items as item (item.key)}
			<svelte:element
				this={item.tag}
				class={item.className}
				style={item.style}
			>
				{#if item.snippet}
					{@render item.snippet()}
				{:else}
					{item.value}
				{/if}
			</svelte:element>
		{/each}
	</svelte:element>
{:else}
	<Rooted
		{...props}
		bind:value
		bind:checked
	/>
{/if}
