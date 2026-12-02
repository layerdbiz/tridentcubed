<script lang="ts">
	// The window an Admin changes a campaign in (#603, #606), opened from the Campaigns list
	// (signature-campaigns.svelte). For now it holds the company banner, the banner every signature shows when it
	// has no banner of its own: its Banner, picked from the company's banners in the Email Banners folder or uploaded
	// here with Add new, and its Link, where a tap on it takes a reader. A pick brings that banner's own link. Save
	// hands the change to the signature's state, which the server keeps and answers; the window closes once it is
	// kept and says why when it is not. Every input has its help ? (`campaign.<input>`). A scheduled campaign's
	// inputs (its name, days and who it is for) join this form (#607).
	import { Button, Dialog, Input, Select } from '@layerd/ui';
	import { getRows } from '#lib';
	import type { SignatureState } from './signature.state.svelte';
	import type { CampaignSaveType, ChoiceType } from './signature.types';

	let {
		signature,
		campaign = $bindable(),
		onclose
	}: {
		signature: SignatureState;
		/** The campaign as it is being changed: what Save sends. */
		campaign: CampaignSaveType;
		onclose: () => void;
	} = $props();

	const rows = getRows();

	const LINK = {
		type: 'url',
		inputmode: 'url',
		autocomplete: 'off',
		autocapitalize: 'off',
		spellcheck: false
	} as const;

	// The banners uploaded in this window, offered at once; the server offers one again once a campaign is set to it.
	let uploads = $state<ChoiceType[]>([]);
	// The file input Add new opens, out of sight.
	let picker: HTMLInputElement | undefined;
	function keepPicker(node: HTMLInputElement) {
		picker = node;
		return () => {
			picker = undefined;
		};
	}

	const banners = $derived.by(() => {
		const offered = signature.campaigns?.banners ?? [];
		const known = new Set(offered.map((each) => each.source));
		return [...offered, ...uploads.filter((each) => !known.has(each.source))];
	});
	const chosen = $derived(banners.find((each) => each.source === campaign.banner));
	const isSaving = $derived(signature.busy === 'campaign');
	const isUploading = $derived(signature.uploading === 'campaign');

	// A banner picked brings its own link; one with none, an upload, keeps the link there is.
	function pick(source: string) {
		const banner = banners.find((each) => each.source === source);
		if (!banner) return;
		campaign.banner = source;
		if (banner.link) campaign.link = banner.link;
	}

	async function upload(files: FileList | null) {
		const [file] = files ?? [];
		if (!file) return;
		const banner = await signature.uploadCampaign(file);
		if (!banner) return;
		uploads.push(banner);
		pick(banner.source);
	}

	async function save() {
		const isKept = await signature.saveCampaign({ ...campaign, link: campaign.link.trim() });
		if (isKept) onclose();
	}
</script>

<Dialog
	label="Company Banner"
	{onclose}
>
	<!-- The browser's own check would stop a link typed without its https; the server completes it and says what is not an address. -->
	<form
		class="space-y-4"
		novalidate
		onsubmit={(event) => {
			event.preventDefault();
			void save();
		}}
	>
		<p>
			<b class="block text-lg text-secondary">Company Banner</b>
			<span class="text-sm text-base-500">
				Every signature with no banner of its own shows it. Emails already sent show the new one
				too.
			</span>
		</p>
		{#if chosen}
			<img
				class="max-h-40 w-full rounded-xl bg-neutral-100 object-contain ring-1 ring-secondary/10"
				src={chosen.preview}
				alt={chosen.label}
			/>
		{/if}
		<Select
			label="Banner"
			icon="icon-[mdi--image-outline]"
			options={banners.map((banner) => ({
				value: banner.source,
				label: banner.label,
				image: banner.preview
			}))}
			value={campaign.banner}
			help={rows.helpOf('campaign.banner')}
			disabled={isUploading}
			onadd={() => picker?.click()}
			onpick={pick}
		/>
		<input
			class="hidden"
			type="file"
			accept="image/*"
			aria-label="Upload a banner"
			{@attach keepPicker}
			onchange={(event) => {
				void upload(event.currentTarget.files);
				event.currentTarget.value = '';
			}}
		/>
		<Input
			label="Link"
			{...LINK}
			bind:value={campaign.link}
			help={rows.helpOf('campaign.link')}
		/>
		{#if isUploading}
			<p
				class="text-sm text-base-500"
				role="status"
			>
				Uploading the banner…
			</p>
		{/if}
		{#if signature.problem}
			<p
				class="text-sm text-danger-600"
				role="alert"
			>
				{signature.problem}
			</p>
		{/if}
		<Button
			primary
			heavy
			sm
			width="full"
			type="submit"
			disabled={isSaving || isUploading || !campaign.banner}
			label={isSaving ? 'Saving…' : 'Save'}
		/>
	</form>
</Dialog>
