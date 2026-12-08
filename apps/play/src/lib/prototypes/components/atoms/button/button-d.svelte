<!-- Button, prototype D (#684; Justin, 2026-12-08): C with one spread, no data- attributes and no marker class. Each
     variant is one base component with its layout snippets written inside it, and its padding comes from one table. -->
<script lang="ts">
	/**
	 * @tags button, form
	 * @type multi
	 * @layout horizontal
	 */
	import { Component, Icon, type ComponentProps, type IconProps } from '@layerd/ui';

	type ButtonIconType = IconProps['icon'];
	type ButtonVariantType = 'text' | 'icon' | 'icon text' | 'text icon' | 'icon text icon';

	// Not exported while it is a prototype: Main's copy names the type (it becomes `export` again in the library).
	interface ButtonProps extends ComponentProps {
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
		/** The icon above the words */
		direction?: 'horizontal' | 'vertical';
		/** As wide as its container */
		width?: 'auto' | 'full';
		/** A full-width Button's icon and words together in the middle */
		align?: 'start' | 'center' | 'end';
		/** No padding */
		padding?: 'default' | 'none';
		href?: string;
		/** Opens the link in a new tab */
		external?: boolean;
		target?: '_blank' | '_self' | '_parent' | '_top';
		rel?: string;
		type?: 'button' | 'submit' | 'reset';
		name?: string;
	}

	/** Each layout's padding and where its words sit, in `em` so they grow with the size's font size. */
	const LAYOUTS: Record<ButtonVariantType | 'vertical', string> = {
		text: 'px-[1em] py-[0.75em] text-center',
		icon: 'p-[0.75em]',
		'icon text': 'py-[0.75em] ps-[1em] pe-4 text-left',
		'text icon': 'py-[0.75em] pr-[1em] pl-5 text-left md:pl-10',
		'icon text icon': 'px-[1em] py-[0.75em] text-left',
		vertical: 'p-[0.75em] gap-y-[0.25em] text-center'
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
		...props
	}: ButtonProps = $props();

	// The icon before the words: the toggled one while it is on.
	const start = $derived(toggled && iconToggle ? iconToggle : icon);
	const layout = $derived(
		direction === 'vertical' && variant === 'icon text' ? 'vertical' : variant
	);
	const isFull = $derived(width === 'full');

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
			: { tag: 'button', type, name }),
		base: true,
		class: props.unstyled
			? props.class
			: `button ${padding === 'none' ? 'p-0' : LAYOUTS[layout]} ${isFull ? 'w-full' : ''} ${isFull && align === 'center' ? 'justify-center' : ''} ${props.class ?? ''}`,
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

{#if variant === 'icon'}
	<Component {...attrs}>
		{#snippet center()}
			<Icon
				class="button-icon"
				icon={start || iconEnd}
			/>
		{/snippet}
	</Component>
{:else if variant === 'text'}
	<Component {...attrs}>
		{#snippet center()}
			{label}{@render children?.()}
		{/snippet}
	</Component>
{:else if variant === 'text icon'}
	<Component {...attrs}>
		{#snippet center()}
			{label}{@render children?.()}
		{/snippet}
		{#snippet right()}
			<Icon
				class="button-icon"
				icon={iconEnd || start}
			/>
		{/snippet}
	</Component>
{:else if variant === 'icon text icon'}
	<Component {...attrs}>
		{#snippet left()}
			<Icon
				class="button-icon"
				icon={start}
			/>
		{/snippet}
		{#snippet center()}
			{label}{@render children?.()}
		{/snippet}
		{#snippet right()}
			<Icon
				class="button-icon"
				icon={iconEnd}
			/>
		{/snippet}
	</Component>
{:else if layout === 'vertical'}
	<Component {...attrs}>
		{#snippet topCC()}
			<Icon
				class="button-icon"
				icon={start}
			/>
		{/snippet}
		{#snippet center()}
			{label}{@render children?.()}
		{/snippet}
	</Component>
{:else}
	<Component {...attrs}>
		{#snippet left()}
			<Icon
				class="button-icon"
				icon={start}
			/>
		{/snippet}
		{#snippet center()}
			{label}{@render children?.()}
		{/snippet}
	</Component>
{/if}

<style lang="postcss">
	@reference "#ui.css";

	/* Global, because the base component draws the element. Not in a layer, because the grid's own rules aren't: the
	 * tag in front lets these win over them, while the padding classes from the table stay free. */
	:global {
		:is(button, a).button {
			--button-icon: 2cap;
			/* the pieces sit as close as the gap, each as big as it is */
			--grid-min-col: 0px;
			--grid-min-row: 0px;

			@apply relative isolate inline-grid cursor-pointer items-center overflow-hidden rounded-button leading-none font-medium whitespace-nowrap transition-colors ease-in-out;
			column-gap: 0.625em;

			@variant before {
				@apply absolute inset-0 -z-1 bg-dark-light opacity-0 transition content-[''];
			}

			&:is(:hover, :focus-visible, :active)::before {
				@apply opacity-20;
			}

			&:where(.theme-ghost, .theme-ghost-invert):is(:hover, :focus-visible, :active)::before {
				@apply opacity-0;
			}

			/* words alone stand as tall as an icon */
			&:not(:has(.button-icon)) {
				--grid-min-row: var(--button-icon);
			}

			/* the middle column gives up its spare room, so the icon and words sit together in the middle */
			&:where(.justify-center) {
				grid-template-columns: none;
				justify-content: center;
				text-align: center;
			}

			&:where(.xxs) {
				font-size: 10px;
			}

			&:where(.xs) {
				@apply text-xs;
			}

			&:where(.sm) {
				@apply text-sm;
			}

			&:where(.lg) {
				@apply text-lg;
			}

			&:where(.xl) {
				@apply text-2xl;
			}

			&:where(.xxl) {
				@apply text-3xl;
			}

			.button-icon {
				@apply block size-(--button-icon) shrink-0 leading-none;
			}
		}
	}
</style>
