<script lang="ts">
	// The Campaigns list (#603, #606, #607): what an Admin sets for everyone's email signature, in the Banners section
	// of any Email Signature panel (signature-edit.svelte draws it when the server sent the campaigns, which it does
	// for an Admin only). It reads top to bottom in the order the banners win: each scheduled campaign, a one-time one
	// before a yearly one, with its banner, its days, who it is for and a mark while it runs; then its last row,
	// "Everyone else": the company banner, which every signature with no banner of its own shows. A tap on a row
	// opens its window (signature-campaign.svelte), and Add campaign opens an empty one.
	//
	// It is given the signature's state and nothing else: which rows there are, which one is open and what its
	// window sends are its own. It starts from the library's base component, so its look is set from outside:
	// `class` and the base props land on its box.
	import { Button, Chip, Component, type ComponentProps, ListRow } from '@layerd/ui';
	import { CAMPAIGN_COMPANY } from '#lib';
	import SignatureCampaign from './signature-campaign.svelte';
	import { toCampaignAudience, toCampaignDays, toCampaignOrder } from './signature.campaign';
	import { isLiveRunning, toLiveDay } from './signature.live';
	import type { SignatureState } from './signature.state.svelte';
	import type { CampaignDraftType, CampaignType } from './signature.types';

	export interface SignatureCampaignsProps extends Omit<ComponentProps, 'children' | 'label'> {
		/** The signature shown, whose state holds the campaigns and saves a change to them. */
		signature: SignatureState;
	}

	let { signature, class: className = '', ...props }: SignatureCampaignsProps = $props();

	const ROW = 'rounded-2xl px-2 py-2 text-sm text-base-600 transition hover:bg-secondary/[0.04]';
	const PICTURE =
		'h-9 w-24 shrink-0 rounded-lg bg-neutral-100 object-cover ring-1 ring-secondary/10';

	const company = $derived(signature.campaigns?.company);
	const signatures = $derived(signature.campaigns?.signatures ?? []);
	const scheduled = $derived(toCampaignOrder(signature.campaigns?.scheduled ?? []));
	// The team's day as the list is drawn, which says which campaigns run now.
	const today = toLiveDay(new Date());

	// A new campaign: a one-time one for everyone, with its name, banner and days still to set.
	const EMPTY: CampaignDraftType = {
		kind: 'once',
		name: '',
		banner: '',
		link: '',
		start: '',
		end: '',
		isEveryone: true,
		picked: [],
		leftOut: []
	};

	// The campaign open in its window, as it is being changed there.
	let editing = $state<CampaignDraftType>();

	function open(draft: CampaignDraftType) {
		signature.problem = '';
		editing = draft;
	}

	function editCompany() {
		if (company)
			open({ ...EMPTY, kind: CAMPAIGN_COMPANY, banner: company.source, link: company.link });
	}

	function edit(campaign: CampaignType) {
		const { id, kind, name, banner, link, start, end, isEveryone, picked, leftOut } = campaign;
		open({ ...EMPTY, id, kind, name, banner, link, start, end, isEveryone, picked, leftOut });
	}
</script>

{#snippet chevron()}<span class="icon-[mdi--chevron-right] size-5 shrink-0 text-base-400"
	></span>{/snippet}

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
				>A campaign’s banner covers each signature it is for while it runs. The company banner shows
				under every signature with no banner of its own. Only Admins see this.</span
			>
		</p>
		<ul class="space-y-1">
			{#each scheduled as campaign (campaign.id)}
				<li>
					<ListRow
						tag="button"
						type="button"
						class={ROW}
						labelClass="font-semibold text-secondary"
						label={campaign.name}
						note={toCampaignDays(campaign)}
						onclick={() => edit(campaign)}
					>
						{#snippet start()}<img
								class={PICTURE}
								src={campaign.preview}
								alt=""
							/>{/snippet}
						<!-- Who it is for has a line of its own: beside the days it was cut short on a phone. -->
						<span class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.75em] text-base-500">
							<span class="truncate">{toCampaignAudience(campaign, signatures)}</span>
							{#if isLiveRunning(campaign, today)}
								<Chip
									primary
									lite
									xs
									label="Running now"
								/>
							{/if}
						</span>
						{#snippet end()}{@render chevron()}{/snippet}
					</ListRow>
				</li>
			{/each}
			<li>
				<ListRow
					tag="button"
					type="button"
					class={ROW}
					labelClass="font-semibold text-secondary"
					label="Everyone else"
					note={company.label}
					onclick={editCompany}
				>
					{#snippet start()}<img
							class={PICTURE}
							src={company.preview}
							alt=""
						/>{/snippet}
					{#snippet end()}{@render chevron()}{/snippet}
				</ListRow>
			</li>
		</ul>
		<Button
			secondary
			lite
			sm
			width="full"
			icon="icon-[mdi--plus]"
			label="Add campaign"
			onclick={() => open({ ...EMPTY })}
		/>
	</Component>
{/if}

{#if editing}
	<SignatureCampaign
		{signature}
		bind:campaign={editing}
		onclose={() => (editing = undefined)}
	/>
{/if}
