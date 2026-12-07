<!-- Button, prototype A (#684; Justin, 2026-12-07): the same props as the library Button, its inside built from layout
     snippets in the base component, in auto mode with friendly names (left, center, right, top), so the grid packs
     them compactly and makes no cell it does not need. `tag` sets the element. The words are plain text in their
     snippet; the grid gives each snippet its one wrapper. -->
<script lang="ts">
	/**
	 * @tags button, form
	 * @type multi
	 * @layout horizontal
	 */
	import { Icon, Component } from '@layerd/ui';
	import type { ComponentProps } from '@layerd/ui';
	import type { Snippet } from 'svelte';

	// Not exported while it is a prototype: Main's copy names the type (it becomes `export` again in the library).
	interface ButtonProps extends ComponentProps {
		href?: string;
		/** External link indicator */
		external?: boolean;
		/** Link target attribute */
		target?: '_blank' | '_self' | '_parent' | '_top';
		/** Link rel attribute */
		rel?: string;
		/**
		 * Icon configuration - supports multiple formats:
		 * - String: "person" or "icon-[mdi--person]" or "mdi--person"
		 * - Object: { name: "person", theme: "mdi", class: "custom" }
		 * - Snippet: Custom SVG or HTML content
		 */
		icon?:
			| string
			| {
					name?: string;
					theme?: 'mdi' | 'heroicons' | 'carbon' | 'solar' | string;
					class?: string;
			  }
			| Snippet;
		label?: string;
		type?: 'button' | 'submit' | 'reset' | 'radio' | 'checkbox';
		/** The name attribute: a radio or checkbox's group, or a submit button's field */
		name?: string;
		/** The value attribute: a radio or checkbox's, or what a submit button sends */
		value?: string | number;
		/** For radio/checkbox types: whether initially checked */
		checked?: boolean;
		/** Whether to reverse the icon and text order (icon on right instead of left) */
		reverse?: boolean;
		/** Icon to show when button is clicked/toggled */
		iconToggle?:
			| string
			| {
					name?: string;
					theme?: 'mdi' | 'heroicons' | 'carbon' | 'solar' | string;
					class?: string;
			  }
			| Snippet;
		/** Icon to show on hover */
		iconHover?:
			| string
			| {
					name?: string;
					theme?: 'mdi' | 'heroicons' | 'carbon' | 'solar' | string;
					class?: string;
			  }
			| Snippet;
		/** Whether the button is currently in toggled state (controlled) */
		toggled?: boolean;
		/** Callback when toggle state changes */
		onToggle?: (toggled: boolean) => void;

		// Explicit layout control. When omitted, the component infers a sensible layout.
		variant?: 'text' | 'icon' | 'icon text' | 'text icon' | 'icon text icon';
		/** Which way the variant's icon and words run: side by side (the default), or stacked with the icon above the
		 * words (Justin, 2026-12-05, for Play's App Bar). */
		direction?: 'horizontal' | 'vertical';

		// Layout controls
		width?: 'auto' | 'full';
		padding?: 'default' | 'none';
		align?: 'center' | 'start' | 'end' | 'between' | 'around';

		// Secondary icon support
		iconEnd?:
			| string
			| {
					name?: string;
					theme?: 'mdi' | 'heroicons' | 'carbon' | 'solar' | string;
					class?: string;
			  }
			| Snippet;
		iconEndHover?:
			| string
			| {
					name?: string;
					theme?: 'mdi' | 'heroicons' | 'carbon' | 'solar' | string;
					class?: string;
			  }
			| Snippet;
		iconEndToggle?:
			| string
			| {
					name?: string;
					theme?: 'mdi' | 'heroicons' | 'carbon' | 'solar' | string;
					class?: string;
			  }
			| Snippet;
	}

	let {
		href = undefined,
		external = false,
		target = undefined,
		rel = undefined,
		type = 'button',
		icon = undefined,
		label = undefined,
		name = undefined,
		value = undefined,
		checked = false,
		reverse = false,
		iconToggle = undefined,
		iconHover = undefined,
		toggled = undefined,
		onToggle = undefined,
		variant = undefined,
		direction = 'horizontal',
		width = 'auto',
		padding = 'default',
		align = undefined,
		iconEnd = undefined,
		iconEndHover = undefined,
		iconEndToggle = undefined,
		unstyled = false,
		children = undefined,
		class: className = '',
		...props
	}: ButtonProps = $props();

	// Auto-set target and rel for external links
	const finalTarget = $derived(external ? '_blank' : target);
	const finalRel = $derived(external ? 'noopener noreferrer' : rel);

	// Determine if this is a form control button (radio/checkbox)
	const isFormControl = $derived(type === 'radio' || type === 'checkbox');

	// Internal hover state
	let isHovered = $state(false);

	// Internal toggle state (used when not controlled)
	let internalToggled = $state(false);

	// Use external toggled prop or internal state
	const isToggled = $derived(toggled !== undefined ? toggled : internalToggled);

	// Helper function to check if a value is a snippet
	// Snippets are functions, icon configs are objects with {name, theme, class}
	function isSnippet(value: any): value is Snippet {
		// Snippets are functions
		if (typeof value === 'function') {
			return true;
		}

		// Everything else (strings, objects) are icon configs
		return false;
	}

	// Determine which icons to show based on state (primary icon)
	// When toggled, always show iconToggle and ignore hover state
	const currentIcon = $derived(
		isToggled && iconToggle ? iconToggle : isHovered && iconHover ? iconHover : icon
	);

	// Determine which icons to show based on state (end icon)
	// When toggled, always show iconEndToggle and ignore hover state
	const currentIconEnd = $derived(
		isToggled && iconEndToggle ? iconEndToggle : isHovered && iconEndHover ? iconEndHover : iconEnd
	);

	const hasChildren = $derived(children !== undefined);
	const hasText = $derived(!!(label || children));
	const displayText = $derived(label || (!hasChildren ? 'Button' : undefined));

	// Resolve the layout from the explicit variant or the provided content.
	const effectiveVariant = $derived.by(() => {
		if (variant) {
			return reverse && variant === 'text' ? 'text icon' : variant;
		}

		const hasIcon = !!currentIcon;
		const hasIconEnd = !!currentIconEnd;

		if (hasIcon && hasIconEnd && hasText) {
			return 'icon text icon';
		}

		if (hasIcon && hasText) {
			return reverse ? 'text icon' : 'icon text';
		}

		if (hasIconEnd && hasText) {
			return 'text icon';
		}

		if (hasIcon || hasIconEnd) {
			return 'icon';
		}

		return 'text';
	});

	// Handle toggle click
	function handleToggle() {
		const newToggled = !isToggled;

		// Update internal state if not controlled
		if (toggled === undefined) {
			internalToggled = newToggled;
		}

		// Call external handler if provided
		onToggle?.(newToggled);
	}

	function handleFormControlChange(nextToggled: boolean) {
		if (toggled === undefined) {
			internalToggled = nextToggled;
		}

		onToggle?.(nextToggled);
	}

	// Build dynamic CSS classes
	const buttonClasses = $derived.by(() => {
		const classes = [];

		if (!unstyled) {
			classes.push('btn', 'btn-a');
			classes.push(`btn-variant-${effectiveVariant.replace(/\s+/g, '-')}`);

			if (direction === 'vertical') classes.push('btn-direction-vertical');

			if (width === 'full') classes.push('btn-width-full');

			if (padding === 'none') classes.push('btn-padding-none');

			// A full-width button keeps its variant's alignment (an icon and words at the start) unless align is given.
			if (width === 'full' && align) {
				classes.push(`btn-align-${align}`);
			}
		}

		if (className) classes.push(className);

		return classes.join(' ');
	});
	// What the Button is drawn as: a link with an href, a label round a hidden checkbox or radio, a button otherwise.
	const element = $derived.by(() => {
		if (isFormControl) return { tag: 'label' };
		if (href) return { tag: 'a', href, target: finalTarget, rel: finalRel };
		return { tag: 'button', type, name, value };
	});

	function handleClick(event: MouseEvent) {
		if (iconToggle || iconEndToggle || onToggle) {
			if (href) event.preventDefault();
			handleToggle();
		}
		(props.onclick as ((event: MouseEvent) => void) | undefined)?.(event);
	}
</script>

<!-- ⬜ default ⬛ prop 🟪 snippet 🟦 children -->

<!-- The pieces
::::::::::::::::::::::::::::::::::::::::::::: -->
{#snippet iconOf(value: ButtonProps['icon'], end = false)}
	{#if isSnippet(value)}
		<span class={!unstyled ? `btn-icon ${end ? 'btn-icon-end' : ''}`.trim() : ''}>
			{@render value()}
		</span>
	{:else if value}
		<Icon
			class={!unstyled ? `btn-icon ${end ? 'btn-icon-end' : ''}`.trim() : ''}
			icon={value}
		/>
	{/if}
{/snippet}

<!-- A checkbox or radio Button holds its hidden input in the snippet in the middle, so it takes no cell of its own. -->
{#snippet hidden()}
	{#if isFormControl}
		<input
			{type}
			{name}
			{value}
			{checked}
			class="sr-only"
			onchange={(e) => handleFormControlChange((e.target as HTMLInputElement).checked)}
		/>
	{/if}
{/snippet}

{#snippet words()}
	{@render hidden()}
	{#if children}
		{@render children()}
	{:else if effectiveVariant === 'text'}
		{displayText}
	{:else if label}
		{label}
	{/if}
{/snippet}

{#snippet start()}
	{@render iconOf(currentIcon)}
{/snippet}

{#snippet only()}
	{@render hidden()}
	{@render iconOf(currentIcon || currentIconEnd)}
{/snippet}

{#snippet end()}
	{@render iconOf(currentIconEnd || currentIcon, effectiveVariant === 'icon text icon')}
{/snippet}

<!-- Template
::::::::::::::::::::::::::::::::::::::::::::: -->
<!-- Each variant is its pieces in friendly names: words in the center, an icon to their left or right, or above them
     when the Button is vertical. -->
{#if effectiveVariant === 'icon'}
	<Component
		{...props}
		{...element}
		{unstyled}
		base={!unstyled}
		class={buttonClasses}
		onclick={handleClick}
		onmouseenter={() => (isHovered = true)}
		onmouseleave={() => (isHovered = false)}
		center={only}
	/>
{:else if effectiveVariant === 'icon text' && direction === 'vertical'}
	<Component
		{...props}
		{...element}
		{unstyled}
		base={!unstyled}
		class={buttonClasses}
		onclick={handleClick}
		onmouseenter={() => (isHovered = true)}
		onmouseleave={() => (isHovered = false)}
		top={start}
		center={words}
	/>
{:else if effectiveVariant === 'icon text'}
	<Component
		{...props}
		{...element}
		{unstyled}
		base={!unstyled}
		class={buttonClasses}
		onclick={handleClick}
		onmouseenter={() => (isHovered = true)}
		onmouseleave={() => (isHovered = false)}
		left={start}
		center={words}
	/>
{:else if effectiveVariant === 'text icon'}
	<Component
		{...props}
		{...element}
		{unstyled}
		base={!unstyled}
		class={buttonClasses}
		onclick={handleClick}
		onmouseenter={() => (isHovered = true)}
		onmouseleave={() => (isHovered = false)}
		center={words}
		right={end}
	/>
{:else if effectiveVariant === 'icon text icon'}
	<Component
		{...props}
		{...element}
		{unstyled}
		base={!unstyled}
		class={buttonClasses}
		onclick={handleClick}
		onmouseenter={() => (isHovered = true)}
		onmouseleave={() => (isHovered = false)}
		left={start}
		center={words}
		right={end}
	/>
{:else}
	<Component
		{...props}
		{...element}
		{unstyled}
		base={!unstyled}
		class={buttonClasses}
		onclick={handleClick}
		onmouseenter={() => (isHovered = true)}
		onmouseleave={() => (isHovered = false)}
		center={words}
	/>
{/if}

<style lang="postcss">
	@reference "#ui.css";

	:global {
		/* Each value takes the theme's when it sets one (`--theme-button-*`, and `--theme-button-*-<size>` for a size;
		 * the app's are in apps/app/src/theme.css) and the library's own otherwise, so a theme that sets none keeps this
		 * look: the gap, the padding of words (px, py), of an icon alone (p) and of an icon with words (ps-icon on the
		 * icon's side, pe-icon on the words', py-icon), the icon's size and the words' weight. */
		/* `btn-a` marks the prototype's Buttons, so its rules, global because the element is the base component's,
		 * reach no other Button in Play; it goes when A replaces the library Button. */
		.btn-a.btn {
			--btn-gap: var(--theme-button-gap, 0.625em);
			--btn-p: var(--theme-button-p, 0.75em);
			--btn-px: var(--theme-button-px, 1em);
			--btn-py: var(--theme-button-py, var(--btn-p));
			--btn-ps-icon: var(--theme-button-ps-icon, var(--btn-px));
			--btn-pe-icon: var(--theme-button-pe-icon, calc(var(--spacing) * 4));
			--btn-py-icon: var(--theme-button-py-icon, var(--btn-py));
			--btn-icon: var(--theme-button-icon, 2cap);

			@apply relative isolate inline-grid w-auto cursor-pointer items-center justify-center overflow-hidden rounded-button text-center leading-none whitespace-nowrap transition-colors ease-in-out;
			@apply px-(--btn-px) py-(--btn-py);
			/* On the grid each piece spans two columns and two rows: the gap runs across, between the pieces, and no
			 * column claims room of its own, so the pieces sit as close as the gap. */
			column-gap: var(--btn-gap);
			row-gap: 0;
			--grid-min-col: 0px;
			--grid-min-row: 0px;
			font-weight: var(--theme-button-weight, var(--font-weight-medium));

			@variant before {
				@apply absolute inset-0 -z-1 bg-dark-light opacity-0 transition content-[''];
			}

			&:is(:hover, :focus-visible, :active) {
				&::before {
					@apply opacity-20;
				}
			}

			/* Disable state effects for ghost buttons */
			&:where([class*='theme-ghost']) {
				&:is(:hover, :focus-visible, :active) {
					&::before {
						@apply opacity-0;
					}
				}
			}

			/* Variant-specific styles */
			&:where(.btn-variant-text) {
				/* Text buttons keep default center alignment */
			}

			&:where(.btn-variant-icon) {
				/* Icon-only buttons: square padding, no gap */
				@apply min-w-[unset] gap-0 p-(--btn-p);
			}

			&:where(.btn-variant-icon-text) {
				/* Leading icon followed by text, with padding of its own */
				@apply items-center justify-start py-(--btn-py-icon) ps-(--btn-ps-icon) pe-(--btn-pe-icon) text-left;
			}

			&:where(.btn-variant-text-icon) {
				@apply items-center justify-start pl-5 text-left md:pl-10;
			}

			&:where(.btn-variant-icon-text-icon) {
				/* Leading icon, text, and trailing icon */
				@apply items-center justify-between text-left;
			}

			&:where(.btn-width-full) {
				@apply w-full;
			}

			&:where(.btn-padding-none) {
				@apply p-0;
			}

			/* Alignment control for full-width buttons */
			/* Centred, the pieces keep their own widths and sit together in the middle, as the library Button's do: the
			 * grid's own columns are let go, so no column takes the spare room. */
			&:where(.btn-align-center) {
				@apply justify-center text-center;
				grid-template-columns: none;
			}

			&:where(.btn-align-start) {
				@apply justify-start;
			}

			&:where(.btn-align-end) {
				@apply justify-end;
			}

			&:where(.btn-align-between) {
				@apply justify-between;
			}

			&:where(.btn-align-around) {
				@apply justify-around;
			}

			/* Stacked: the same pieces in the same order, top to bottom, centred, with the padding of an icon alone on
			 * every side and a smaller gap the theme may set (`--theme-button-gap-vertical`). */
			&:where(.btn-direction-vertical) {
				@apply items-center justify-center justify-items-center p-(--btn-p) text-center;
				column-gap: 0;
				row-gap: var(--theme-button-gap-vertical, 0.25em);
			}

			/* sizes: the words' size, and each value above as the theme sets it for the size (md's words only when the
			 * theme gives them a size) */
			&:where(.xxs) {
				@apply text-[10px];
				--btn-gap: var(--theme-button-gap-xxs, var(--theme-button-gap, 0.625em));
				--btn-p: var(--theme-button-p-xxs, var(--theme-button-p, 0.75em));
				--btn-px: var(--theme-button-px-xxs, var(--theme-button-px, 1em));
				--btn-py: var(--theme-button-py-xxs, var(--theme-button-py, var(--btn-p)));
				--btn-ps-icon: var(--theme-button-ps-icon-xxs, var(--theme-button-ps-icon, var(--btn-px)));
				--btn-pe-icon: var(
					--theme-button-pe-icon-xxs,
					var(--theme-button-pe-icon, calc(var(--spacing) * 4))
				);
				--btn-py-icon: var(--theme-button-py-icon-xxs, var(--theme-button-py-icon, var(--btn-py)));
				--btn-icon: var(--theme-button-icon-xxs, var(--theme-button-icon, 2cap));
				font-weight: var(
					--theme-button-weight-xxs,
					var(--theme-button-weight, var(--font-weight-medium))
				);
			}
			&:where(.xs) {
				@apply text-xs;
				--btn-gap: var(--theme-button-gap-xs, var(--theme-button-gap, 0.625em));
				--btn-p: var(--theme-button-p-xs, var(--theme-button-p, 0.75em));
				--btn-px: var(--theme-button-px-xs, var(--theme-button-px, 1em));
				--btn-py: var(--theme-button-py-xs, var(--theme-button-py, var(--btn-p)));
				--btn-ps-icon: var(--theme-button-ps-icon-xs, var(--theme-button-ps-icon, var(--btn-px)));
				--btn-pe-icon: var(
					--theme-button-pe-icon-xs,
					var(--theme-button-pe-icon, calc(var(--spacing) * 4))
				);
				--btn-py-icon: var(--theme-button-py-icon-xs, var(--theme-button-py-icon, var(--btn-py)));
				--btn-icon: var(--theme-button-icon-xs, var(--theme-button-icon, 2cap));
				font-weight: var(
					--theme-button-weight-xs,
					var(--theme-button-weight, var(--font-weight-medium))
				);
			}
			&:where(.sm) {
				@apply text-sm;
				--btn-gap: var(--theme-button-gap-sm, var(--theme-button-gap, 0.625em));
				--btn-p: var(--theme-button-p-sm, var(--theme-button-p, 0.75em));
				--btn-px: var(--theme-button-px-sm, var(--theme-button-px, 1em));
				--btn-py: var(--theme-button-py-sm, var(--theme-button-py, var(--btn-p)));
				--btn-ps-icon: var(--theme-button-ps-icon-sm, var(--theme-button-ps-icon, var(--btn-px)));
				--btn-pe-icon: var(
					--theme-button-pe-icon-sm,
					var(--theme-button-pe-icon, calc(var(--spacing) * 4))
				);
				--btn-py-icon: var(--theme-button-py-icon-sm, var(--theme-button-py-icon, var(--btn-py)));
				--btn-icon: var(--theme-button-icon-sm, var(--theme-button-icon, 2cap));
				font-weight: var(
					--theme-button-weight-sm,
					var(--theme-button-weight, var(--font-weight-medium))
				);
			}
			&:where(.md) {
				font-size: var(--theme-button-text-md, inherit);
				--btn-gap: var(--theme-button-gap-md, var(--theme-button-gap, 0.625em));
				--btn-p: var(--theme-button-p-md, var(--theme-button-p, 0.75em));
				--btn-px: var(--theme-button-px-md, var(--theme-button-px, 1em));
				--btn-py: var(--theme-button-py-md, var(--theme-button-py, var(--btn-p)));
				--btn-ps-icon: var(--theme-button-ps-icon-md, var(--theme-button-ps-icon, var(--btn-px)));
				--btn-pe-icon: var(
					--theme-button-pe-icon-md,
					var(--theme-button-pe-icon, calc(var(--spacing) * 4))
				);
				--btn-py-icon: var(--theme-button-py-icon-md, var(--theme-button-py-icon, var(--btn-py)));
				--btn-icon: var(--theme-button-icon-md, var(--theme-button-icon, 2cap));
				font-weight: var(
					--theme-button-weight-md,
					var(--theme-button-weight, var(--font-weight-medium))
				);
			}
			&:where(.lg) {
				@apply text-lg;
				--btn-gap: var(--theme-button-gap-lg, var(--theme-button-gap, 0.625em));
				--btn-p: var(--theme-button-p-lg, var(--theme-button-p, 0.75em));
				--btn-px: var(--theme-button-px-lg, var(--theme-button-px, 1em));
				--btn-py: var(--theme-button-py-lg, var(--theme-button-py, var(--btn-p)));
				--btn-ps-icon: var(--theme-button-ps-icon-lg, var(--theme-button-ps-icon, var(--btn-px)));
				--btn-pe-icon: var(
					--theme-button-pe-icon-lg,
					var(--theme-button-pe-icon, calc(var(--spacing) * 4))
				);
				--btn-py-icon: var(--theme-button-py-icon-lg, var(--theme-button-py-icon, var(--btn-py)));
				--btn-icon: var(--theme-button-icon-lg, var(--theme-button-icon, 2cap));
				font-weight: var(
					--theme-button-weight-lg,
					var(--theme-button-weight, var(--font-weight-medium))
				);
			}
			&:where(.xl) {
				@apply text-2xl;
				--btn-gap: var(--theme-button-gap-xl, var(--theme-button-gap, 0.625em));
				--btn-p: var(--theme-button-p-xl, var(--theme-button-p, 0.75em));
				--btn-px: var(--theme-button-px-xl, var(--theme-button-px, 1em));
				--btn-py: var(--theme-button-py-xl, var(--theme-button-py, var(--btn-p)));
				--btn-ps-icon: var(--theme-button-ps-icon-xl, var(--theme-button-ps-icon, var(--btn-px)));
				--btn-pe-icon: var(
					--theme-button-pe-icon-xl,
					var(--theme-button-pe-icon, calc(var(--spacing) * 4))
				);
				--btn-py-icon: var(--theme-button-py-icon-xl, var(--theme-button-py-icon, var(--btn-py)));
				--btn-icon: var(--theme-button-icon-xl, var(--theme-button-icon, 2cap));
				font-weight: var(
					--theme-button-weight-xl,
					var(--theme-button-weight, var(--font-weight-medium))
				);
			}
			&:where(.xxl) {
				@apply text-3xl;
				--btn-gap: var(--theme-button-gap-xxl, var(--theme-button-gap, 0.625em));
				--btn-p: var(--theme-button-p-xxl, var(--theme-button-p, 0.75em));
				--btn-px: var(--theme-button-px-xxl, var(--theme-button-px, 1em));
				--btn-py: var(--theme-button-py-xxl, var(--theme-button-py, var(--btn-p)));
				--btn-ps-icon: var(--theme-button-ps-icon-xxl, var(--theme-button-ps-icon, var(--btn-px)));
				--btn-pe-icon: var(
					--theme-button-pe-icon-xxl,
					var(--theme-button-pe-icon, calc(var(--spacing) * 4))
				);
				--btn-py-icon: var(--theme-button-py-icon-xxl, var(--theme-button-py-icon, var(--btn-py)));
				--btn-icon: var(--theme-button-icon-xxl, var(--theme-button-icon, 2cap));
				font-weight: var(
					--theme-button-weight-xxl,
					var(--theme-button-weight, var(--font-weight-medium))
				);
			}
		}

		/* Apply button styles to labels when used as form controls */
		label.btn-a.btn {
			@apply cursor-pointer;
		}

		/* bigger icon, still cap-aligned so centering stays true */
		.btn-a.btn .btn-icon {
			@apply block size-(--btn-icon) shrink-0 leading-none;

			/* Ensure SVG children inherit the size */
			& > svg {
				@apply size-full;
			}
		}

		/* Special styling for end icons in dual-icon variants */
		.btn-a.btn .btn-icon-end {
			@apply block size-(--btn-icon) shrink-0 leading-none;

			/* Ensure SVG children inherit the size */
			& > svg {
				@apply size-full;
			}
		}

		/* Words alone stand as tall as an icon, as the library Button's zero-width spacer makes them: their cell is at
		 * least an icon high, the words in its middle. */
		.btn-a.btn:not(:has(.btn-icon)) > .is-cell {
			display: grid;
			align-content: center;
			min-height: var(--btn-icon);
		}
	}
</style>
