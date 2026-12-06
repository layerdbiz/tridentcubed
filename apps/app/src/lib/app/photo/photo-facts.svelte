<script lang="ts">
	// #592 (Justin, 2026-12-02, the "Photo Details" prototype's Main and A screens): what the photo editor's Details
	// say under the strip, where the frame's shapes and the straighten dial sit while editing, in the same room so
	// nothing above moves. Preview: the description, when it was taken, what took it, where, and what the file became
	// on one line (Justin: the "as it arrived" and "as we keep it" cards and the percent took too much room).
	// Metadata: how many fields arrived, stayed the same, changed or were added and were left out, the file's name and
	// Copy all fields.
	import { Button } from '@layerd/ui';
	import {
		isPlaceRemoved,
		toFileId,
		toLengthLabel,
		toPlaceLabel,
		type FieldListType,
		type FileDetailsType,
		type PhotoType
	} from '#lib/app';
	import {
		toPhotoDevice,
		toPhotoFieldTally,
		toPhotoSizes,
		toPhotoTaken,
		type PhotoFieldRowType
	} from './photo.details';
	import type { FieldGroupType } from '#lib/app/files/files.schema.js';

	let {
		view,
		photo,
		words,
		address,
		details,
		fields,
		groups,
		rows,
		placed,
		oncopy,
		isCopied = false,
		class: className = ''
	}: {
		/** Preview or Metadata, picked at the top. */
		view: 'preview' | 'metadata';
		photo: PhotoType;
		/** The description as it stands, typed or not yet kept. */
		words: string;
		/** The app address of the file the Details are about. */
		address: string;
		/** The file's details: undefined while on their way, null when none were kept. */
		details: FileDetailsType | null | undefined;
		/** Every metadata field the original had, as the server gives them. */
		fields: FieldListType | null | undefined;
		groups: FieldGroupType[];
		/** Every row of the Metadata table, for the counts. */
		rows: PhotoFieldRowType[];
		/** Where it was put by hand, when its file says no place (#593). */
		placed?: { latitude: number; longitude: number };
		oncopy: () => void;
		isCopied?: boolean;
		class?: string;
	} = $props();

	// Why there are no details to show, or nothing when they are here.
	const note = $derived.by(() => {
		if (address.startsWith('blob:')) return 'The details show once it has uploaded.';
		if (!toFileId(address))
			return 'Details are kept for files added to a project. This one came with the sample.';
		if (details === null) return 'No details were kept for this file.';
		if (!details) return 'Reading the details';
		return '';
	});
	const device = $derived(toPhotoDevice(groups));
	const place = $derived(
		details
			? toPlaceLabel(details.taken) || (placed ? toPlaceLabel({ from: '', ...placed }) : '')
			: ''
	);
	const tally = $derived(toPhotoFieldTally(rows));
	const fieldCount = $derived(groups.reduce((count, each) => count + each.fields.length, 0));

	// What else the file is: a PDF's pages, a video's length.
	const extra = $derived(
		photo.kind === 'pdf'
			? ` · ${photo.pageCount ?? 1} ${(photo.pageCount ?? 1) === 1 ? 'page' : 'pages'}`
			: photo.kind === 'video' && toLengthLabel(photo.duration)
				? ` · ${toLengthLabel(photo.duration)}`
				: ''
	);
	const fileIcon = $derived(
		photo.kind === 'video'
			? 'icon-[mdi--video-outline]'
			: photo.kind === 'pdf'
				? 'icon-[mdi--file-pdf-box]'
				: 'icon-[mdi--image-outline]'
	);
</script>

{#snippet fact(icon: string, key: string, value: string, isMuted = false, where = '')}
	<div
		class="flex min-w-0 items-center gap-2 leading-5 {where}"
		title={key}
	>
		<span class="{icon} size-[18px] shrink-0 text-base-400"></span>
		<dt class="sr-only">{key}</dt>
		<dd
			class="min-w-0 truncate {isMuted
				? 'text-base-400'
				: 'font-semibold text-on-shade'} tabular-nums"
		>
			{value}
		</dd>
	</div>
{/snippet}

{#snippet tile(count: number, word: string, look: string)}
	<div class="flex min-w-0 flex-col items-center justify-center rounded-xl bg-on-shade/[0.06] py-1">
		<b class="text-[15px] leading-5 tabular-nums {look}">{count}</b>
		<span class="px-1 text-center text-[10.5px] leading-3 text-base-400">{word}</span>
	</div>
{/snippet}

<section
	class="shrink-0 overflow-y-auto overscroll-contain px-5 text-[13px] md:mx-auto md:w-full md:max-w-2xl {className}"
	aria-label="Details"
	data-scroll
	data-photo-facts={view}
>
	{#if view === 'preview'}
		<!-- Four lines, what took it and where sharing one, so all of it fits the room without scrolling. -->
		<dl
			class="grid grid-cols-[minmax(0,1fr)_auto] gap-x-5 gap-y-1.5 py-1 md:grid-cols-[auto_auto] md:justify-center md:gap-x-10"
		>
			{@render fact(
				'icon-[mdi--text-box-outline]',
				'Description',
				words ? `“${words}”` : 'No description yet: add one with Text',
				!words,
				'col-span-2'
			)}
			{#if details && !note}
				{@render fact(
					'icon-[mdi--calendar-clock]',
					'Taken',
					toPhotoTaken(details.taken.at) || 'Time not recorded',
					!details.taken.at,
					'col-span-2'
				)}
				{@render fact(
					device?.isPhone === false ? 'icon-[mdi--camera-outline]' : 'icon-[mdi--cellphone]',
					'Device',
					device?.name || 'Device not recorded',
					!device
				)}
				{@render fact(
					place ? 'icon-[mdi--map-marker-outline]' : 'icon-[mdi--map-marker-off-outline]',
					'Place',
					place ||
						(isPlaceRemoved(fields) ? 'Removed by the phone before upload' : 'No map data found'),
					!place
				)}
				{@render fact(
					fileIcon,
					'File',
					`${toPhotoSizes(details.original, details.saved)}${extra}`,
					false,
					'col-span-2'
				)}
			{/if}
		</dl>
		{#if note}
			<p class="flex items-center gap-2.5 py-1 text-base-400">
				<span
					class="{details === undefined && note === 'Reading the details'
						? 'icon-[svg-spinners--ring-resize]'
						: 'icon-[mdi--information-outline]'} size-[18px] shrink-0"
				></span>{note}
			</p>
		{/if}
	{:else}
		<div class="flex h-full flex-col justify-center gap-2 py-1">
			{#if details}
				<div class="grid grid-cols-4 gap-1.5">
					{@render tile(tally.arrived, 'arrived', 'text-on-shade')}
					{@render tile(tally.same, 'kept the same', 'text-on-shade')}
					{@render tile(tally.changed, 'changed or added', 'text-label-sky-400')}
					{@render tile(tally.left, 'left out', 'text-base-400')}
				</div>
			{/if}
			<div class="flex min-w-0 items-center gap-2">
				<span class="{fileIcon} size-4 shrink-0 text-base-400"></span>
				<p class="min-w-0 flex-1 truncate text-base-400">{details?.name || note}</p>
				{#if fieldCount}
					<Button
						ghost
						invert
						sm
						class="shrink-0 rounded-full ring-1 ring-on-shade/15"
						icon={isCopied ? 'icon-[mdi--check]' : 'icon-[mdi--content-copy]'}
						label={isCopied ? 'Copied' : 'Copy all fields'}
						onclick={oncopy}
					/>
				{/if}
			</div>
		</div>
	{/if}
</section>
