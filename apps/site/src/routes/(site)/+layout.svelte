<script>
	import '../../app.css';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import {
		Metadata,
		Theme,
		Header,
		Footer,
		Copyright,
		Container,
		Nav,
		Button,
		Logo,
		Toggle,
		Link,
		Image,
		scroll,
		trackEvent,
		Mq,
		mq,
		navigationState
	} from '@layerd/ui';
	import {
		LegalDialog,
		LEGAL_DOCUMENTS,
		LEGAL_KINDS,
		configureAds,
		reportPhoneTap,
		toLegalHref
	} from '#lib/app';
	let { children } = $props();

	onMount(configureAds);

	/**
	 * Opens a footer legal link in the dialog; modified clicks open the route as usual.
	 * @param {MouseEvent} event
	 * @param {import('#lib/app').LegalKind} kind
	 */
	function openLegal(event, kind) {
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
			return;
		event.preventDefault();
		goto(toLegalHref(kind), {
			shallow: true,
			state: { legal: kind },
			replace: Boolean(page.state.legal)
		});
	}
	let navOpen = $state(false);

	// Use page.url for dynamic URLs (works in browser)
	// During prerender, these will be placeholders but that's expected
	const canonicalUrl = page.url.href;
	const siteOrigin = page.url.origin;

	// ✅ READ REACTIVE STATE BEFORE ANY AWAITS - This prevents reactivity loss!
	let currentHash = $derived(navigationState.currentHash);
	let activeSection = $derived(navigationState.activeSection);
	let stickyActiveSection = $derived(navigationState.stickyActiveSection);

	let headerElement = $state();

	// Only the home page has the dark hero photo behind a see-through header
	let isHome = $derived(page.route.id === '/(site)');

	// Navigation links configuration
	const links = [
		{ href: '#Home', label: 'Home' },
		{ href: '#About', label: 'About' },
		{
			href: '#Services',
			label: 'Services',
			type: 'dropdown',
			children: [
				{ href: '#Earth', label: 'Earth' },
				{ href: '#Wind', label: 'Wind' },
				{ href: '#Fire', label: 'Fire' },
				{ href: '#Water', label: 'Water' }
			]
		},
		{ href: '#Contact', label: 'Contact' },
		{ href: '#FAQ', label: 'FAQ' }
	];

	/** @param {string} label */
	function toLinkEventName(label) {
		const normalizedLabel = label
			.toLowerCase()
			.trim()
			.replace(/[^a-z0-9]+/g, '_')
			.replace(/^_+|_+$/g, '');

		return `click_${normalizedLabel}_link`;
	}
</script>

<svelte:head>
	<!-- Google tag (gtag.js) -->
	<script
		async
		src="https://www.googletagmanager.com/gtag/js?id=G-RZC3M03LR7"
	></script>

	<script>
		window.dataLayer = window.dataLayer || [];
		function gtag() {
			dataLayer.push(arguments);
		}
		gtag('js', new Date());
		gtag('config', 'G-RZC3M03LR7');
	</script>

	<!-- SEO -->
	<title>Trident Cubed | Marine Surveying & Engineering Services</title>
	<meta
		name="description"
		content="Trident Cubed provides global marine surveying, engineering, and port captain services. Based in Houston with 96+ years combined expertise, we operate across 2,000+ ports worldwide."
	/>
	<meta
		name="keywords"
		content="marine surveying, port captain, marine engineering, cargo inspections, logistics, marine warranty surveyors, Houston maritime services, global port operations"
	/>
	<meta
		property="og:title"
		content="Trident Cubed | Marine Surveying & Engineering Services"
	/>
	<meta
		property="og:description"
		content="Trident Cubed delivers trusted expertise in marine surveys, engineering planning, and port captain supervision. Comprehensive services across 2,000+ ports worldwide."
	/>
	<meta
		property="og:type"
		content="website"
	/>
	<meta
		name="viewport"
		content="width=device-width, initial-scale=1, user-scalable=no"
	/>
	<link
		rel="icon"
		href="/favicon.svg"
	/>
	<meta
		property="og:url"
		content={canonicalUrl}
	/>
	<meta
		property="og:image"
		content="{siteOrigin}/og.webp"
	/>
	<meta
		property="og:image:width"
		content="1200"
	/>
	<meta
		property="og:image:height"
		content="630"
	/>
	<meta
		property="og:image:alt"
		content="Trident Cubed | Marine Surveying & Engineering Services"
	/>
	<!-- Preload critical background image -->
	<link
		rel="preload"
		as="image"
		href="/photos/houston-night.webp"
		fetchpriority="high"
	/>
</svelte:head>

<!-- Hosts the Bucket once for every page here that reads `mq` (ADR 0002) -->
<Mq />

<!-- <Metadata /> -->
<!-- Hidden image to keep background cached in memory -->
<img
	src="/photos/houston-night.webp"
	alt=""
	aria-hidden="true"
	loading="eager"
	fetchpriority="high"
	style="position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; z-index: -9999;"
/>

<Header
	fixed
	appearance={navOpen ? 'glass' : scroll.top && isHome ? 'ghost' : 'glass'}
	invert
	class="relative grid grid-cols-[auto_minmax(0,1fr)] grid-rows-1 gap-x-4 rounded-4xl p-2 lg:grid-cols-[auto_minmax(0,1fr)] lg:grid-rows-1 lg:p-2 {navOpen
		? 'grid-rows-[auto_auto]'
		: ''}"
>
	<Logo
		name="Trident Cubed"
		class="size-11 shrink-0 items-start text-lg lg:col-start-1 lg:row-start-1 lg:size-11"
	/>
	<Nav bind:navOpen>
		{#each links as link (link.href)}
			<Link
				href={isHome ? link.href : `/${link.href}`}
				onclick={trackEvent({
					name: toLinkEventName(link.label),
					location: 'website_header_navigation',
					label: link.label,
					href: link.href
				})}
				{currentHash}
				{activeSection}
				{stickyActiveSection}>{link.label}</Link
			>
		{/each}

		<!-- Phone menu only; on desktop these sit in the footer -->
		<div class="contents lg:hidden">
			{#each LEGAL_KINDS as kind (kind)}
				<Link
					href={toLegalHref(kind)}
					onclick={(/** @type {MouseEvent} */ event) => openLegal(event, kind)}
					>{LEGAL_DOCUMENTS[kind].title}</Link
				>
			{/each}
		</div>

		<Theme
			ghost
			invert
			class="ml-9 justify-self-start lg:ml-0 lg:justify-self-center"
		/>
		<Button
			size="sm"
			primary
			href="tel:+14095432725"
			variant="icon text"
			icon="icon-[mdi--phone]"
			label="Call Us"
			class="w-full lg:w-14"
			onclick={trackEvent({
				name: 'click_call_us',
				location: 'website_header',
				label: 'Call Us Button',
				href: 'tel:+14095432725'
			})}
		/>
	</Nav>
</Header>

<svelte:document onclick={reportPhoneTap} />

<main class="container flex flex-col">
	{@render children()}
</main>

<Footer class="dark relative overflow-clip py-10">
	<Container class="mt-6 flex translate-y-6 flex-col items-center md:flex-row md:justify-between">
		<div class="flex flex-col items-center justify-center gap-4 md:flex-row md:items-center">
			<Logo class="size-11" />
			<div class="flex flex-col items-center gap-2 md:items-start md:gap-1">
				<Copyright
					year="2020"
					name="Trident Cubed Solutions"
					type="llc"
					class="py-0! text-sm text-primary-50"
				/>
				<nav
					aria-label="Legal"
					class="flex items-center gap-3 text-sm"
				>
					{#each LEGAL_KINDS as kind, index (kind)}
						{#if index > 0}
							<span
								class="h-3.5 w-px bg-white/30"
								aria-hidden="true"
							></span>
						{/if}
						<a
							href={toLegalHref(kind)}
							class="text-primary-200 underline-offset-4 hover:text-white hover:underline"
							onclick={(event) => openLegal(event, kind)}>{LEGAL_DOCUMENTS[kind].title}</a
						>
					{/each}
				</nav>
			</div>
		</div>
		<div class="mt-2 flex lg:mt-0">
			<Button
				lg
				variant="icon"
				href="https://www.facebook.com/TridentCubed"
				icon="icon-[mdi--facebook]"
				onclick={trackEvent({
					name: 'click_social_facebook',
					location: 'website_footer_social',
					label: 'Facebook',
					href: 'https://www.facebook.com/TridentCubed'
				})}
				ghost
				external
				class="-mx-2 text-primary-50 hover:text-primary-200"
			/>
			<Button
				lg
				variant="icon"
				href="https://www.linkedin.com/company/trident-cubed-solutions"
				icon="icon-[mdi--linkedin]"
				onclick={trackEvent({
					name: 'click_social_linkedin',
					location: 'website_footer_social',
					label: 'LinkedIn',
					href: 'https://www.linkedin.com/company/trident-cubed-solutions'
				})}
				ghost
				external
				class="-mx-2 text-primary-50 hover:text-primary-200"
			/>
			<Button
				lg
				variant="icon"
				href="https://wa.me/15705751179"
				icon="icon-[mdi--whatsapp]"
				onclick={trackEvent({
					name: 'click_social_whatsapp',
					location: 'website_footer_social',
					label: 'WhatsApp',
					href: 'https://wa.me/15705751179'
				})}
				ghost
				external
				class="-mx-2 text-primary-50 hover:text-primary-200"
			/>
		</div>
	</Container>

	<!-- blue radial gradient -->
	<Image
		bg
		class="absolute bottom-0 mx-auto size-full mask-t-from-0% mask-t-to-100%"
		overlay="bg-radial from-primary to-transparent from-0% to-80% bg-black scale-y-200 translate-y-1/2"
	/>
</Footer>

<LegalDialog />

<style lang="postcss">
	@reference '#ui.css';

	:global {
		.nav .link:not(.logo),
		.nav .link.toggle:not(.link.toggle-trigger) {
			@apply md:flex! md:h-[calc(100%+1rem)];
		}
	}
</style>
