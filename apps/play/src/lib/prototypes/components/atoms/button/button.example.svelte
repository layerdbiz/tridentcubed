<!-- How Play draws a Button prototype (#684): one version of the Button (`piece`: Main, A, B or C, all in this folder) in
     every variant, size and look the apps use, so the versions can be flipped and compared. Every word is made up;
     Play is public. -->
<script lang="ts">
	import type { Component } from 'svelte';

	type ButtonExampleProps = {
		/** The version of the Button to draw. */
		piece: Component<Record<string, unknown>>;
	};

	let { piece: Piece }: ButtonExampleProps = $props();

	const SIZES = ['xxs', 'xs', 'sm', 'md', 'lg', 'xl'];
	const LOOKS = [
		{ color: 'primary', appearance: 'heavy' },
		{ color: 'primary', appearance: 'lite' },
		{ color: 'base', appearance: 'outline' },
		{ color: 'neutral', appearance: 'ghost' },
		{ color: 'danger', appearance: 'lite' }
	];
</script>

<div
	class="flex flex-col gap-6 p-4"
	data-testid="buttons"
>
	<section class="flex flex-wrap items-center gap-3">
		<Piece label="Save" />
		<Piece
			label="Save"
			icon="icon-[mdi--content-save]"
		/>
		<Piece
			label="Next"
			iconEnd="icon-[mdi--arrow-right]"
		/>
		<Piece
			label="Next"
			icon="icon-[mdi--content-save]"
			reverse
		/>
		<Piece
			label="Sort"
			icon="icon-[mdi--sort]"
			iconEnd="icon-[mdi--chevron-down]"
		/>
		<Piece
			icon="icon-[mdi--close]"
			aria-label="Close"
		/>
		<Piece
			label="Page"
			icon="icon-[mdi--file-document-outline]"
			variant="icon text"
			direction="vertical"
		/>
		<Piece
			label="Projects"
			href="/projects"
			icon="icon-[mdi--folder]"
		/>
		<Piece
			label="Pick"
			type="checkbox"
			name="pick"
			icon="icon-[mdi--check]"
		/>
		<Piece
			label="One"
			type="radio"
			name="which"
			value="one"
		/>
	</section>

	{#each SIZES as size (size)}
		<section class="flex flex-wrap items-center gap-3">
			<Piece
				label="Save"
				{size}
			/>
			<Piece
				label="Save"
				icon="icon-[mdi--content-save]"
				{size}
			/>
			<Piece
				label="Next"
				iconEnd="icon-[mdi--arrow-right]"
				{size}
			/>
			<Piece
				icon="icon-[mdi--close]"
				aria-label="Close"
				{size}
			/>
		</section>
	{/each}

	<section class="flex flex-wrap items-center gap-3">
		{#each LOOKS as look (look.color + look.appearance)}
			<Piece
				label="Save"
				icon="icon-[mdi--content-save]"
				{...look}
			/>
		{/each}
	</section>

	<section class="flex w-80 flex-col gap-3">
		<Piece
			label="Sign in"
			width="full"
			color="primary"
			appearance="heavy"
		/>
		<Piece
			label="Settings"
			icon="icon-[mdi--cog]"
			width="full"
		/>
		<Piece
			label="Menu item"
			icon="icon-[mdi--cog]"
			width="full"
			align="start"
		/>
		<Piece
			label="Centred"
			icon="icon-[mdi--cog]"
			width="full"
			align="center"
		/>
		<Piece
			label="Sort"
			icon="icon-[mdi--sort]"
			iconEnd="icon-[mdi--chevron-down]"
			width="full"
		/>
		<Piece
			label="No padding"
			padding="none"
		/>
	</section>
</div>
