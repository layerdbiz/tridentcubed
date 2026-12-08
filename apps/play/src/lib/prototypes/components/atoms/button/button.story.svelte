<!-- The Button's Stories (#684): one version of the Button (`component`: Main or a lettered idea, all in this folder)
     as the apps use it, then in every value of its sizes, looks and variants, read from its own types, so the
     versions can be flipped and compared. Every word is made up; Play is public. -->
<script lang="ts">
	import type { Component as PieceType } from 'svelte';
	import { Story } from '#lib/components';

	type ButtonStoryProps = {
		/** The version of the Button to draw. */
		component: PieceType<Record<string, unknown>>;
	};

	let { component: Button }: ButtonStoryProps = $props();
</script>

<div class="flex flex-col gap-8 p-4">
	<Story title="As the apps use it">
		<div class="flex flex-wrap items-center gap-3">
			<Button label="Save" />
			<Button
				label="Save"
				icon="icon-[mdi--content-save]"
			/>
			<Button
				label="Next"
				iconEnd="icon-[mdi--arrow-right]"
			/>
			<Button
				label="Next"
				icon="icon-[mdi--content-save]"
				reverse
			/>
			<Button
				label="Sort"
				icon="icon-[mdi--sort]"
				iconEnd="icon-[mdi--chevron-down]"
			/>
			<Button
				icon="icon-[mdi--close]"
				aria-label="Close"
			/>
			<Button
				label="Page"
				icon="icon-[mdi--file-document-outline]"
				direction="vertical"
			/>
			<Button
				label="Projects"
				href="/projects"
				icon="icon-[mdi--folder]"
			/>
		</div>
	</Story>

	<Story
		title="Sizes"
		base={['size']}
	>
		{#snippet children(props)}
			<div class="flex flex-wrap items-center gap-2">
				<Button
					{...props}
					label="Save"
				/>
				<Button
					{...props}
					label="Save"
					icon="icon-[mdi--content-save]"
				/>
				<Button
					{...props}
					icon="icon-[mdi--close]"
					aria-label="Close"
				/>
			</div>
		{/snippet}
	</Story>

	<Story
		title="Colours in every look"
		base={['appearance', 'color']}
		combine
	>
		{#snippet children(props)}
			<Button
				{...props}
				label="Save"
				icon="icon-[mdi--content-save]"
			/>
		{/snippet}
	</Story>

	<Story
		title="Its variants"
		props={['variant']}
	>
		{#snippet children(props)}
			<Button
				{...props}
				label="Sort"
				icon="icon-[mdi--sort]"
				iconEnd="icon-[mdi--chevron-down]"
			/>
		{/snippet}
	</Story>

	<Story
		title="Its directions"
		props={['direction']}
	>
		{#snippet children(props)}
			<Button
				{...props}
				label="Page"
				icon="icon-[mdi--file-document-outline]"
			/>
		{/snippet}
	</Story>

	<Story title="Full width">
		<div class="flex w-80 flex-col gap-3">
			<Button
				label="Sign in"
				width="full"
				color="primary"
				appearance="heavy"
			/>
			<Button
				label="Settings"
				icon="icon-[mdi--cog]"
				width="full"
			/>
			<Button
				label="Menu item"
				icon="icon-[mdi--cog]"
				width="full"
				align="start"
			/>
			<Button
				label="Centred"
				icon="icon-[mdi--cog]"
				width="full"
				align="center"
			/>
			<Button
				label="Sort"
				icon="icon-[mdi--sort]"
				iconEnd="icon-[mdi--chevron-down]"
				width="full"
			/>
			<Button
				label="No padding"
				padding="none"
			/>
		</div>
	</Story>
</div>
