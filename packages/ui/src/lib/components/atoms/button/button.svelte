<!-- Button (#697, Justin, 2026-12-08): Button D from Play, the way every component will be built. Each variant is one
     base component with its layout snippets written inside it, and its padding comes from one table. -->
<script lang="ts">
	/**
	 * @tags button, form
	 * @type multi
	 * @layout horizontal
	 */
	import { Component, Icon, type ComponentProps, type IconProps } from '@layerd/ui';
	import type { Snippet } from 'svelte';

	/** An icon's name (`icon-[mdi--home]`, `mdi--home`, `{ name, theme }`), or a snippet that draws one (an SVG) */
	type ButtonIconType = IconProps['icon'] | Snippet;
	type ButtonVariantType = 'text' | 'icon' | 'icon text' | 'text icon' | 'icon text icon';

	export interface ButtonProps extends ComponentProps {
		/** The icon before the words, or alone */
		icon?: ButtonIconType;
		/** The icon after the words */
		iconEnd?: ButtonIconType;
		/** The icon while it is toggled on */
		iconToggle?: ButtonIconType;
		/** Whether it is toggled on */
		toggled?: boolean;
		/** Told when a press toggles it */
		onToggle?: (toggled: boolean) => void;
		/** What it shows; found from the icons and words when not given */
		variant?: ButtonVariantType;
		/** The icon after the words instead of before them */
		reverse?: boolean;
		/** The icon above the words (Justin, 2026-12-05, for Play's App Bar) */
		direction?: 'horizontal' | 'vertical';
		/** As wide as its container */
		width?: 'auto' | 'full';
		/** Where a full-width Button's icon and words sit: at the start (its own), or together in the middle */
		align?: 'start' | 'center';
		/** No padding */
		padding?: 'default' | 'none';
		href?: string;
		/** Opens the link in a new tab */
		external?: boolean;
		target?: '_blank' | '_self' | '_parent' | '_top';
		rel?: string;
		type?: 'button' | 'submit' | 'reset';
		/** A submit button's field, sent with its value */
		name?: string;
		/** What a submit button sends: which one was pressed (the app's sign-in: Google or Microsoft) */
		value?: string | number;
	}

	/** Each layout's padding and where its words sit, from the size's values below (a theme may set them). */
	const LAYOUTS: Record<ButtonVariantType | 'vertical' | 'words', string> = {
		text: 'px-(--btn-px) py-(--btn-py) text-center',
		icon: 'p-(--btn-p)',
		'icon text': 'py-(--btn-py-icon) ps-(--btn-ps-icon) pe-(--btn-pe-icon) text-left',
		'text icon': 'py-(--btn-py) pr-(--btn-px) pl-5 text-left md:pl-10',
		'icon text icon': 'px-(--btn-px) py-(--btn-py) text-left',
		vertical: 'p-(--btn-p) gap-y-(--btn-gap-vertical) text-center',
		// words handed in as children, with no label: an icon's padding, as the Button always gave them
		words: 'p-(--btn-p) text-center'
	};

	let {
		label,
		children,
		icon,
		iconEnd,
		iconToggle,
		toggled = $bindable(false),
		onToggle,
		reverse = false,
		variant = toVariant(!!icon, !!iconEnd, !!(label || children), reverse),
		direction,
		width,
		align,
		padding,
		href,
		external = false,
		target,
		rel,
		type = 'button',
		name,
		value,
		...props
	}: ButtonProps = $props();

	// The icon before the words: the toggled one while it is on.
	const start = $derived(toggled && iconToggle ? iconToggle : icon);
	const shown = $derived(reverse && variant === 'text' ? 'text icon' : variant);
	const layout = $derived(
		direction === 'vertical' && shown === 'icon text'
			? 'vertical'
			: shown === 'text' && children && !label
				? 'words'
				: shown
	);
	const isFull = $derived(width === 'full');
	const placing = $derived(
		isFull && align === 'center' ? 'justify-center' : isFull && align === 'start' ? 'text-left' : ''
	);

	// Everything the base component draws with: what the Button was given, plus its element, look and press.
	const attrs = $derived({
		...props,
		...(href
			? {
					tag: 'a',
					href,
					target: external ? '_blank' : target,
					rel: external ? 'noopener noreferrer' : rel
				}
			: { tag: 'button', type, name, value }),
		base: !props.unstyled,
		class: props.unstyled
			? props.class
			: `btn ${padding === 'none' ? 'p-0' : LAYOUTS[layout]} ${isFull ? 'w-full' : ''} ${placing} ${props.class ?? ''}`,
		onclick: toggle
	});

	function toVariant(
		hasIcon: boolean,
		hasIconEnd: boolean,
		hasWords: boolean,
		isReverse: boolean
	): ButtonVariantType {
		if (!hasWords) return hasIcon || hasIconEnd ? 'icon' : 'text';
		if (hasIcon && hasIconEnd) return 'icon text icon';
		if (hasIcon) return isReverse ? 'text icon' : 'icon text';
		return hasIconEnd ? 'text icon' : 'text';
	}

	function toggle(event: MouseEvent): void {
		if (iconToggle || onToggle) {
			if (href) event.preventDefault();
			toggled = !toggled;
			onToggle?.(toggled);
		}
		(props.onclick as ((event: MouseEvent) => void) | undefined)?.(event);
	}
</script>

<!-- An icon by name, or the snippet that draws one -->
{#snippet glyph(value: ButtonIconType)}
	{#if typeof value === 'function'}
		<span class="btn-icon">{@render value()}</span>
	{:else}
		<Icon
			class="btn-icon"
			icon={value}
		/>
	{/if}
{/snippet}

{#if shown === 'icon'}
	<Component {...attrs}>
		{#snippet center()}
			{@render glyph(start || iconEnd)}
		{/snippet}
	</Component>
{:else if shown === 'text'}
	<Component {...attrs}>
		{#snippet center()}
			{label}{@render children?.()}
		{/snippet}
	</Component>
{:else if shown === 'text icon'}
	<Component {...attrs}>
		{#snippet center()}
			{label}{@render children?.()}
		{/snippet}
		{#snippet right()}
			{@render glyph(iconEnd || start)}
		{/snippet}
	</Component>
{:else if shown === 'icon text icon'}
	<Component {...attrs}>
		{#snippet left()}
			{@render glyph(start)}
		{/snippet}
		{#snippet center()}
			{label}{@render children?.()}
		{/snippet}
		{#snippet right()}
			{@render glyph(iconEnd)}
		{/snippet}
	</Component>
{:else if layout === 'vertical'}
	<Component {...attrs}>
		{#snippet topCC()}
			{@render glyph(start)}
		{/snippet}
		{#snippet center()}
			{label}{@render children?.()}
		{/snippet}
	</Component>
{:else}
	<Component {...attrs}>
		{#snippet left()}
			{@render glyph(start)}
		{/snippet}
		{#snippet center()}
			{label}{@render children?.()}
		{/snippet}
	</Component>
{/if}

<style lang="postcss">
	@reference "#ui.css";

	/* Global, because the base component draws the element. Not in a layer, because the grid's own rules aren't: the
	 * tag in front lets these win over them, while the padding classes from the table stay free.
	 *
	 * Each value takes the theme's when it sets one (`--theme-button-*`, and `--theme-button-*-<size>` for a size;
	 * the app's are in apps/app/src/theme.css) and the library's own otherwise, so a theme that sets none keeps this
	 * look: the gap, the padding of words (px, py), of an icon alone (p) and of an icon with words (ps-icon on the
	 * icon's side, pe-icon on the words', py-icon), the icon's size and the words' weight. */
	:global {
		:is(button, a).btn {
			--btn-gap: var(--theme-button-gap, 0.625em);
			--btn-gap-vertical: var(--theme-button-gap-vertical, 0.25em);
			--btn-p: var(--theme-button-p, 0.75em);
			--btn-px: var(--theme-button-px, 1em);
			--btn-py: var(--theme-button-py, var(--btn-p));
			--btn-ps-icon: var(--theme-button-ps-icon, var(--btn-px));
			--btn-pe-icon: var(--theme-button-pe-icon, calc(var(--spacing) * 4));
			--btn-py-icon: var(--theme-button-py-icon, var(--btn-py));
			--btn-icon: var(--theme-button-icon, 2cap);
			/* the pieces sit as close as the gap, each as big as it is */
			--grid-min-col: 0px;
			--grid-min-row: 0px;

			@apply relative isolate inline-grid cursor-pointer items-center overflow-hidden rounded-button whitespace-nowrap transition-colors;
			/* as plain CSS, not leading-none and ease-in-out: those register theme properties on every element, which
			 * a piece drawing no element of its own has nothing to put them on */
			line-height: 1;
			--tw-leading: 1;
			transition-timing-function: var(--ease-in-out);
			column-gap: var(--btn-gap);
			font-weight: var(--theme-button-weight, var(--font-weight-medium));

			@variant before {
				@apply absolute inset-0 -z-1 bg-dark-light opacity-0 transition;
				content: '';
			}

			/* the look says how dark: a ghost look sets none */
			&:is(:hover, :focus-visible, :active)::before {
				opacity: var(--theme-hover-opacity, 0.2);
			}

			/* as wide as its icons and words, never squeezed below them; a full-width one may be narrower */
			&:not(.w-full) {
				min-width: max-content;
			}

			/* long words end in "…" when the Button is given Tailwind's `truncate` */
			&.truncate > .is-cell {
				overflow: hidden;
				text-overflow: ellipsis;
			}

			/* words alone stand as tall as an icon */
			&:not(:has(.btn-icon)) {
				--grid-min-row: var(--btn-icon);
			}

			/* the middle column gives up its spare room, so the icon and words sit together in the middle */
			&:where(.justify-center) {
				grid-template-columns: none;
				justify-content: center;
				text-align: center;
			}

			/* sizes: the words' size from size.css, and each value above as the theme sets it for the size (md's words
			 * only when the theme gives them a size) */
			&:where(.xxs) {
				font-size: var(--size-text-xxs);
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
				font-size: var(--size-text-xs);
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
				font-size: var(--size-text-sm);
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
				font-size: var(--size-text-lg);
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
				font-size: var(--size-text-xl);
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
				font-size: var(--size-text-xxl);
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

			.btn-icon {
				@apply block size-(--btn-icon) shrink-0;
				line-height: 1;

				& > svg {
					@apply size-full;
				}
			}
		}
	}
</style>
