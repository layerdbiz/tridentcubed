<!-- Button, prototype C (#684; Justin, 2026-12-07): B trimmed. Each variant is one base component with its layout
     snippets written inside it. `props` is what the Button was given and `element` what it adds: the tag, the look
     and the press. `variant` is found from the icons and words when not given, and the look rides on data
     attributes, so nothing builds a class list. -->
<script lang="ts">
	/**
	 * @tags button, form
	 * @type multi
	 * @layout horizontal
	 */
	import { Component, Icon, type ComponentProps, type IconProps } from '@layerd/ui';

	type ButtonIconType = IconProps['icon'];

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
		variant?: 'text' | 'icon' | 'icon text' | 'text icon' | 'icon text icon';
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
		/** Drawn without the Button's look */
		unstyled?: boolean;
	}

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
		unstyled = false,
		class: className = '',
		...props
	}: ButtonProps = $props();

	// The icon before the words: the toggled one while it is on.
	const start = $derived(toggled && iconToggle ? iconToggle : icon);

	// What the Button adds to the base component: the element it is drawn as, its look and its press.
	const element = $derived({
		...(href
			? {
					tag: 'a',
					href,
					target: external ? '_blank' : target,
					rel: external ? 'noopener noreferrer' : rel
				}
			: { tag: 'button', type, name }),
		unstyled,
		base: !unstyled,
		class: unstyled ? className : `btn btn-c ${className}`.trim(),
		'data-variant': variant,
		'data-direction': direction,
		'data-width': width,
		'data-align': align,
		'data-padding': padding,
		onclick: toggle
	});

	function toVariant(
		hasIcon: boolean,
		hasIconEnd: boolean,
		hasWords: boolean,
		isReverse: boolean
	): ButtonProps['variant'] {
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
	<Component
		{...props}
		{...element}
	>
		{#snippet center()}
			<Icon
				class="btn-icon"
				icon={start || iconEnd}
			/>
		{/snippet}
	</Component>
{:else if variant === 'text'}
	<Component
		{...props}
		{...element}
	>
		{#snippet center()}
			{label}{@render children?.()}
		{/snippet}
	</Component>
{:else if variant === 'text icon'}
	<Component
		{...props}
		{...element}
	>
		{#snippet center()}
			{label}{@render children?.()}
		{/snippet}
		{#snippet right()}
			<Icon
				class="btn-icon"
				icon={iconEnd || start}
			/>
		{/snippet}
	</Component>
{:else if variant === 'icon text icon'}
	<Component
		{...props}
		{...element}
	>
		{#snippet left()}
			<Icon
				class="btn-icon"
				icon={start}
			/>
		{/snippet}
		{#snippet center()}
			{label}{@render children?.()}
		{/snippet}
		{#snippet right()}
			<Icon
				class="btn-icon"
				icon={iconEnd}
			/>
		{/snippet}
	</Component>
{:else if direction === 'vertical'}
	<Component
		{...props}
		{...element}
	>
		{#snippet topCC()}
			<Icon
				class="btn-icon"
				icon={start}
			/>
		{/snippet}
		{#snippet center()}
			{label}{@render children?.()}
		{/snippet}
	</Component>
{:else}
	<Component
		{...props}
		{...element}
	>
		{#snippet left()}
			<Icon
				class="btn-icon"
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

	/* Global, because the element is the base component's; `btn-c` keeps them to the prototype and goes when it
	 * replaces the library Button. */
	:global {
		/* Each value is the theme's for the size (`--theme-button-*-<size>`), else the theme's (`--theme-button-*`;
		 * the app's are in apps/app/src/theme.css), else the library's own. */
		.btn-c.btn {
			--btn-gap: var(--btn-size-gap, var(--theme-button-gap, 0.625em));
			--btn-p: var(--btn-size-p, var(--theme-button-p, 0.75em));
			--btn-px: var(--btn-size-px, var(--theme-button-px, 1em));
			--btn-py: var(--btn-size-py, var(--theme-button-py, var(--btn-p)));
			--btn-ps-icon: var(--btn-size-ps-icon, var(--theme-button-ps-icon, var(--btn-px)));
			--btn-pe-icon: var(--btn-size-pe-icon, var(--theme-button-pe-icon, calc(var(--spacing) * 4)));
			--btn-py-icon: var(--btn-size-py-icon, var(--theme-button-py-icon, var(--btn-py)));
			--btn-icon: var(--btn-size-icon, var(--theme-button-icon, 2cap));
			/* the pieces sit as close as the gap, each as big as it is */
			--grid-min-col: 0px;
			--grid-min-row: 0px;

			@apply relative isolate inline-grid cursor-pointer items-center overflow-hidden rounded-button px-(--btn-px) py-(--btn-py) text-center leading-none whitespace-nowrap transition-colors ease-in-out;
			column-gap: var(--btn-gap);
			font-weight: var(--btn-size-weight, var(--theme-button-weight, var(--font-weight-medium)));

			@variant before {
				@apply absolute inset-0 -z-1 bg-dark-light opacity-0 transition content-[''];
			}

			&:is(:hover, :focus-visible, :active)::before {
				@apply opacity-20;
			}

			&:where([class*='theme-ghost']):is(:hover, :focus-visible, :active)::before {
				@apply opacity-0;
			}

			/* words alone stand as tall as an icon */
			&:where([data-variant='text']) {
				--grid-min-row: var(--btn-icon);
			}

			&:where([data-variant='icon']) {
				@apply p-(--btn-p);
			}

			&:where([data-variant='icon text']) {
				@apply py-(--btn-py-icon) ps-(--btn-ps-icon) pe-(--btn-pe-icon) text-left;
			}

			&:where([data-variant='text icon']) {
				@apply pl-5 text-left md:pl-10;
			}

			&:where([data-variant='icon text icon']) {
				@apply text-left;
			}

			&:where([data-direction='vertical']) {
				@apply p-(--btn-p) text-center;
				row-gap: var(--theme-button-gap-vertical, 0.25em);
			}

			&:where([data-width='full']) {
				@apply w-full;
			}

			/* the middle column gives up its spare room, so the icon and words sit together in the middle */
			&:where([data-width='full'][data-align='center']) {
				@apply justify-center text-center;
				grid-template-columns: none;
			}

			&:where([data-padding='none']) {
				@apply p-0;
			}

			&:where(.xxs) {
				@apply text-[10px];
				--btn-size-gap: var(--theme-button-gap-xxs);
				--btn-size-p: var(--theme-button-p-xxs);
				--btn-size-px: var(--theme-button-px-xxs);
				--btn-size-py: var(--theme-button-py-xxs);
				--btn-size-ps-icon: var(--theme-button-ps-icon-xxs);
				--btn-size-pe-icon: var(--theme-button-pe-icon-xxs);
				--btn-size-py-icon: var(--theme-button-py-icon-xxs);
				--btn-size-icon: var(--theme-button-icon-xxs);
				--btn-size-weight: var(--theme-button-weight-xxs);
			}

			&:where(.xs) {
				@apply text-xs;
				--btn-size-gap: var(--theme-button-gap-xs);
				--btn-size-p: var(--theme-button-p-xs);
				--btn-size-px: var(--theme-button-px-xs);
				--btn-size-py: var(--theme-button-py-xs);
				--btn-size-ps-icon: var(--theme-button-ps-icon-xs);
				--btn-size-pe-icon: var(--theme-button-pe-icon-xs);
				--btn-size-py-icon: var(--theme-button-py-icon-xs);
				--btn-size-icon: var(--theme-button-icon-xs);
				--btn-size-weight: var(--theme-button-weight-xs);
			}

			&:where(.sm) {
				@apply text-sm;
				--btn-size-gap: var(--theme-button-gap-sm);
				--btn-size-p: var(--theme-button-p-sm);
				--btn-size-px: var(--theme-button-px-sm);
				--btn-size-py: var(--theme-button-py-sm);
				--btn-size-ps-icon: var(--theme-button-ps-icon-sm);
				--btn-size-pe-icon: var(--theme-button-pe-icon-sm);
				--btn-size-py-icon: var(--theme-button-py-icon-sm);
				--btn-size-icon: var(--theme-button-icon-sm);
				--btn-size-weight: var(--theme-button-weight-sm);
			}

			&:where(.md) {
				font-size: var(--theme-button-text-md, inherit);
				--btn-size-gap: var(--theme-button-gap-md);
				--btn-size-p: var(--theme-button-p-md);
				--btn-size-px: var(--theme-button-px-md);
				--btn-size-py: var(--theme-button-py-md);
				--btn-size-ps-icon: var(--theme-button-ps-icon-md);
				--btn-size-pe-icon: var(--theme-button-pe-icon-md);
				--btn-size-py-icon: var(--theme-button-py-icon-md);
				--btn-size-icon: var(--theme-button-icon-md);
				--btn-size-weight: var(--theme-button-weight-md);
			}

			&:where(.lg) {
				@apply text-lg;
				--btn-size-gap: var(--theme-button-gap-lg);
				--btn-size-p: var(--theme-button-p-lg);
				--btn-size-px: var(--theme-button-px-lg);
				--btn-size-py: var(--theme-button-py-lg);
				--btn-size-ps-icon: var(--theme-button-ps-icon-lg);
				--btn-size-pe-icon: var(--theme-button-pe-icon-lg);
				--btn-size-py-icon: var(--theme-button-py-icon-lg);
				--btn-size-icon: var(--theme-button-icon-lg);
				--btn-size-weight: var(--theme-button-weight-lg);
			}

			&:where(.xl) {
				@apply text-2xl;
				--btn-size-gap: var(--theme-button-gap-xl);
				--btn-size-p: var(--theme-button-p-xl);
				--btn-size-px: var(--theme-button-px-xl);
				--btn-size-py: var(--theme-button-py-xl);
				--btn-size-ps-icon: var(--theme-button-ps-icon-xl);
				--btn-size-pe-icon: var(--theme-button-pe-icon-xl);
				--btn-size-py-icon: var(--theme-button-py-icon-xl);
				--btn-size-icon: var(--theme-button-icon-xl);
				--btn-size-weight: var(--theme-button-weight-xl);
			}

			&:where(.xxl) {
				@apply text-3xl;
				--btn-size-gap: var(--theme-button-gap-xxl);
				--btn-size-p: var(--theme-button-p-xxl);
				--btn-size-px: var(--theme-button-px-xxl);
				--btn-size-py: var(--theme-button-py-xxl);
				--btn-size-ps-icon: var(--theme-button-ps-icon-xxl);
				--btn-size-pe-icon: var(--theme-button-pe-icon-xxl);
				--btn-size-py-icon: var(--theme-button-py-icon-xxl);
				--btn-size-icon: var(--theme-button-icon-xxl);
				--btn-size-weight: var(--theme-button-weight-xxl);
			}
		}

		.btn-c.btn .btn-icon {
			@apply block size-(--btn-icon) shrink-0 leading-none;
		}
	}
</style>
