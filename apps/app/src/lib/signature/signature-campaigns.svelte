<script lang="ts">
	// The Campaigns list (#603, #606): what an Admin sets for everyone's email signature, in the Banners section of
	// any Email Signature panel (signature-edit.svelte draws it when the server sent the campaigns, which it does for
	// an Admin only). Each row is a banner and who it is for; a tap opens its window (signature-campaign.svelte). For
	// now it holds its last row alone, "Everyone else": the company banner, which every signature with no banner of
	// its own shows. The scheduled campaigns' rows go above it, with Add campaign (#607).
	//
	// It is given the signature's state and nothing else: which rows there are, which one is open and what its
	// window sends are its own. It starts from the library's base component, so its look is set from outside:
	// `class` and the base props land on its box.
	import { Component, type ComponentProps, ListRow } from '@layerd/ui';
	import SignatureCampaign from './signature-campaign.svelte';
	import type { SignatureState } from './signature.state.svelte';
	import type { CampaignSaveType } from './signature.types';

	export interface SignatureCampaignsProps extends Omit<ComponentProps, 'children' | 'label'> {
		/** The signature shown, whose state holds the campaigns and saves a change to them. */
		signature: SignatureState;
	}

	let { signature, class: className = '', ...props }: SignatureCampaignsProps = $props();

	const company = $derived(signature.campaigns?.company);

	// The campaign open in its window, as it is being changed there.
	let editing = $state<CampaignSaveType>();

	function editCompany() {
		if (!company) return;
		signature.problem = '';
		editing = { kind: 'default', banner: company.source, link: company.link };
	}
</script>

{#if company}
	<Component
		tag="section"
		{...props}
		class="space-y-2 {className}"
		aria-label="Campaigns"
	>
		<p>
			<b class="block text-sm text-secondary">Campaigns</b>
			<span class="text-xs text-base-500"
				>The company banner shows under every signature with no banner of its own. Only Admins see
				this.</span
			>
		</p>
		<ul class="space-y-1">
			<li>
				<ListRow
					tag="button"
					type="button"
					class="rounded-2xl px-2 py-2 text-sm text-base-600 transition hover:bg-secondary/[0.04]"
					labelClass="font-semibold text-secondary"
					label="Everyone else"
					note={company.label}
					onclick={editCompany}
				>
					{#snippet start()}<img
							class="h-9 w-24 shrink-0 rounded-lg bg-neutral-100 object-cover ring-1 ring-secondary/10"
							src={company.preview}
							alt=""
						/>{/snippet}
					{#snippet end()}<span class="icon-[mdi--chevron-right] size-5 shrink-0 text-base-400"
						></span>{/snippet}
				</ListRow>
			</li>
		</ul>
	</Component>
{/if}

{#if editing}
	<SignatureCampaign
		{signature}
		bind:campaign={editing}
		onclose={() => (editing = undefined)}
	/>
{/if}
