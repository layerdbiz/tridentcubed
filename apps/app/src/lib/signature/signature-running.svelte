<script lang="ts">
	// The running campaign's note (#608): what a signature covered by a Campaign shows its owner, an Admin or not, in
	// the Banners of its Email Signature panel (signature-edit.svelte) and under its Preview's page
	// (signature-canvas.svelte), so nobody wonders why their own banner is not the one showing. It says the campaign's
	// name, the last day it shows and what comes back after: `Christmas is showing until Dec 25. Your own banner comes
	// back after.` (`toCampaignNote`, signature.campaign.ts). The server sends what it says to anyone who may open the
	// signature, and nothing else of the campaigns; with none running there is nothing to draw, and its place draws
	// no note.
	//
	// It is given what is running and nothing else. It starts from the library's base component, so its look is set
	// from outside: `color` and `appearance` (primary and lite unless told), their shorthands, `size` and `class`
	// land on its box.
	import { Component, type ComponentProps, Icon, toLook } from '@layerd/ui';
	import { toCampaignNote } from './signature.campaign';
	import type { CampaignRunningType } from './signature.types';

	export interface SignatureRunningProps extends Omit<ComponentProps, 'children' | 'label'> {
		/** The campaign whose banner the signature shows now. */
		running: CampaignRunningType;
	}

	let {
		running,
		color = 'primary',
		appearance = 'lite',
		class: className = '',
		...props
	}: SignatureRunningProps = $props();

	// A colour or appearance given as a shorthand wins over the defaults, as on any base component.
	const look = $derived(toLook(props, { color, appearance }));
</script>

<Component
	tag="p"
	role="status"
	{...props}
	color={look.color}
	appearance={look.appearance}
	class="flex items-start gap-2 rounded-2xl px-3 py-2 text-left text-xs leading-snug font-medium {className}"
>
	<Icon
		icon="icon-[mdi--bullhorn-outline]"
		class="mt-px size-4 shrink-0"
		aria-hidden="true"
	/>
	<span class="min-w-0">{toCampaignNote(running)}</span>
</Component>
