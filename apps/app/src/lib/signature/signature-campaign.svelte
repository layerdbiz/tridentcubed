<script lang="ts">
	// The window an Admin adds or changes a campaign in (#603, #606, #607), opened from the Campaigns list
	// (signature-campaigns.svelte). A campaign has its Name, its Banner, picked from the company's banners in the
	// Email Banners folder or uploaded here with Add new, its Link, where a tap on it takes a reader (a pick brings
	// that banner's own link), the days it Starts and Ends, both included, whether it Repeats every year, and who it
	// is For: everyone, with every signature ticked and one unticked to leave it out, or only the ones ticked. The
	// company banner, the banner every signature shows when it has no banner of its own, is the same window with its
	// Banner and Link alone.
	//
	// Where the campaign clashes with another of its kind (their days overlap and they share a signature), the window
	// names who they share and asks which one those signatures should see: this one, unless the Admin picks the
	// other, or picked it before. Save hands the change to the signature's state, which the server keeps and answers;
	// the window closes once it is kept and says why when it is not. Delete asks first, with the app's own confirm.
	// Every input has its help ? (`campaign.<input>`).
	import { Button, Dialog, Input, Select } from '@layerd/ui';
	import { CAMPAIGN_COMPANY, getLook, getRows } from '#lib';
	import { toCampaignClashes, toCampaignNames, toCampaignProblem } from './signature.campaign';
	import type { SignatureState } from './signature.state.svelte';
	import type {
		CampaignDraftType,
		CampaignSaveType,
		CampaignScheduleType,
		ChoiceType
	} from './signature.types';

	let {
		signature,
		campaign = $bindable(),
		onclose
	}: {
		signature: SignatureState;
		/** The campaign as it is being changed here. */
		campaign: CampaignDraftType;
		onclose: () => void;
	} = $props();

	const look = getLook();
	const rows = getRows();

	const LINK = {
		type: 'url',
		inputmode: 'url',
		autocomplete: 'off',
		autocapitalize: 'off',
		spellcheck: false
	} as const;
	const REPEATS = [
		{ value: 'once', label: 'Once', note: 'These days only' },
		{ value: 'yearly', label: 'Every year', note: 'The same days each year' }
	];
	const AUDIENCES = [
		{ value: 'everyone', label: 'Everyone', note: 'New people join by themselves' },
		{ value: 'picked', label: 'Only the ones I pick', note: 'Nobody is added later' }
	];

	// The banners uploaded in this window, offered at once; the server offers one again once a campaign is set to it.
	let uploads = $state<ChoiceType[]>([]);
	// What is missing, found before anything is sent.
	let missing = $state('');
	// The Admin's pick between this campaign and each one it clashes with, by the other's id: whether this one wins.
	let picks = $state<Record<string, boolean>>({});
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
	const signatures = $derived(signature.campaigns?.signatures ?? []);

	// The campaign as it would be saved; none for the company banner, which has no days and covers no one by name.
	const schedule = $derived.by((): CampaignScheduleType | undefined => {
		const { kind, name, link, ...rest } = campaign;
		return kind === CAMPAIGN_COMPANY
			? undefined
			: { ...rest, kind, name: name.trim(), link: link.trim() };
	});
	const title = $derived(
		!schedule ? 'Company Banner' : schedule.id ? 'Campaign' : 'Add a Campaign'
	);
	// The signatures ticked: for everyone, all but those left out; else those picked.
	const ticked = $derived(
		campaign.isEveryone
			? signatures.map((each) => each.owner).filter((owner) => !campaign.leftOut.includes(owner))
			: campaign.picked
	);
	const clashes = $derived(
		schedule
			? toCampaignClashes(schedule, signature.campaigns?.scheduled ?? [], signatures).map(
					(clash) => ({ ...clash, isWinning: picks[clash.campaign.id] ?? clash.isWinning })
				)
			: []
	);

	// A banner picked brings its own link; one with none, an upload, keeps the link there is.
	function pick(source: string) {
		const banner = banners.find((each) => each.source === source);
		if (!banner) return;
		campaign.banner = source;
		if (banner.link) campaign.link = banner.link;
	}

	// A tick on or off: for everyone it leaves that signature out or takes it back, else it picks or drops it.
	function tick(owner: string) {
		const list = campaign.isEveryone ? 'leftOut' : 'picked';
		campaign[list] = campaign[list].includes(owner)
			? campaign[list].filter((each) => each !== owner)
			: [...campaign[list], owner];
	}

	async function upload(files: FileList | null) {
		const [file] = files ?? [];
		if (!file) return;
		const banner = await signature.uploadCampaign(file);
		if (!banner) return;
		uploads.push(banner);
		pick(banner.source);
	}

	function toSave(): CampaignSaveType {
		if (!schedule)
			return { kind: CAMPAIGN_COMPANY, banner: campaign.banner, link: campaign.link.trim() };
		const losesTo = clashes.filter((each) => !each.isWinning).map((each) => each.campaign.id);
		return { ...schedule, losesTo };
	}

	async function save() {
		missing = schedule ? toCampaignProblem(schedule) : '';
		if (missing) return;
		if (await signature.saveCampaign(toSave())) onclose();
	}

	function remove() {
		const id = campaign.id;
		if (!id) return;
		look.confirm({
			title: `Delete ${campaign.name.trim() || 'this campaign'}?`,
			note: 'Every signature it covers shows its next banner in line again, in emails already sent too.',
			onyes: async () => {
				if (await signature.saveCampaign({ kind: 'delete', id })) onclose();
			}
		});
	}
</script>

<Dialog
	label={title}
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
			<b class="block text-lg text-secondary">{title}</b>
			<span class="text-sm text-base-500">
				{#if schedule}
					Its banner covers each signature it is for from its first day to its last. Emails already
					sent show it too, and the banner they had comes back after.
				{:else}
					Every signature with no banner of its own shows it. Emails already sent show the new one
					too.
				{/if}
			</span>
		</p>
		{#if schedule}
			<Input
				label="Name"
				autocapitalize="words"
				autocomplete="off"
				bind:value={campaign.name}
				help={rows.helpOf('campaign.name')}
			/>
		{/if}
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
		{#if schedule}
			<div class="grid grid-cols-2 gap-3">
				<Input
					label="Starts"
					type="date"
					bind:value={campaign.start}
					help={rows.helpOf('campaign.starts')}
				/>
				<Input
					label="Ends"
					type="date"
					bind:value={campaign.end}
					help={rows.helpOf('campaign.ends')}
				/>
			</div>
			<Select
				label="Repeats"
				icon="icon-[mdi--repeat]"
				options={REPEATS}
				isSearchable={false}
				value={schedule.kind}
				help={rows.helpOf('campaign.repeats')}
				onpick={(kind) => (campaign.kind = kind === 'yearly' ? 'yearly' : 'once')}
			/>
			<Select
				label="For"
				icon="icon-[mdi--account-group-outline]"
				options={AUDIENCES}
				isSearchable={false}
				value={campaign.isEveryone ? 'everyone' : 'picked'}
				help={rows.helpOf('campaign.for')}
				onpick={(audience) => (campaign.isEveryone = audience === 'everyone')}
			/>
			<Select
				label="Signatures"
				icon="icon-[mdi--account-multiple-check-outline]"
				options={signatures.map((each) => ({
					value: each.owner,
					label: each.name,
					note: each.isMailbox ? 'Shared mailbox' : undefined
				}))}
				multiple
				many="signatures"
				value={ticked}
				help={rows.helpOf('campaign.signatures')}
				onpick={tick}
			/>
			{#each clashes as clash (clash.campaign.id)}
				<div class="space-y-3 rounded-2xl bg-secondary/[0.04] p-3">
					<p class="text-sm text-base-600">
						<b class="text-secondary">{clash.campaign.name}</b> is also running then for
						{toCampaignNames(clash.names)}.
					</p>
					<Select
						label="Which one should they see?"
						icon="icon-[mdi--trophy-outline]"
						options={[
							{ value: 'this', label: schedule.name || 'This campaign' },
							{ value: 'other', label: clash.campaign.name }
						]}
						isSearchable={false}
						value={clash.isWinning ? 'this' : 'other'}
						help={rows.helpOf('campaign.winner')}
						onpick={(winner) => (picks[clash.campaign.id] = winner === 'this')}
					/>
				</div>
			{/each}
		{/if}
		{#if isUploading}
			<p
				class="text-sm text-base-500"
				role="status"
			>
				Uploading the banner…
			</p>
		{/if}
		{#if missing || signature.problem}
			<p
				class="text-sm text-danger-600"
				role="alert"
			>
				{missing || signature.problem}
			</p>
		{/if}
		<Button
			primary
			heavy
			sm
			width="full"
			type="submit"
			disabled={isSaving || isUploading || (!schedule && !campaign.banner)}
			label={isSaving ? 'Saving…' : 'Save'}
		/>
		{#if schedule?.id}
			<Button
				danger
				lite
				sm
				width="full"
				type="button"
				disabled={isSaving}
				label="Delete"
				onclick={remove}
			/>
		{/if}
	</form>
</Dialog>
