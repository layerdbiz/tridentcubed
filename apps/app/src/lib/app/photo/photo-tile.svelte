<script lang="ts">
	// A photo's tile in an edit panel (#312, #327, #402), moved out of the Project panel's photo groups so every place
	// that edits a photo shows the same one (Justin, 2026-11-27, of the Email Signature: "this photo panel here, it
	// should be the same thing that we have in the project edit panels"). A tap opens it in the photo editor; its ⋮
	// holds what can be done to it. It shows its edit (turned, flipped, straightened and cropped) with a mark that says
	// so, a mark when it is popped out (#585), what kind of attachment it is, its description's icon, each a small
	// white icon on a soft corner shade, whether it is selected, and an upload on its way, converting or failed.
	// The caller's box round it gives its place in a sortable list and its shape: square in a photo group, a circle
	// (`isRound`) for a signature's photo, a banner's own shape. A circle can sit in a square frame (`isFramed`, Justin,
	// 2026-11-28: "give these a light background color ... so we could see the actual size of it"), padded so its ⋮
	// stays clear of the picture. The picture in use (`isChosen`) wears a green border, on the frame where there is one.
	import { Menu, type MenuOptionType } from '@layerd/ui';
	import {
		PhotoPicture as Picture,
		ATTACHMENT_ICONS,
		ATTACHMENT_NAMES,
		toPictureType,
		toTypeLabel,
		fileDetailsOf,
		toLengthLabel,
		toEditWords,
		type PhotoType
	} from '#lib/app';
	import { editOf, isPoppedOut } from './photo.attachments';
	import type { uploadOf } from './photo.drop';

	let {
		photo,
		index,
		sortKey,
		upload = undefined,
		isBusy = false,
		isSelecting = false,
		isPicked = false,
		isRound = false,
		hasBadge = true,
		hasNote = true,
		isFramed = false,
		isChosen = false,
		options,
		align = 'right',
		onopen,
		onpick
	}: {
		photo: PhotoType;
		/** Its place in its list, from 0, for what it is called. */
		index: number;
		/** The list it drags in (look.sortable.ts). */
		sortKey: string;
		/** On its way to storage (#189), or being converted (#294). */
		upload?: ReturnType<typeof uploadOf>;
		/** Being made, with no upload of its own to show it. */
		isBusy?: boolean;
		/** #402: its panel is selecting: a tap selects, and the ⋮ goes. */
		isSelecting?: boolean;
		isPicked?: boolean;
		isRound?: boolean;
		/** What kind of attachment it is, in its corner. */
		hasBadge?: boolean;
		/** Its description's icon, where it has one: not on a picture with no description to edit. */
		hasNote?: boolean;
		/** A round picture in a grey square frame, padded clear of its ⋮. */
		isFramed?: boolean;
		/** The picture in use, where one of a panel's is: a green border. */
		isChosen?: boolean;
		/** Its ⋮. */
		options: MenuOptionType[];
		align?: 'left' | 'right';
		onopen: (event: MouseEvent) => void;
		onpick: (id: string) => void;
	} = $props();

	// The tile's own outline: the frame's square where it has one, else the picture's.
	const shape = $derived(isRound && !isFramed ? 'rounded-full' : 'rounded-xl');

	// What was done to its picture, for its mark, a PDF's pages each counting (Justin, 2026-11-28: "so you can see if
	// an edit has been made on it, like if it's been cropped").
	const LIST = new Intl.ListFormat('en', { type: 'conjunction' });
	const edited = $derived([
		...new Set([editOf(photo), ...Object.values(photo.pageEdits ?? {})].flatMap(toEditWords))
	]);
	const editedLabel = $derived(
		edited.length ? `Edited: ${LIST.format(edited.map((word) => word.toLowerCase()))}` : ''
	);

	// Every icon in a corner is small and white, on the same soft shade the ⋮ sits on, so it reads on any photo and
	// leaves the photo in view (Justin, 2026-12-01: "use that same effect on every corner that has these icons ... make
	// those icons white ... reduce the size of those icons"): the marks in the top left, edited and popped out, one
	// under the other; its description's icon in the bottom left; what kind it is in the bottom right.
	const ICON = 'size-3.5 shrink-0 drop-shadow-[0_1px_2px_rgb(0_0_0/0.7)]';
	const POPPED_OUT = 'Popped out: prints on pages after the others';
	const hasMarks = $derived(Boolean(editedLabel || isPoppedOut(photo)));
	const hasNoteIcon = $derived(Boolean(photo.description && hasNote));
</script>

<button
	type="button"
	class="relative block size-full overflow-hidden {shape} {isFramed
		? 'bg-secondary/[0.06] p-4'
		: 'bg-neutral-200'} select-none [-webkit-touch-callout:none]"
	aria-label="{isSelecting ? 'Select' : 'Open'} photo {index + 1}{isChosen ? ', in use' : ''}"
	aria-pressed={isSelecting ? isPicked : undefined}
	data-grip={sortKey}
	onclick={onopen}
>
	<!-- #294: a photo the device cannot draw (a HEIC in Chrome) shows its name, never a broken picture.
	     #327: so does a PDF or a video until its picture is made. -->
	{#if upload && (!upload.hasPreview || !photo.src)}
		<span
			class="pointer-events-none flex size-full flex-col items-center justify-center gap-1 p-2 pb-8 text-center"
		>
			<span class="{ATTACHMENT_ICONS[photo.kind ?? 'photo']} size-6 shrink-0 text-base-400"></span>
			<span class="line-clamp-2 text-[11px] font-medium break-all text-secondary-400"
				>{upload.name}</span
			>
		</span>
	{:else}
		<!-- #295: the tile as it is edited: turned, flipped, straightened and cropped. -->
		<span
			class="pointer-events-none block size-full overflow-hidden {isFramed ? 'rounded-full' : ''}"
		>
			<Picture
				src={photo.src}
				alt={photo.description}
				edit={editOf(photo)}
				class="pointer-events-none size-full {upload || isBusy ? 'opacity-60' : ''}"
				onerror={() => {
					if (upload) upload.hasPreview = false;
				}}
			/>
		</span>
	{/if}
	{#if !isFramed}
		<!-- A soft shade in each corner an icon sits in, so a white icon reads on a pale photo too (run 19, the ⋮'s;
		     #585, every corner's). -->
		<span
			class="pointer-events-none absolute top-0 right-0 size-12 bg-[radial-gradient(circle_at_top_right,rgb(0_0_0/0.45),transparent_70%)]"
		></span>
		{#if hasMarks}
			<span
				class="pointer-events-none absolute top-0 left-0 size-12 bg-[radial-gradient(circle_at_top_left,rgb(0_0_0/0.45),transparent_70%)]"
			></span>
		{/if}
		{#if hasNoteIcon}
			<span
				class="pointer-events-none absolute bottom-0 left-0 size-12 bg-[radial-gradient(circle_at_bottom_left,rgb(0_0_0/0.45),transparent_70%)]"
			></span>
		{/if}
		{#if photo.src && hasBadge}
			<span
				class="pointer-events-none absolute right-0 bottom-0 size-12 bg-[radial-gradient(circle_at_bottom_right,rgb(0_0_0/0.45),transparent_70%)]"
			></span>
		{/if}
	{/if}
	<!-- Its picture was edited (a crop mark, whatever the edit), and it is popped out (#585): one under the other. -->
	{#if hasMarks}
		<span class="pointer-events-none absolute top-1.5 left-1.5 flex flex-col gap-1 text-on-shade">
			{#if editedLabel}
				<span
					class="icon-[mdi--crop] {ICON}"
					title={editedLabel}
					aria-label={editedLabel}
					data-edited
				></span>
			{/if}
			{#if isPoppedOut(photo)}
				<span
					class="icon-[mdi--arrow-expand] {ICON}"
					title={POPPED_OUT}
					aria-label={POPPED_OUT}
					data-popped-out
				></span>
			{/if}
		</span>
	{/if}
	{#if hasNoteIcon}
		<span
			class="absolute bottom-1.5 left-1.5 icon-[mdi--text-box] text-on-shade {ICON}"
			title="Has a description"
		></span>
	{/if}
	<!-- #327: what kind of attachment it is, on every tile (Justin, 2026-11-25): a photo by its icon, a PDF
	     with its pages, a video with its length. #349: a photo by the type it arrived as (HEIC, JPEG,
	     PNG), read from its name while it is on its way. #585 (Justin, 2026-12-01: "I just want to show the icon"): no
	     words on it, a PDF's icon with its page count; the type and the pages are in its name for a mouse's hover. -->
	{#if photo.src && hasBadge}
		{@const kind = photo.kind ?? 'photo'}
		{@const arrived =
			kind === 'photo'
				? toTypeLabel(
						fileDetailsOf(photo.src)?.original.type ??
							(upload ? toPictureType({ name: upload.name, type: '' }) : '')
					)
				: ''}
		{@const pages = photo.pageCount ?? 1}
		{@const count =
			kind === 'pdf' ? String(pages) : kind === 'video' ? toLengthLabel(photo.duration) : ''}
		{@const label =
			kind === 'pdf'
				? `PDF, ${pages} ${pages === 1 ? 'page' : 'pages'}`
				: arrived
					? `${arrived} photo`
					: ATTACHMENT_NAMES[kind]}
		<span
			class="pointer-events-none absolute right-1.5 bottom-1.5 flex items-center gap-0.5 text-[10px] leading-none font-semibold text-on-shade tabular-nums [text-shadow:0_1px_2px_rgb(0_0_0/0.7)]"
			title={label}
			aria-label={label}
			><span class="{ATTACHMENT_ICONS[kind]} {ICON} {kind === 'pdf' ? 'text-label-red-400' : ''}"
			></span>{count}</span
		>
	{/if}
	<!-- #402: a selected photo wears a blue border (UI glossary "Selection bar"). -->
	{#if isPicked}
		<span
			class="pointer-events-none absolute inset-0 {shape} inset-ring-3 inset-ring-primary"
			data-picked
		></span>
	{:else if isChosen}
		<span
			class="pointer-events-none absolute inset-0 {shape} inset-ring-3 inset-ring-success"
			data-chosen
		></span>
	{/if}
</button>
<!-- #189: on its way to storage, a small mark; a failed upload says so and retries in place. #294: while
     the server converts it, the mark says so. -->
{#if upload?.isConverting}
	<span
		class="pointer-events-none absolute inset-x-1 bottom-1 flex items-center justify-center gap-1 rounded-lg bg-surface px-1.5 py-1 text-[11px] font-semibold text-base-600 shadow"
		role="status"
		aria-label="Converting photo {index + 1}"
		><span class="icon-[svg-spinners--ring-resize] size-3.5 shrink-0 text-primary"
		></span>Converting</span
	>
{:else if upload?.isUploading || isBusy}
	<span
		class="pointer-events-none absolute bottom-1 left-1 flex size-6 items-center justify-center rounded-full bg-surface shadow"
		role="status"
		aria-label="Uploading photo {index + 1}"
		><span class="icon-[svg-spinners--ring-resize] size-4 text-primary"></span></span
	>
{:else if upload?.isFailed}
	<button
		type="button"
		class="absolute inset-x-1 bottom-1 flex items-center justify-center gap-1 rounded-lg bg-danger px-1.5 py-1 text-[11px] font-semibold text-on-shade shadow"
		aria-label="Not uploaded. Retry photo {index + 1}"
		title={upload.reason}
		data-no-drag
		onclick={() => upload.retry()}><span class="icon-[mdi--alert] size-3.5"></span>Retry</button
	>
{/if}
<!-- #402: while its panel is selecting, a photo's ⋮ goes: the Selection bar acts on them all. -->
<div
	class="absolute {isFramed ? 'top-0.5 right-0.5' : 'top-0 right-0'} {isSelecting ? 'hidden' : ''}"
	data-no-drag
>
	<Menu
		label="More for photo {index + 1}"
		value=""
		{align}
		{options}
		{onpick}
	>
		{#snippet trigger()}
			<!-- The ⋮ is as small as the corner icons, 16px, its tap room the same 28px (Justin, 2026-12-01: "make those
			     3 dots smaller too"). A circle leaves the corner empty, so its ⋮ sits on a dark dot of its own; in a
			     frame, the ⋮ is grey on the grey, in the corner the circle leaves empty. -->
			{#if isFramed}
				<span class="flex size-7 items-center justify-center text-base-500"
					><span class="icon-[mdi--dots-vertical] size-4"></span></span
				>
			{:else if isRound}
				<span class="flex size-7 items-center justify-center text-on-shade"
					><span class="flex size-6 items-center justify-center rounded-full bg-shade/55 shadow"
						><span class="icon-[mdi--dots-vertical] size-4"></span></span
					></span
				>
			{:else}
				<span class="flex size-7 items-center justify-center text-on-shade"
					><span class="icon-[mdi--dots-vertical] size-4 drop-shadow-[0_1px_2px_rgb(0_0_0/0.7)]"
					></span></span
				>
			{/if}
		{/snippet}
	</Menu>
</div>
