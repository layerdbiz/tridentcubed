<script lang="ts">
	import { Section } from '@layerd/ui';
	import { Cta, Legal, LEGAL_DOCUMENTS } from '#lib/app';

	const { title } = LEGAL_DOCUMENTS.privacy;
</script>

<svelte:head>
	<title>{title} | Trident Cubed</title>
</svelte:head>

<Section
	divider="bottom"
	dividerBottom={{ svg: 'text-base-950' }}
	container="mx-auto w-full max-w-3xl !pt-36"
>
	<Legal kind="privacy" />
</Section>

<Cta
	href="/#Contact"
	location="legal_page_cta"
/>
