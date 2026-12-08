<script lang="ts">
	import { browser } from '$app/env';
	import { createAttachmentKey, type Attachment } from 'svelte/attachments';
	import {
		createComponentWithStyles,
		persist as persistUtility,
		resolvePersistConfig,
		createTotalIndexes,
		type ComponentProps,
		type ComponentRenderProps,
		type ComponentRenderArgs,
		type ComponentRootArgs,
		Debug,
		DebugClass,
		getRootGrid,
		normalizeComponentTag,
		normalizeDebugValue,
		ObserveClass,
		pickItemSources,
		toObserveOptions,
		Root,
		ScrollClass
	} from '@layerd/ui';
	import {
		attachPersistTarget,
		type PersistContext,
		type PersistInput
	} from './helpers/persist/persist.svelte.ts';

	// Constants
	const COMPONENT_DEFAULT_TEXT = 'Component';
	const trackAttachmentKey = createAttachmentKey();

	let {
		label = undefined,
		children = undefined,
		class: componentClass = undefined,
		component = undefined,
		debug = false,
		observe = false,
		persist = false,
		persistContext = undefined,
		persistGetValue = undefined,
		persistSetValue = undefined,
		scroll = false,
		value = $bindable(),
		checked = $bindable(false),
		snippets = {},
		tag = 'div',
		total = undefined,
		...props
	}: ComponentProps = $props();

	// Component derived values
	const normalizedTag = $derived(normalizeComponentTag(tag));
	const componentChildren = $derived(children || props.children);
	const componentLabel = $derived(label ?? props.label);
	const resolvedDebug = $derived(normalizeDebugValue(debug));
	const componentLayoutProps = $derived.by(() => {
		const {
			topLeft,
			top,
			topRight,
			left,
			center,
			right,
			bottomLeft,
			bottom,
			bottomRight,
			a1,
			b1,
			c1,
			a2,
			b2,
			c2,
			a3,
			b3,
			c3,
			row1,
			row2,
			row3,
			col1,
			col2,
			col3,
			topHalf,
			bottomHalf,
			leftHalf,
			rightHalf,
			bg,
			full,
			fg,
			grid,
			rail,
			rails,
			ratio,
			mode,
			items,
			content,
			rows,
			cols,
			gap,
			inset
		} = props;

		return {
			topLeft,
			top,
			topRight,
			left,
			center,
			right,
			bottomLeft,
			bottom,
			bottomRight,
			a1,
			b1,
			c1,
			a2,
			b2,
			c2,
			a3,
			b3,
			c3,
			row1,
			row2,
			row3,
			col1,
			col2,
			col3,
			topHalf,
			bottomHalf,
			leftHalf,
			rightHalf,
			bg,
			full,
			fg,
			grid,
			rail,
			rails,
			ratio,
			mode,
			items,
			content,
			rows,
			cols,
			gap,
			inset
		};
	});
	const componentItemSources = $derived(pickItemSources(componentLayoutProps));
	const componentRootGrid = $derived(
		getRootGrid(componentLayoutProps.grid, componentLayoutProps.rails)
	);
	const isCheckableTag = $derived(
		normalizedTag === 'input' &&
			['checkbox', 'radio'].includes(
				String(props.type ?? '')
					.trim()
					.toLowerCase()
			)
	);
	const componentHasLayoutRuntimeRequest = $derived.by(() => {
		if (Object.keys(componentItemSources).length > 0) {
			return true;
		}

		for (const value of [
			componentLayoutProps.grid,
			componentLayoutProps.rails,
			componentLayoutProps.ratio,
			componentLayoutProps.mode,
			componentLayoutProps.items,
			componentLayoutProps.content,
			componentLayoutProps.rows,
			componentLayoutProps.cols,
			componentLayoutProps.gap
		]) {
			if (String(value ?? '').trim()) {
				return true;
			}
		}

		return false;
	});

	const shouldShowBoxDebug = $derived(
		resolvedDebug.box || (resolvedDebug.auto && !componentHasLayoutRuntimeRequest)
	);

	const componentPropsWithoutRuntime = $derived.by(() => {
		const {
			topLeft: _topLeft,
			top: _top,
			topRight: _topRight,
			left: _left,
			center: _center,
			right: _right,
			bottomLeft: _bottomLeft,
			bottom: _bottom,
			bottomRight: _bottomRight,
			a1: _a1,
			b1: _b1,
			c1: _c1,
			a2: _a2,
			b2: _b2,
			c2: _c2,
			a3: _a3,
			b3: _b3,
			c3: _c3,
			row1: _row1,
			row2: _row2,
			row3: _row3,
			col1: _col1,
			col2: _col2,
			col3: _col3,
			topHalf: _topHalf,
			bottomHalf: _bottomHalf,
			leftHalf: _leftHalf,
			rightHalf: _rightHalf,
			bg: _bg,
			full: _full,
			fg: _fg,
			grid: _grid,
			rail: _rail,
			rails: _rails,
			ratio: _ratio,
			mode: _mode,
			items: _items,
			content: _content,
			rows: _rows,
			cols: _cols,
			gap: _gap,
			inset: _inset,
			...rest
		} = props;

		return rest;
	});

	// Component creation
	const { base: componentBaseProps, classes: componentClasses } = $derived(
		createComponentWithStyles(componentPropsWithoutRuntime, {
			defaults: {},
			componentClass,
			getComponentClasses: () => []
		})
	);

	// Element reference tracking using Svelte's {@attach} - the proper Svelte 5 way!
	let elementRefs = $state<(HTMLElement | null)[]>([]);

	// Create attachment for element tracking per instance
	const createTrackElement =
		(index: number): Attachment =>
		(element: Element) => {
			elementRefs[index] = element as HTMLElement;
			return () => {
				if (elementRefs[index] === element) {
					elementRefs[index] = null;
				}
			};
		};

	// Handle multiplication
	const componentTotals = $derived(createTotalIndexes(total));
	const componentTotal = $derived(componentTotals.length);

	// The helpers each instance asked for, and only those: a piece without debug, observe or scroll makes none.
	const debugInstances = $derived(
		shouldShowBoxDebug
			? Array.from({ length: componentTotal }, (_, i) => new DebugClass(() => elementRefs[i]))
			: []
	);

	const observeInstances = $derived(
		observe
			? Array.from(
					{ length: componentTotal },
					(_, i) => new ObserveClass(() => elementRefs[i], toObserveOptions(observe))
				)
			: []
	);

	const scrollInstances = $derived(
		scroll
			? Array.from({ length: componentTotal }, (_, i) => new ScrollClass(() => elementRefs[i]))
			: []
	);
	let persistAutoSaveSignature = $state<string | null>(null);

	function applyBoundPersistValue(nextValue: unknown): void {
		if (isCheckableTag) {
			checked = Boolean(nextValue);
			return;
		}

		value = nextValue;
	}

	function syncBoundValueFromEvent(event: Event): void {
		const currentTarget = event.currentTarget;
		if (!(currentTarget instanceof Element)) return;

		if (currentTarget instanceof HTMLInputElement) {
			if (currentTarget.type === 'checkbox' || currentTarget.type === 'radio') {
				checked = currentTarget.checked;
				return;
			}

			value = currentTarget.value;
			return;
		}

		if (
			currentTarget instanceof HTMLTextAreaElement ||
			currentTarget instanceof HTMLSelectElement
		) {
			value = currentTarget.value;
		}
	}

	function getBindableRootProps(): Record<string, unknown> {
		if (normalizedTag === 'input') {
			return isCheckableTag ? { checked } : { value };
		}

		if (normalizedTag === 'textarea' || normalizedTag === 'select') {
			return { value };
		}

		// anything else takes a value as an attribute: a submit button's says which was pressed (#697)
		return value === undefined ? {} : { value };
	}

	function getPersistSetValue(): ((value: unknown) => void) | undefined {
		if (!persist) return undefined;

		return persistSetValue ?? applyBoundPersistValue;
	}

	function getPersistGetValue(): (() => unknown) | undefined {
		if (!persist) return undefined;

		return persistGetValue ?? (() => (isCheckableTag ? checked : value));
	}

	function getPersistContext(): PersistContext {
		return {
			...persistContext,
			tag: persistContext?.tag ?? String(normalizedTag),
			type:
				persistContext?.type ??
				String(props.type ?? '')
					.trim()
					.toLowerCase()
		};
	}

	$effect(() => {
		if (!browser || !persist) return;

		const resolvedPersist = resolvePersistConfig(persist, {
			context: getPersistContext()
		});

		if (!resolvedPersist.enabled || !resolvedPersist.automatic) {
			return;
		}

		const persistSignature = [
			resolvedPersist.namespace,
			resolvedPersist.storage,
			resolvedPersist.key ?? '',
			resolvedPersist.props.join(',')
		].join('::');

		if (persistAutoSaveSignature !== persistSignature) {
			persistAutoSaveSignature = persistSignature;
			return;
		}

		const nextValue = getPersistGetValue()?.();
		if (nextValue === undefined) {
			return;
		}

		for (const entry of resolvedPersist.entries) {
			if (entry.prop === 'checked' && !isCheckableTag) continue;
			if (
				entry.prop !== 'value' &&
				entry.prop !== 'checked' &&
				normalizedTag !== 'input' &&
				normalizedTag !== 'textarea' &&
				normalizedTag !== 'select'
			) {
				continue;
			}
			if (entry.prop === 'value' && isCheckableTag) continue;

			void persistUtility.save(entry.key, nextValue, {
				storage: resolvedPersist.storage,
				namespace: resolvedPersist.namespace,
				prop: entry.prop
			});
		}
	});

	$effect(() => {
		if (component || !persist) {
			return;
		}

		const cleanups: Array<() => void> = [];

		for (const element of elementRefs) {
			if (!element) continue;

			const cleanup = attachPersistTarget(element, persist, {
				fallbackScope: 'components',
				setValue: getPersistSetValue()
			});

			if (cleanup) {
				cleanups.push(cleanup);
			}
		}

		return () => {
			for (const cleanup of cleanups) {
				cleanup();
			}
		};
	});

	function getComponentRootProps(index: number) {
		return {
			...componentLayoutProps,
			...componentBaseProps,
			...getBindableRootProps(),
			persist: component ? persist : false,
			persistContext: component ? getPersistContext() : undefined,
			persistGetValue: component ? getPersistGetValue() : undefined,
			persistSetValue: component ? getPersistSetValue() : undefined,
			[trackAttachmentKey]:
				shouldShowBoxDebug || observe || scroll ? createTrackElement(index) : undefined,
			class:
				`${componentClasses} ${observe && observeInstances[index]?.isIntersecting ? 'active' : ''} ${scroll && scrollInstances[index]?.hasScrolledDown ? 'scrolled' : ''}`.trim()
		};
	}
</script>

<!-- 
⬜ default ⬛ prop 🟪 snippet 🟦 children
-->
{#snippet content(text: string = COMPONENT_DEFAULT_TEXT)}
	{#if componentChildren}
		{@render componentChildren()}
	{:else if componentLabel !== undefined && componentLabel !== null && componentLabel !== ''}
		{componentLabel}
	{:else}
		{text}
	{/if}
{/snippet}

{#each componentTotals as componentIndex, componentOffset (componentIndex)}
	{#snippet rootRenderer(args: ComponentRootArgs)}
		{#if component}
			{@render component({
				...args,
				props: args.props as ComponentRenderProps,
				content,
				observe: observe ? observeInstances[componentOffset] : undefined
			})}
		{:else}
			<svelte:element
				this={normalizedTag}
				{...args.props}
				oninput={syncBoundValueFromEvent}
				onchange={syncBoundValueFromEvent}
				bind:this={elementRefs[componentOffset]}
			>
				{@render args.layout()}
			</svelte:element>
		{/if}
	{/snippet}

	<Root
		{...getComponentRootProps(componentOffset)}
		{children}
		debug={resolvedDebug}
		label={componentLabel}
		{snippets}
		tag={normalizedTag}
		root={rootRenderer}
	/>
{/each}

<!-- Debug overlays for all instances using Debug component -->
{#if browser && shouldShowBoxDebug}
	{#each debugInstances as debugInstance, i (i)}
		<Debug
			debug={debugInstance}
			index={i}
			componentName="Component"
		/>
	{/each}
{/if}
