<script lang="ts">
	// The Banner library (#625): the banners an Admin uploads and names in the app, in the Banners section of any Email
	// Signature panel (signature-edit.svelte draws it when the server sent the library, which it does for an Admin
	// only). It lists the three folders in order, Banner, Campaign and Yearly, and in each its banners by file name,
	// each with its small picture, its file name and its link; then Add banner, which opens the window a banner is added
	// in (signature-banner.svelte). Everyone picks from the library in their Banner drop-down; the Google Drive banners
	// still show there beside it.
	//
	// It is given the signature's state and nothing else: whether its window is open is its own. It starts from the
	// library's base component, so its look is set from outside: `class` and the base props land on its box.
	import { Button, Component, type ComponentProps, ListRow } from '@layerd/ui';
	import { SignatureBanner, type SignatureState, toBannerAddress, toBannerFolders } from '#lib/app';

	export interface SignatureLibraryProps extends Omit<ComponentProps, 'children' | 'label'> {
		/** The signature shown, whose state holds the library and adds a banner to it. */
		signature: SignatureState;
	}

	let { signature, class: className = '', ...props }: SignatureLibraryProps = $props();

	const PICTURE =
		'h-9 w-24 shrink-0 rounded-lg bg-neutral-100 object-cover ring-1 ring-secondary/10';

	const folders = $derived(toBannerFolders(signature.library ?? []));
	let isAdding = $state(false);
</script>

<Component
	tag="section"
	{...props}
	class="space-y-3 {className}"
	aria-label="Banner library"
>
	<p>
		<b class="block text-sm text-secondary">Banner library</b>
		<span class="text-xs text-base-500"
			>The banners anyone can pick for their signature, each with its own link. Only Admins see
			this.</span
		>
	</p>
	{#each folders as { folder, label, banners } (folder)}
		<div class="space-y-1">
			<b class="block px-2 text-xs text-base-500">{label}</b>
			<ul
				class="space-y-1"
				aria-label={label}
			>
				{#each banners as banner (banner.id)}
					<li>
						<ListRow
							class="rounded-2xl px-2 py-2 text-sm text-base-600"
							labelClass="font-semibold text-secondary"
							label={banner.file}
							note={banner.link}
						>
							{#snippet start()}<img
									class={PICTURE}
									src={toBannerAddress(banner.folder, banner.file)}
									alt=""
								/>{/snippet}
						</ListRow>
					</li>
				{/each}
			</ul>
			{#if !banners.length}
				<p class="px-2 text-xs text-base-400">No banners yet.</p>
			{/if}
		</div>
	{/each}
	<Button
		secondary
		lite
		sm
		width="full"
		icon="icon-[mdi--plus]"
		label="Add banner"
		onclick={() => {
			signature.problem = '';
			isAdding = true;
		}}
	/>
</Component>

{#if isAdding}
	<SignatureBanner
		{signature}
		onclose={() => (isAdding = false)}
	/>
{/if}
