<script lang="ts">
	// The window an Admin adds a banner to the Banner library in (#625), opened from the library's list
	// (signature-library.svelte). A banner has its picture, from the device; its Folder (Banner, any time; Campaign, one
	// time; Yearly, every year); its Name; the Date of its event, which a general banner has none of and a yearly one
	// keeps the month and day of; its Version, 1 for a new banner; and its Link, which anyone who picks it gets. The app
	// builds its file name from those, shown as it is typed. What is missing, and a name already taken in its folder, is
	// said before anything is sent; Add hands the picture and the rest to the signature's state, which the server keeps
	// and answers; the window closes once it is kept and says why when it is not. Every input has its help ?
	// (`library.<input>`).
	//
	// It is the library's Dialog, so its look is set from outside: the props it is given land on the Dialog.
	import { Button, Dialog, type DialogProps, Input, Select } from '@layerd/ui';
	import {
		BANNER_FOLDERS,
		type BannerDraftType,
		getRows,
		type SignatureState,
		toBannerFile,
		toBannerProblem
	} from '#lib/app';

	export interface SignatureBannerProps extends Omit<
		DialogProps,
		'label' | 'onclose' | 'children'
	> {
		/** The signature shown, whose state holds the library and adds to it. */
		signature: SignatureState;
		onclose: () => void;
	}

	let { signature, onclose, ...props }: SignatureBannerProps = $props();

	const rows = getRows();

	const LINK = {
		type: 'url',
		inputmode: 'url',
		autocomplete: 'off',
		autocapitalize: 'off',
		spellcheck: false
	} as const;
	const FOLDERS = BANNER_FOLDERS.map(({ folder, label, note }) => ({ value: folder, label, note }));

	// A new banner: a one-time one, its first version, the rest still to set. The version as it is typed.
	let draft = $state<Omit<BannerDraftType, 'version'>>({
		folder: 'campaign',
		name: '',
		date: '',
		link: ''
	});
	let version = $state('1');
	let picture = $state<File>();
	// What keeps it from being added: found before it is sent, or the server's answer.
	let problem = $state('');

	const banner = $derived<BannerDraftType>({ ...draft, version: Number(version) });
	const file = $derived(toBannerFile(banner));
	const isAdding = $derived(signature.uploading === 'library');
	// The picture as it was picked, shown while the window is open and let go when it closes.
	let preview = $state('');
	$effect(() => () => {
		if (preview) URL.revokeObjectURL(preview);
	});

	function pickPicture(files: FileList | null) {
		const [chosen] = files ?? [];
		if (!chosen?.type.startsWith('image/')) return;
		if (preview) URL.revokeObjectURL(preview);
		picture = chosen;
		// A browser makes an address for it; a test's has none.
		preview = URL.createObjectURL?.(chosen) ?? '';
	}

	async function add() {
		problem = picture ? toBannerProblem(banner, signature.library) : 'Pick the banner’s picture.';
		if (problem || !picture) return;
		problem = await signature.addBanner(picture, banner);
		if (!problem) onclose();
	}
</script>

<Dialog
	{...props}
	label="Add a Banner"
	{onclose}
>
	<!-- The browser's own check would stop a link typed without its https; the server completes it and says what is not an address. -->
	<form
		class="space-y-4"
		novalidate
		onsubmit={(event) => {
			event.preventDefault();
			void add();
		}}
	>
		<p>
			<b class="block text-lg text-secondary">Add a Banner</b>
			<span class="text-sm text-base-500">
				It joins the banner library, and anyone can pick it for their signature.
			</span>
		</p>
		<label class="block cursor-pointer">
			<span class="sr-only">Banner picture</span>
			{#if preview}
				<img
					class="max-h-40 w-full rounded-xl bg-neutral-100 object-contain ring-1 ring-secondary/10"
					src={preview}
					alt={picture?.name}
				/>
			{:else}
				<span
					class="flex h-24 items-center justify-center gap-2 rounded-xl bg-secondary/[0.04] text-sm text-base-500 ring-1 ring-secondary/10"
				>
					<span class="icon-[mdi--image-plus-outline] size-5"></span>
					Pick the banner’s picture
				</span>
			{/if}
			<input
				class="hidden"
				type="file"
				accept="image/*"
				aria-label="Banner picture"
				onchange={(event) => pickPicture(event.currentTarget.files)}
			/>
		</label>
		<Select
			label="Folder"
			icon="icon-[mdi--folder-outline]"
			options={FOLDERS}
			isSearchable={false}
			value={draft.folder}
			help={rows.helpOf('library.folder')}
			onpick={(folder) =>
				(draft.folder = BANNER_FOLDERS.find((each) => each.folder === folder)?.folder ?? 'banner')}
		/>
		<Input
			label="Name"
			autocapitalize="words"
			autocomplete="off"
			bind:value={draft.name}
			help={rows.helpOf('library.name')}
		/>
		{#if draft.folder !== 'banner'}
			<Input
				label="Date"
				type="date"
				bind:value={draft.date}
				help={rows.helpOf('library.date')}
			/>
		{/if}
		<Input
			label="Version"
			type="number"
			inputmode="numeric"
			min="1"
			max="99"
			bind:value={version}
			help={rows.helpOf('library.version')}
		/>
		<Input
			label="Link"
			{...LINK}
			bind:value={draft.link}
			help={rows.helpOf('library.link')}
		/>
		{#if file}
			<p
				class="text-sm text-base-500"
				role="status"
			>
				File name: <b class="break-all text-secondary">{draft.folder}/{file}</b>
			</p>
		{/if}
		{#if problem}
			<p
				class="text-sm text-danger-600"
				role="alert"
			>
				{problem}
			</p>
		{/if}
		<Button
			primary
			heavy
			sm
			width="full"
			type="submit"
			disabled={isAdding}
			label={isAdding ? 'Adding…' : 'Add'}
		/>
	</form>
</Dialog>
