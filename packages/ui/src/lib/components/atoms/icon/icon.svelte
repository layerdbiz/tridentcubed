<script lang="ts">
	/**
	 * @tags icon, iconify, theme
	 * @type multi
	 * @layout horizontal
	 */
	import type { SVGAttributes } from 'svelte/elements';
	import { Component, type ComponentProps } from '@layerd/ui';

	export interface IconProps extends ComponentProps {
		/**
		 * Icon identifier - supports multiple formats:
		 * - String: "person" or "icon-[mdi--person]" or "mdi--person"
		 * - Object: { name: "person", theme: "mdi", class: "custom" }
		 */
		icon?:
			| string
			| {
					name?: string;
					theme?: 'mdi' | 'heroicons' | 'carbon' | 'solar' | 'svg-spinners' | string;
					class?: string;
			  };
		/** Legacy name prop for backward compatibility */
		name?:
			| 'home'
			| 'user'
			| 'settings'
			| 'menu'
			| 'close'
			| 'search'
			| 'edit'
			| 'delete'
			| 'add'
			| 'check'
			| 'arrow-right'
			| 'arrow-left'
			| 'arrow-up'
			| 'arrow-down'
			| 'chevron-right'
			| 'chevron-left'
			| 'chevron-up'
			| 'chevron-down'
			| string;
		/** Override the global icon theme for this specific icon */
		theme?: 'mdi' | 'heroicons' | 'carbon' | 'solar' | 'svg-spinners' | string;
		/** Show all available icons */
		all?: boolean;
		/** Show remote icons (requires icons prop to be provided) */
		remote?: boolean;
		/** Array of icon names to display when all=true or remote=true */
		icons?: string[];
		role?: string;
		'aria-hidden'?: boolean | 'true' | 'false';
		'aria-label'?: string;
	}

	let {
		icon,
		name = '',
		theme,
		all = false,
		remote = false,
		icons = [],
		class: className = '',
		role = 'img',
		'aria-hidden': ariaHidden = true,
		'aria-label': ariaLabel,
		...props
	}: IconProps = $props();

	// Process hybrid icon prop to extract name, theme, and additional classes
	const processedIcon = $derived(() => {
		// Pattern to match icon-[theme--name] anywhere in the string; a set's name may have a dash (svg-spinners, #486)
		const iconPattern = /icon-\[([^\]]+?)--([^\]]+)\]/;
		const classMatch = className && className.match(iconPattern);

		if (classMatch) {
			// Use className as raw class when it matches the pattern
			return {
				name: '',
				theme: '',
				class: className,
				extraClasses: '',
				useRawClass: true
			};
		}

		// Handle object format: { name: "person", theme: "mdi", class: "custom" }
		if (icon && typeof icon === 'object') {
			return {
				name: icon.name || '',
				theme: icon.theme || theme,
				class: icon.class || '',
				extraClasses: '',
				useRawClass: false
			};
		}

		// Handle string format: "icon-[theme--name]" or "person"
		if (icon && typeof icon === 'string') {
			// Check for "icon-[theme--name]" pattern - use as raw class
			const match = icon.match(iconPattern);

			if (match) {
				// Split the string to separate icon class from additional classes
				const parts = icon.trim().split(/\s+/);
				const iconClass = parts[0]; // The icon-[...] part
				const additionalClasses = parts.slice(1).join(' '); // Everything else

				return {
					name: '',
					theme: '',
					class: iconClass,
					extraClasses: additionalClasses,
					useRawClass: true
				};
			}

			// Check for "theme--name" pattern in icon prop and convert to dynamic selector
			const themeNamePattern = /^([^-]+)--([^-]+)$/;
			const iconThemeNameMatch = icon.match(themeNamePattern);
			if (iconThemeNameMatch) {
				// Convert "devicon--linkedin" to "icon-[devicon--linkedin]"
				return {
					name: '',
					theme: '',
					class: `icon-[${icon}]`,
					extraClasses: '',
					useRawClass: true
				};
			}

			// Plain string like "person"
			return {
				name: icon,
				theme: theme,
				class: '',
				extraClasses: '',
				useRawClass: false
			};
		}

		// Fallback to legacy name prop
		return {
			name: name,
			theme: theme,
			class: '',
			extraClasses: '',
			useRawClass: false
		};
	});

	// Final computed values
	const finalName = $derived(processedIcon().useRawClass ? '' : processedIcon().name);
	const finalTheme = $derived(processedIcon().useRawClass ? '' : processedIcon().theme);
	const finalClass = $derived(processedIcon().class);
	const extraClasses = $derived(processedIcon().extraClasses || '');
	const useRawClass = $derived(processedIcon().useRawClass);

	// Fallback icons only for 'all' mode, not for 'remote' mode
	const fallbackIcons = [
		'home',
		'user',
		'settings',
		'menu',
		'close',
		'search',
		'edit',
		'delete',
		'add',
		'check',
		'arrow-right',
		'arrow-left',
		'arrow-up',
		'arrow-down',
		'chevron-right',
		'chevron-left',
		'chevron-up',
		'chevron-down'
	];

	// For 'all' mode: use provided icons or fallback
	// For 'remote' mode: only use provided icons (no fallback to prevent FOUC)
	const iconsToDisplay = $derived(remote ? icons : icons.length > 0 ? icons : fallbackIcons);

	// The look lands on what shows: the icon (or the spinner, or the sheet of every icon).
	const rootClass = $derived(
		all
			? `flex flex-wrap items-start gap-4 ${className}`
			: finalName === 'spinner'
				? `${finalClass} ${className}`
				: `${
						useRawClass
							? `${finalClass} ${extraClasses}`.trim()
							: `icon ${finalName ? `icon-${finalName}` : ''} ${finalClass}`
					} ${className}`
	);
</script>

<Component
	{...props}
	class={rootClass}
>
	{#snippet component({ props: attrs })}
		{#if all}
			<div {...attrs}>
				{#each iconsToDisplay as iconName}
					<i
						class="icon icon-{iconName}"
						data-icon-theme={theme}
						role="img"
						aria-hidden="true"
						title={iconName}
					></i>
				{/each}
			</div>
		{:else if finalName === 'spinner'}
			<!-- Custom spinner SVG -->
			<svg
				xmlns="http://www.w3.org/2000/svg"
				width="1em"
				height="1em"
				viewBox="0 0 24 24"
				{role}
				aria-hidden={ariaHidden}
				aria-label={ariaLabel}
				{...attrs as unknown as SVGAttributes<SVGSVGElement>}
			>
				<g stroke="currentColor">
					<circle
						cx="12"
						cy="12"
						r="9.5"
						fill="none"
						stroke-linecap="round"
						stroke-width="3"
					>
						<animate
							attributeName="stroke-dasharray"
							calcMode="spline"
							dur="1.5s"
							keySplines="0.42,0,0.58,1;0.42,0,0.58,1;0.42,0,0.58,1"
							keyTimes="0;0.475;0.95;1"
							repeatCount="indefinite"
							values="0 150;42 150;42 150;42 150"
						/>
						<animate
							attributeName="stroke-dashoffset"
							calcMode="spline"
							dur="1.5s"
							keySplines="0.42,0,0.58,1;0.42,0,0.58,1;0.42,0,0.58,1"
							keyTimes="0;0.475;0.95;1"
							repeatCount="indefinite"
							values="0;-16;-59;-59"
						/>
					</circle>
					<animateTransform
						attributeName="transform"
						dur="2s"
						repeatCount="indefinite"
						type="rotate"
						values="0 12 12;360 12 12"
					/>
				</g>
			</svg>
		{:else}
			<i
				data-icon-theme={useRawClass ? undefined : finalTheme}
				{role}
				aria-hidden={ariaHidden}
				aria-label={ariaLabel}
				{...attrs}
			></i>
		{/if}
	{/snippet}
</Component>
