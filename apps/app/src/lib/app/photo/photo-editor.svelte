<script
	lang="ts"
	module
>
	/** What the pop-up opens on: the crop (`view` too, since #295), or typing the description. */
	export type PopupModeType = 'view' | 'crop' | 'text';
</script>

<script lang="ts">
	// #312: an attachment opened from its stage in an edit panel: the whole screen on a phone, a box in the middle of
	// the window over the dimmed app from tablet width up, the same tools in both.
	// #295 (Justin, 2026-11-25, round 5 of the prototype, and 2026-11-27): it opens on the crop, the whole picture with
	// its frame over it, the frame's corners in view as white brackets a little way out, its grid only while it is
	// dragged (2026-11-28). Dragging a corner or an edge grows or shrinks the frame from its middle (photo.edit.ts
	// `draggedFrame`); dragging inside it moves it. Two fingers zoom the photo in and out and slide it under the frame,
	// which holds still while they are down, and the mouse wheel zooms around the pointer (#537,
	// photo.pinch.svelte.ts); let go, the view eases back out to the whole photo. At the top, in its true middle,
	// Rotate and Flip; a back arrow on the left until something changes, then the X (leave without saving); on the
	// right the i, the ⋮ and, once something changes, the ✓ (keep every change and close). Right under the picture,
	// two switches on the black with their ? (#585, Justin, 2026-12-01: "right below the PDF pages and right above the
	// page numbers"; no pill round them): All Pages, for a PDF of more than one page (on, a change goes to every page;
	// off, to the page on screen), and Popout: on, the attachment leaves the stage's pages for pages after them, with everything else
	// popped out, under the stage's own Per page; one saved with 2 or 4 to a page from before reads as on. Under them,
	// always in the same spot, where it is among the stage's ("2 of 6"), back and next on each side of it. With All
	// pages on, the picture is the PDF's pages stacked as selected photos are (#402), the page on screen on top in blue and the
	// next ones peeking out under it, a tap on one bringing it up (Justin, 2026-11-28: "make the display of it do the
	// stacking"). Under the picture the stage's attachments on a strip, in the middle. A PDF there, with All pages
	// on, is the page on screen alone with how many there are; with All pages off it is one box of its pages side by
	// side, the page on screen in blue, and a swipe or an arrow key goes through its pages one by one before the next
	// attachment (2026-11-28: the two the other way round from round 2). Then the frame's shapes in
	// one row: the stage's when it sets one, Free, Original (the whole picture), 16:9, 9:16, 1:1, 4:3; the straighten
	// dial, undo and redo either side of it once there is something to step to; and the tools, Crop, Text and Reset
	// in the middle, Reset always there and dimmed until something changes. The ⋮ holds Open the PDF or Play the
	// video and Delete, which asks first and moves on to the next one. Nothing is made of the picture: what is changed is kept as numbers (photo.edit.ts), and the report draws the
	// picture with them.
	// #354 (Justin, 2026-11-27): the Email Signature's photo and banners open here too, "that same photo editor", with
	// only what a picture alone needs (`isPictureOnly`): no Text, no Popout and no Details, Delete still in the ⋮. A
	// signature's photo shows its circle over the crop (`isRound`).
	// #592 (Justin, 2026-12-02, the "Photo Details" prototype, after #343): the i at the top opens the Details, Rotate
	// and Flip giving their place to Preview and Metadata. Preview puts the photo on a map where its file says it was
	// taken, in the picture's place (photo-map.svelte), and under the strip, where the shapes and the dial sit, the
	// description, when, what took it, where and what the file became (photo-facts.svelte). Metadata puts every field
	// as it arrived beside the field as it is kept in the picture's place (photo-fields.svelte), and under the strip how
	// many stayed the same, changed or were left out, and Copy all fields. The switches leave their row, which keeps
	// its room, so the counter and the strip stay put; the tools stay, and a tap on one leaves the Details. They follow
	// the attachment open; a PDF or a video says what its own file is.
	// #593 (Justin, 2026-12-02): one whose file says no place can be put on the map by hand (photo-map.svelte), the
	// attachments ticked in the strip meanwhile with it; the spot waits for the ✓ like every other change, and shows
	// in Metadata as added by us. A place the file gives is never moved.
	// #594 (Justin, 2026-12-02, the prototype's D screen): the tools read Crop, Layout, Text, Reset, always there.
	// Layout puts in the picture's place the report page the attachment lands on (photo-page.svelte), and under the
	// strip the stage's Per page, Direction, Fill or Fit and Ratio (lib/app/panel/panel-layout.svelte), each pick the
	// stage's own and saved at once, as in the edit panel.
	import { tick, untrack } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { fade } from 'svelte/transition';
	import {
		PhotoPicture as Picture,
		PhotoFacts,
		PhotoFields,
		PhotoMap,
		PhotoPage,
		PanelLayout,
		ATTACHMENT_ICONS,
		ATTACHMENT_NOUNS,
		toFieldGroups,
		toFieldText,
		toFileId,
		toMapLink,
		toPlaceLabel,
		toTakenFromLabel,
		toTypeLabel,
		type FileDetailsType,
		fieldListOf,
		fileDetailsOf,
		pagePictureOf,
		toVideoLink,
		type GroupType,
		type PhotoType,
		getLook,
		getRows,
		type CropRatioType
	} from '#lib/app';
	import {
		PHOTO_CROP_RATIOS,
		editOf,
		lockedAspectOf,
		PHOTO_RATIOS,
		ratioOf,
		fitOf,
		stageAspectOf
	} from './photo.attachments';
	import {
		centredFrame,
		cleanEdit,
		draggedFrame,
		frameOf,
		hasEdit,
		isWholeFrame,
		RATIO_VALUES,
		tiltCover,
		turnedAspect,
		type EditType,
		type FrameType,
		type HandleType
	} from './photo.edit';
	import { toPhotoDate, toPhotoFieldRows, toPhotoMapDate } from './photo.details';
	import type { PhotoMapPinType, PhotoMapPlaceType } from './photo-map.svelte';
	import type PhotoMapView from './photo-map.svelte';
	import { PhotoPinch } from './photo.pinch.svelte';
	import { pictureAspectOf } from './photo.shapes';
	import { Button, Help, Menu, mq, type MenuOptionType } from '@layerd/ui';

	let {
		group,
		id,
		mode: firstMode = 'view',
		word,
		noun = undefined,
		deleteNote = undefined,
		isPictureOnly = false,
		isRound = false,
		canDelete = () => true,
		onsave,
		onclose
	}: {
		group: GroupType;
		/** The attachment it opens on. */
		id: string;
		mode?: PopupModeType;
		/** "stage" or "group", for the question before a delete. */
		word: string;
		/** What one is called, in place of its kind ("banner"). */
		noun?: string;
		/** What the question before a delete says happens. */
		deleteNote?: string;
		/** Only the picture is edited: no description, no pop-out and no Details. */
		isPictureOnly?: boolean;
		/** It shows in a circle: the circle is drawn over the crop. */
		isRound?: boolean;
		/** Whether one can be deleted: a picture that is always there (a signature's built-in photo) cannot. */
		canDelete?: (photo: PhotoType) => boolean;
		onsave: () => void;
		onclose: () => void;
	} = $props();

	const look = getLook();
	const rows = getRows();
	const uid = $props.id();

	// Room kept round the picture for the frame's grips; the room between attachments as the picture slides on; how
	// far the dial's lines are apart, a degree to each.
	const PAD = 24;
	const GAP = 24;
	// A PDF's pages stacked with All pages on: how far each page under the one on screen peeks out, and the room kept
	// round the stack for them.
	const STACK_STEP = 18;
	const STACK_ROOM = 26;
	const SLIDE_MS = 260;
	const DEG = 6;
	// How far a finger moves before it drags the frame or swipes: a tap, or a finger trembling on a grip, is neither
	// (Justin, 2026-12-01: a PDF's pages came out cut by a hair, a grey edge round each in the editor).
	const DRAG_START = 8;

	const items = $derived(group.photos);

	// Everything the pop-up changes, for every attachment of the stage, worked on as a copy: the ✓ keeps it, the X
	// leaves it. Undo and redo step through it. A PDF's pages each have their own edit here.
	// Its place is one put there by hand (#593).
	type WorkType = {
		edit: EditType;
		pages: EditType[];
		words: string;
		ownLayout: number;
		place?: PhotoMapPlaceType;
	};

	function copyOf<T>(value: T): T {
		return value === undefined ? value : JSON.parse(JSON.stringify(value));
	}

	function workOf(photo: PhotoType): WorkType {
		const count = photo.kind === 'pdf' ? Math.max(1, photo.pageCount ?? 1) : 0;
		return {
			edit: copyOf(editOf(photo)),
			pages: Array.from({ length: count }, (_, at) => copyOf(editOf(photo, at + 1))),
			words: photo.description,
			ownLayout: photo.ownLayout ?? 0,
			...(photo.place ? { place: { ...photo.place } } : {})
		};
	}

	let work = $state<Record<string, WorkType>>(
		untrack(() => Object.fromEntries(group.photos.map((photo) => [photo.id, workOf(photo)])))
	);
	// Each attachment's work as it opened, to tell what was changed.
	let opened = untrack(() =>
		Object.fromEntries(Object.entries(work).map(([key, each]) => [key, JSON.stringify(each)]))
	);
	let history = $state<string[]>([]);
	let future = $state<string[]>([]);
	const isEdited = $derived(
		Object.entries(work).some(([key, each]) => JSON.stringify(each) !== opened[key])
	);

	let openId = $state(untrack(() => id));
	let pageAt = $state(0);
	let isAllPages = $state(true);
	let tool = $state<'crop' | 'text' | 'layout'>(
		untrack(() => (firstMode === 'text' ? 'text' : 'crop'))
	);
	let moreBox = $state<HTMLElement>();
	let isDetailsOpen = $state(false);
	let detailsView = $state<'preview' | 'metadata'>('preview');
	// #593: the map being moved to a spot, and the other attachments ticked in the strip to get it too.
	let isPlacing = $state(false);
	let ticked = $state<string[]>([]);
	let mapView = $state<PhotoMapView>();
	let copiedAt = $state(0);
	let stageWidth = $state(0);
	let stageHeight = $state(0);
	let offset = $state(0);
	let isGliding = $state(false);
	let isTyping = false;

	const index = $derived(items.findIndex((each) => each.id === openId));
	const photo = $derived<PhotoType | undefined>(items[index]);
	const isPdf = $derived(photo?.kind === 'pdf');
	const pageCount = $derived(isPdf ? Math.max(1, photo?.pageCount ?? 1) : 1);
	const isStacked = $derived(isPdf && isAllPages && pageCount > 1);
	const room = $derived(PAD + (isStacked ? STACK_ROOM : 0));
	const mine = $derived(photo ? work[photo.id] : undefined);
	// The edit on screen: the PDF page's own, or the attachment's.
	const current = $derived<EditType>(mine ? (isPdf ? (mine.pages[pageAt] ?? {}) : mine.edit) : {});
	// The attachment with what is changed so far, for what the stage gives its frame.
	const placed = $derived({ kind: photo?.kind });
	const aspect = $derived(photo ? pictureAspectOf(photo, pageAt + 1) : 4 / 3);
	const locked = $derived(lockedAspectOf(group, placed, current, aspect));
	const stageAspect = $derived(stageAspectOf(group, placed));

	// #343: the file the Details are about: a photo's own, or a PDF's or a video's (not the picture made of it).
	const detailsAddress = $derived(photo ? addressOf(photo) : '');
	const details = $derived(isDetailsOpen ? fileDetailsOf(detailsAddress) : undefined);
	// #595: the day a photo was taken, over its description in Text, as the report prints it; a PDF or a video has none.
	const textDate = $derived(
		tool === 'text' && photo && !photo.kind ? toPhotoDate(fileDetailsOf(photo.src)?.taken.at) : ''
	);
	// Every field the original had, read only once the Details are open on a file that kept them.
	const fields = $derived(details?.hasFieldList ? fieldListOf(detailsAddress) : undefined);
	const fieldGroups = $derived(toFieldGroups(fields ?? undefined));
	// #592: the file's details still on their way from the server, and every row of the Metadata table, the
	// description last as what the app added.
	const isReadingDetails = $derived(
		details === undefined &&
			Boolean(toFileId(detailsAddress)) &&
			!detailsAddress.startsWith('blob:')
	);
	const fieldRows = $derived(
		details ? toPhotoFieldRows(details, fieldGroups, addedOf(details)) : []
	);

	// #593: where the one open was taken, or was put; whether it can be put somewhere by hand (its file says no
	// place, and is no upload still on its way), and whether it was; the stage's others with a place, small on the
	// map; and the project's city, where the map waits when none has one.
	const here = $derived(photo && isDetailsOpen ? placeOf(photo) : undefined);
	const canPlace = $derived(
		Boolean(photo) &&
			!isReadingDetails &&
			!detailsAddress.startsWith('blob:') &&
			!(photo && filePlaceOf(photo))
	);
	const isSet = $derived(canPlace && Boolean(mine?.place));
	const others = $derived<PhotoMapPinType[]>(
		isDetailsOpen
			? items.flatMap((each) => {
					const at = each.id === openId ? undefined : placeOf(each);
					return at
						? [
								{
									id: each.id,
									src: pictureOf(each, 1, 200),
									edit: editIn(each),
									kind: each.kind ?? 'photo',
									...at
								}
							]
						: [];
				})
			: []
	);
	const home = $derived.by(() => {
		const city = rows.placeOf(look.project?.location ?? '');
		return city ? { latitude: city.lat, longitude: city.lng } : undefined;
	});
	const canTick = $derived(items.some((each) => each.id !== openId && !placeOf(each)));

	// The pop-up closes once its attachment has gone.
	$effect(() => {
		if (!photo) onclose();
	});

	// ---- What is shown. ----

	/** The app address of an attachment's own file: a photo's, or a PDF's or a video's (not the picture made of it). */
	function addressOf(each: PhotoType) {
		return each.kind ? (each.source ?? '') : each.src;
	}

	/** Where an attachment's file says it was taken, read once the Details are open; nothing when it does not say. */
	function filePlaceOf(each: PhotoType): PhotoMapPlaceType | undefined {
		const taken = isDetailsOpen ? fileDetailsOf(addressOf(each))?.taken : undefined;
		return taken?.latitude !== undefined && taken.longitude !== undefined
			? { latitude: taken.latitude, longitude: taken.longitude }
			: undefined;
	}

	/** Where an attachment was taken, else where it was put by hand (#593). */
	function placeOf(each: PhotoType) {
		return filePlaceOf(each) ?? work[each.id]?.place;
	}

	/** The picture of an attachment, or of a PDF's page (from 1), drawn here at `width` for a PDF's page. */
	function pictureOf(each: PhotoType, page = 1, width = 1600) {
		if (each.kind !== 'pdf' || !each.source) return each.src;
		return pagePictureOf(each.source, page, width) ?? (page === 1 ? each.src : '');
	}

	function editIn(each: PhotoType, page = 1): EditType {
		const kept = work[each.id];
		if (!kept) return editOf(each, page);
		return each.kind === 'pdf' ? (kept.pages[page - 1] ?? {}) : kept.edit;
	}

	// The crop: the whole picture as it is turned, as big as the room allows inside the room kept for the grips, the
	// frame over it, and the picture straightened about the frame's middle and grown so the frame stays covered.
	const crop = $derived.by(() => {
		if (!photo) return null;
		const turned = turnedAspect(aspect, current);
		const width = Math.max(0, Math.min(stageWidth - room * 2, (stageHeight - room * 2) * turned));
		const height = width / turned;
		const frame = frameOf(current, aspect, locked);
		const tilt = current.tilt ?? 0;
		const turns = current.turns ?? 0;
		const isSideways = turns % 2 !== 0;
		return {
			turned,
			width,
			height,
			frame,
			tilt,
			turns,
			grow: tiltCover(tilt, (frame.w * width) / (frame.h * height || 1)),
			imageWidth: isSideways ? height : width,
			imageHeight: isSideways ? width : height
		};
	});

	// Text: the attachment as it prints, as big as the room allows, its description typed over its foot.
	const printed = $derived.by(() => {
		if (!crop) return null;
		const shape = (crop.frame.w / crop.frame.h) * crop.turned;
		const width = Math.max(0, Math.min(stageWidth - room * 2, (stageHeight - room * 2) * shape));
		return { width, height: width / shape };
	});

	// ---- Changes, kept for undo. ----

	function remember() {
		history.push(JSON.stringify(work));
		future = [];
	}

	// A change to the edit on screen: to every page of a PDF while All pages is on.
	function apply(change: (edit: EditType) => void) {
		if (!mine) return;
		if (!isPdf) change(mine.edit);
		else if (isAllPages) for (const page of mine.pages) change(page);
		else if (mine.pages[pageAt]) change(mine.pages[pageAt]);
	}

	function change(how: (edit: EditType) => void) {
		if (!mine) return;
		remember();
		apply(how);
	}

	function undo() {
		const last = history.pop();
		if (!last) return;
		future.push(JSON.stringify(work));
		work = JSON.parse(last);
	}

	function redo() {
		const next = future.pop();
		if (!next) return;
		history.push(JSON.stringify(work));
		work = JSON.parse(next);
	}

	function rotate() {
		change((edit) => {
			edit.turns = ((edit.turns ?? 0) + 1) % 4;
			edit.frame = undefined;
		});
	}

	function flip() {
		change((edit) => {
			edit.isFlipped = !edit.isFlipped;
			if (edit.frame) edit.frame = { ...edit.frame, x: 1 - edit.frame.x - edit.frame.w };
		});
	}

	// A shape picked for this attachment wins over the stage's; none goes back to the stage's (Justin, 2026-11-27:
	// "I don't ever want to be locked in"). Where the stage sets no shape, Free is where every picture starts, so it is
	// kept as none. Original shows the whole picture again (Justin, 2026-11-27: "if you click original, it would make
	// the crop bounds the full width and height of the image"); any other shape takes the biggest frame of it around
	// the frame's middle; Free leaves the frame as it is, free to drag.
	function pickRatio(ratio: CropRatioType | undefined) {
		if (!photo) return;
		const kept = !stageAspect && ratio === 'free' ? undefined : ratio;
		change((edit) => {
			if (kept) edit.ratio = kept;
			else delete edit.ratio;
			if (kept === 'original') {
				delete edit.frame;
				return;
			}
			const shape = lockedAspectOf(group, placed, { ...edit }, aspect);
			if (shape)
				edit.frame = centredFrame(
					shape / turnedAspect(aspect, edit),
					frameOf({ ...edit }, aspect, shape)
				);
		});
	}

	// Reset brings back the whole picture, as a change that waits for the ✓.
	function reset() {
		change((edit) => {
			for (const key of Object.keys(edit) as (keyof EditType)[]) delete edit[key];
		});
	}

	// Popout on or off (#585): on is saved as 1, and one saved with 2 or 4 to a page stays as it is until it is turned.
	function togglePopOut() {
		if (!mine) return;
		remember();
		mine.ownLayout = mine.ownLayout ? 0 : 1;
	}

	// An attachment with its changes so far, as the ✓ keeps it; one left as it came is itself, untouched, so its crop
	// from before #295 stays as it was for the app on dev.app.
	function workedOf(each: PhotoType): PhotoType {
		const done = work[each.id];
		if (!done || JSON.stringify(done) === opened[each.id]) return each;
		const worked: PhotoType = { ...each };
		if (each.kind === 'pdf') {
			const pages = done.pages.map(cleanEdit);
			const first = JSON.stringify(pages[0] ?? null);
			const isSame = pages.every((page) => JSON.stringify(page ?? null) === first);
			worked.edit = isSame ? pages[0] : undefined;
			worked.pageEdits = isSame
				? undefined
				: Object.fromEntries(pages.flatMap((page, at) => (page ? [[String(at + 1), page]] : [])));
		} else worked.edit = cleanEdit(done.edit);
		worked.description = done.words;
		worked.ownLayout = (done.ownLayout || undefined) as PhotoType['ownLayout'];
		if (done.place) worked.place = { ...done.place };
		else delete worked.place;
		return worked;
	}

	// The ✓: every attachment changed takes its changes, then the pop-up closes.
	function save() {
		for (const each of group.photos) {
			const worked = workedOf(each);
			if (worked === each) continue;
			Object.assign(each, worked);
			if (!worked.place) delete each.place;
		}
		onsave();
		onclose();
	}

	// #594: the stage as the Layout tool draws its page, with the changes so far.
	const worked = $derived<GroupType>({ ...group, photos: group.photos.map(workedOf) });

	// ---- Moving between the stage's attachments: the strip, a swipe, the arrow keys. ----

	// The pages under the one on top of a PDF's stack: the next two after it, from the start again.
	function underOf(top: number, count: number) {
		return [1, 2].filter((step) => step < count).map((step) => (top + step) % count);
	}

	// A tap on the strip changes the page on screen at once; a swipe or an arrow key slides to it.
	function goTo(next: number, page = 0, isSwiped = false) {
		const target = items[next];
		if (!target || isGliding) return;
		stopPlacing();
		if (next === index && (page === pageAt || !isSwiped)) {
			pageAt = page;
			return;
		}
		const by = next > index || (next === index && page > pageAt) ? 1 : -1;
		isGliding = true;
		offset = -by * (stageWidth + GAP);
		setTimeout(() => {
			isGliding = false;
			openId = target.id;
			pageAt = page;
			offset = by * (stageWidth + GAP);
			requestAnimationFrame(() =>
				requestAnimationFrame(() => {
					isGliding = true;
					offset = 0;
					setTimeout(() => (isGliding = false), SLIDE_MS);
				})
			);
		}, SLIDE_MS);
	}

	// The attachment, or the PDF's page, one along (`by` 1) or one back (-1): with All pages off a PDF's pages come one
	// by one first (Justin, 2026-11-27), and one stepped back into is met at its last page. None at either end.
	function stepOf(by: 1 | -1) {
		if (isPdf && !isAllPages) {
			const page = pageAt + by;
			if (page >= 0 && page < pageCount) return { at: index, page };
		}
		const next = items[index + by];
		if (!next) return undefined;
		const isPaged = by < 0 && next.kind === 'pdf' && !isAllPages;
		return { at: index + by, page: isPaged ? Math.max(1, next.pageCount ?? 1) - 1 : 0 };
	}

	function slideBack() {
		isGliding = true;
		offset = 0;
		setTimeout(() => (isGliding = false), SLIDE_MS);
	}

	function askDelete() {
		const gone = photo;
		if (!gone) return;
		look.confirm({
			title: `Delete ${noun ?? ATTACHMENT_NOUNS[gone.kind ?? 'photo']}?`,
			note: deleteNote ?? `It leaves the ${word} and the report.`,
			onyes: () => {
				const at = group.photos.findIndex((each) => each.id === gone.id);
				if (at < 0) return;
				group.photos.splice(at, 1);
				delete work[gone.id];
				delete opened[gone.id];
				const next = group.photos[at] ?? group.photos[at - 1];
				onsave();
				if (next) {
					openId = next.id;
					pageAt = 0;
				}
			}
		});
	}

	// A click beside the desktop box closes it, unless a change waits for the ✓.
	function dim() {
		if (!isEdited) onclose();
	}

	// ---- The picture: a grip or the frame sizes or moves the crop; anywhere else swipes to the next one. ----

	const HANDLES: HandleType[] = ['nw', 'ne', 'sw', 'se', 'n', 's', 'e', 'w'];

	let hold: {
		kind: 'frame' | 'swipe';
		pointerId: number;
		x: number;
		y: number;
		handle?: HandleType;
		start?: FrameType;
		k?: number;
		isMoved: boolean;
		way: '' | 'side' | 'down';
		time: number;
	} | null = null;
	// The frame's grid lines show only while the frame is dragged or pinched (Justin, 2026-11-28: "That's the only
	// time we should show the grid lines"), as Google Photos does.
	let isFraming = $state(false);
	// The crop's box, the whole picture as drawn, where two fingers or the wheel are measured from.
	let cropBox: HTMLElement | undefined;
	const keepCropBox: Attachment<HTMLElement> = (node) => {
		cropBox = node;
		return () => {
			if (cropBox === node) cropBox = undefined;
		};
	};

	// Two fingers or the mouse wheel on the crop (#537). A pinch is one step to undo, as a drag of the frame is; the
	// first finger's hold gives way to it: a drag of the frame it began is taken back, its step kept for the pinch, and
	// a swipe slides back.
	const pinch = new PhotoPinch({
		box: () => cropBox?.getBoundingClientRect(),
		frame: () => crop?.frame ?? { x: 0, y: 0, w: 1, h: 1 },
		onstart: () => {
			const before = hold?.kind === 'frame' ? history.at(-1) : undefined;
			if (before) work = JSON.parse(before);
			else {
				if (hold?.isMoved) slideBack();
				remember();
			}
			hold = null;
			isFraming = false;
		},
		onframe: (frame) => apply((edit) => (edit.frame = frame)),
		onend: (isChanged) => {
			if (!isChanged) history.pop();
		}
	});

	function onstagedown(event: PointerEvent) {
		// The Details' map and table take their own fingers.
		if (isGliding || isDetailsOpen || isMoreOpen()) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		const target = event.target as HTMLElement;
		if (target.closest('textarea, button, a')) return;
		try {
			(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		} catch {
			// A pointer already gone cannot be held.
		}
		if (tool === 'crop' && crop && event.pointerType === 'touch' && pinch.down(event)) return;
		if (hold) return;
		const handle = target.closest<HTMLElement>('[data-handle]')?.dataset.handle as
			| HandleType
			| undefined;
		const base = {
			pointerId: event.pointerId,
			x: event.clientX,
			y: event.clientY,
			isMoved: false,
			way: '' as const,
			time: event.timeStamp
		};
		if (tool === 'crop' && handle && crop && !(handle === 'move' && isWholeFrame(crop.frame))) {
			remember();
			hold = {
				...base,
				kind: 'frame',
				handle,
				start: { ...crop.frame },
				k: locked ? locked / crop.turned : undefined
			};
			return;
		}
		if (stepOf(1) || stepOf(-1)) hold = { ...base, kind: 'swipe' };
	}

	function onstagemove(event: PointerEvent) {
		if (pinch.move(event)) return;
		if (!hold || event.pointerId !== hold.pointerId) return;
		const dx = event.clientX - hold.x;
		const dy = event.clientY - hold.y;
		if (hold.kind === 'frame' && crop && hold.start && hold.handle) {
			// The frame follows only once the finger is clearly moving, from where it was then, so it never jumps.
			if (!hold.isMoved) {
				if (Math.hypot(dx, dy) < DRAG_START) return;
				hold.x = event.clientX;
				hold.y = event.clientY;
			}
			hold.isMoved = true;
			isFraming = true;
			const frame = draggedFrame(
				hold.start,
				hold.handle,
				(event.clientX - hold.x) / (crop.width || 1),
				(event.clientY - hold.y) / (crop.height || 1),
				hold.k
			);
			apply((edit) => (edit.frame = frame));
			return;
		}
		if (!hold.way) {
			if (Math.hypot(dx, dy) < DRAG_START) return;
			hold.way = Math.abs(dx) >= Math.abs(dy) ? 'side' : 'down';
		}
		if (hold.way !== 'side') return;
		hold.isMoved = true;
		const isEnd = !stepOf(dx > 0 ? -1 : 1);
		offset = isEnd ? dx * 0.3 : dx;
	}

	function onstageup(event: PointerEvent) {
		if (pinch.up(event)) return;
		if (!hold || event.pointerId !== hold.pointerId) return;
		const done = hold;
		hold = null;
		if (done.kind === 'frame') {
			isFraming = false;
			if (!done.isMoved) history.pop();
			return;
		}
		if (!done.isMoved) return;
		const speed = offset / Math.max(1, event.timeStamp - done.time);
		const by = offset < -50 || speed < -0.5 ? 1 : offset > 50 || speed > 0.5 ? -1 : 0;
		const step = by ? stepOf(by) : undefined;
		if (step) goTo(step.at, step.page, true);
		else slideBack();
	}

	// The mouse wheel, or a trackpad's pinch, zooms the crop around the pointer (#537).
	function onstagewheel(event: WheelEvent) {
		if (tool !== 'crop' || !crop || hold || isGliding || isDetailsOpen || isMoreOpen()) return;
		event.preventDefault();
		pinch.wheel(event);
	}

	// ---- The straighten dial: its lines slide under the finger, the mark in the middle stays put. ----

	let dial: { pointerId: number; x: number; tilt: number; isMoved: boolean } | null = null;
	let isTurning = $state(false);

	function ondialdown(event: PointerEvent) {
		if (dial) return;
		event.preventDefault();
		try {
			(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		} catch {
			// A pointer already gone cannot be held.
		}
		remember();
		dial = {
			pointerId: event.pointerId,
			x: event.clientX,
			tilt: current.tilt ?? 0,
			isMoved: false
		};
		isTurning = true;
	}

	function ondialmove(event: PointerEvent) {
		if (!dial || event.pointerId !== dial.pointerId) return;
		let tilt = Math.min(45, Math.max(-45, dial.tilt - (event.clientX - dial.x) / DEG));
		if (Math.abs(tilt) < 0.75) tilt = 0;
		tilt = Math.round(tilt * 10) / 10;
		dial.isMoved = true;
		apply((edit) => (edit.tilt = tilt || undefined));
	}

	function ondialup(event: PointerEvent) {
		if (!dial || event.pointerId !== dial.pointerId) return;
		if (!dial.isMoved) history.pop();
		dial = null;
		isTurning = false;
	}

	// The dial with the keys: a degree a press, ten with Shift.
	function ondialkey(event: KeyboardEvent) {
		const by = event.key === 'ArrowLeft' ? 1 : event.key === 'ArrowRight' ? -1 : 0;
		if (!by) return;
		event.preventDefault();
		event.stopPropagation();
		const tilt = Math.min(45, Math.max(-45, (current.tilt ?? 0) + by * (event.shiftKey ? 10 : 1)));
		change((edit) => (edit.tilt = tilt || undefined));
	}

	// ---- Details (#343, #592). ----

	// What the app added beside the file's own fields: the description, and where the time or place came from when the
	// phone gave them as the photo was added rather than the file.
	function addedOf(about: FileDetailsType) {
		const added = [];
		if (mine?.words) added.push({ name: 'Description', value: mine.words });
		if (about.taken.from === 'device' || about.taken.from === 'file-device')
			added.push({ name: 'Time and place', value: toTakenFromLabel(about.taken.from) });
		if (about.isOriginalKept) added.push({ name: 'Original', value: 'Kept too, as it arrived' });
		if (mine?.place && about.taken.latitude === undefined)
			added.push({
				name: 'Place',
				value: `${toPlaceLabel({ from: '', ...mine.place })} · set by hand`
			});
		return added;
	}

	// A tool tapped while the Details are open leaves them for it.
	function pickTool(picked: 'crop' | 'text' | 'layout') {
		stopPlacing();
		isDetailsOpen = false;
		tool = picked;
	}

	// ---- Placing one with no place (#593). ----

	function stopPlacing() {
		isPlacing = false;
		ticked = [];
	}

	// Place, or Move: the map moves under the photo, held still, until Set Place or Cancel.
	function startPlacing() {
		ticked = [];
		isPlacing = true;
	}

	// Set Place: the spot under the photo's tail goes to the one open and every one ticked, as one change that waits
	// for the ✓.
	function setPlace() {
		const at = mapView?.takeSpot();
		if (!at) return;
		remember();
		for (const each of [openId, ...ticked]) {
			const kept = work[each];
			if (kept) kept.place = { ...at };
		}
		stopPlacing();
	}

	// A tap on the strip while placing ticks one with no place, or unticks it; otherwise it goes to it.
	function pickAt(at: number, page = 0) {
		if (!isPlacing) return goTo(at, page);
		const each = items[at];
		if (!each || each.id === openId || placeOf(each)) return;
		ticked = ticked.includes(each.id)
			? ticked.filter((id) => id !== each.id)
			: [...ticked, each.id];
	}

	// A tap on another's pin on the map goes to it.
	function pickPinned(id: string) {
		const at = items.findIndex((each) => each.id === id);
		if (at >= 0) goTo(at);
	}

	// Every field as plain text, onto the clipboard; "Copied" shows for a moment.
	async function copyFields() {
		await navigator.clipboard.writeText(toFieldText(fieldGroups));
		copiedAt = Date.now();
		setTimeout(() => {
			if (Date.now() - copiedAt >= 1900) copiedAt = 0;
		}, 2000);
	}

	// ---- Keys, the top layer, the description box. ----

	// More's menu, while it is open, has the keys: Escape shuts it (the menu does that itself) and the pop-up stays.
	function isMoreOpen() {
		return Boolean(moreBox?.querySelector('[aria-expanded="true"]'));
	}

	// Escape leaves when nothing waits for the ✓; the arrow keys move between attachments; Ctrl or Cmd with Z undoes,
	// with Shift too redoes. A question on top (the delete) and More's open menu keep their own keys.
	function onkeydown(event: KeyboardEvent) {
		if (look.asking || isMoreOpen()) return;
		const isInField = (event.target as HTMLElement | null)?.closest?.('input, textarea');
		if (event.key === 'Escape') {
			event.preventDefault();
			if (isPlacing) stopPlacing();
			else if (!isEdited) onclose();
			return;
		}
		if (isInField) return;
		if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
			event.preventDefault();
			const step = stepOf(event.key === 'ArrowLeft' ? -1 : 1);
			if (step) goTo(step.at, step.page, true);
		}
		if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
			event.preventDefault();
			if (event.shiftKey) redo();
			else undo();
		}
	}

	// It opens in the browser's top layer, as every sheet does, so it covers the floating bar; Safari 16 has no
	// popovers and keeps it on top by its z-index. The page behind does not scroll under it; the Details scroll.
	const lift: Attachment<HTMLElement> = (node) => {
		node.showPopover?.();
		const stop = (event: WheelEvent) => {
			if (!(event.target as Element | null)?.closest?.('[data-scroll]')) event.preventDefault();
		};
		node.addEventListener('wheel', stop, { passive: false });
		return () => node.removeEventListener('wheel', stop);
	};

	// The description grows with what is typed, and opens with the cursor at its end.
	function fit(area: HTMLTextAreaElement) {
		area.style.height = 'auto';
		area.style.height = `${area.scrollHeight}px`;
	}

	const focusWords: Attachment<HTMLTextAreaElement> = (area) => {
		fit(area);
		area.focus({ preventScroll: true });
		area.setSelectionRange(area.value.length, area.value.length);
	};

	// The strip keeps the attachment open in view.
	const keepInView: Attachment<HTMLElement> = (node) => {
		$effect(() => {
			void openId;
			void pageAt;
			void tick().then(() =>
				node
					.querySelector('[data-current]')
					?.scrollIntoView?.({ block: 'nearest', inline: 'center', behavior: 'smooth' })
			);
		});
	};

	// A ratio's shape drawn small on its button: 18 pixels on its longer side, dashed for Free.
	function glyphOf(ratio: string, value?: number) {
		const shape = value ?? (ratio === 'original' ? (crop?.turned ?? 4 / 3) : RATIO_VALUES[ratio]);
		if (!shape) return { width: 16, height: 12 };
		return shape >= 1 ? { width: 18, height: 18 / shape } : { width: 18 * shape, height: 18 };
	}

	// The stage's shape, the first of the ratio buttons when it sets one: its name, and what it is in words.
	const stageShapeName = $derived(`${word.charAt(0).toUpperCase()}${word.slice(1)}`);
	const stageShapeLabel = $derived(
		fitOf(group) === 'fit'
			? `${PHOTO_RATIOS.find(({ id: each }) => each === ratioOf(group))?.label}, the ${word}’s Ratio`
			: `Shaped to fill the ${word}’s page`
	);

	// Where this one is among the stage's attachments, under the picture (a PDF alone: which page).
	const shownAt = $derived(
		items.length > 1
			? `${index + 1} of ${items.length}`
			: isPdf && pageCount > 1
				? `Page ${pageAt + 1} of ${pageCount}`
				: ''
	);

	// The arrows on each side of it: where each goes, none at either end.
	const back = $derived(stepOf(-1));
	const on = $derived(stepOf(1));

	// The address names the attachment on screen, so a copied link opens the editor on it (Justin, 2026-11-28), and
	// forgets it once the editor shuts.
	$effect(() => {
		if (photo) look.editingId = photo.id;
	});
	$effect(() => () => {
		look.editingId = '';
	});

	// What Open or Play in the ⋮ opens: the PDF, or the video played in the app.
	const openLink = $derived(
		photo?.kind && photo.source
			? photo.kind === 'video'
				? toVideoLink(location.origin, photo.source) || photo.source
				: photo.source
			: ''
	);

	const DELETE: MenuOptionType = {
		id: 'delete',
		label: 'Delete',
		icon: 'icon-[mdi--trash-can-outline]',
		isDanger: true
	};
	const deletes = $derived(photo && canDelete(photo) ? [DELETE] : []);
	const MORE = $derived<MenuOptionType[]>(
		isPictureOnly
			? deletes
			: [
					// The PDF or the video itself, in a new tab (#327), kept here out of the way of the tools.
					...(openLink
						? [
								photo?.kind === 'video'
									? { id: 'open', label: 'Play the video', icon: 'icon-[mdi--play-circle-outline]' }
									: { id: 'open', label: 'Open the PDF', icon: 'icon-[mdi--open-in-new]' }
							]
						: []),
					...deletes
				]
	);

	function pickMore(choice: string) {
		if (choice === 'delete') askDelete();
		else if (choice === 'open' && openLink) window.open(openLink, '_blank', 'noopener');
	}

	// Its list opens from More's right edge on a phone and its left edge on a wider screen.
	const isWide = $derived(!mq.sm);

	// What is picked, a shape, a tool or Flip, shows by its icon in bright blue, its word white, on no grey (Justin,
	// 2026-11-28: "make the icon blue, like a bright blue like that color, with the white text").
	const PICKED = 'text-primary-400';

	// #592: the Details' two views, in Rotate and Flip's place at the top.
	const DETAILS_VIEWS = [
		{ id: 'preview', word: 'Preview', icon: 'icon-[mdi--map-marker-radius-outline]' },
		{ id: 'metadata', word: 'Metadata', icon: 'icon-[mdi--table]' }
	] as const;

	// Rotate and Flip at the top look as they did under the strip, the icon over its word (Justin, 2026-11-27: "just
	// like this at the top. And not buttons").
	const topClass =
		'flex w-[52px] shrink-0 flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[10.5px] leading-none font-semibold transition';
	const optionClass =
		'flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[10.5px] leading-none font-semibold transition md:flex-none md:px-3';
	const toolClass =
		'flex w-[76px] flex-col items-center gap-[3px] rounded-[14px] pt-[7px] pb-1.5 text-[11px] font-semibold text-neutral-500 transition md:h-11 md:w-auto md:flex-row md:gap-2 md:rounded-full md:px-[18px] md:py-0 md:text-sm md:hover:text-on-shade';
</script>

<svelte:window {onkeydown} />

<!-- A switch under the picture, All Pages or Popout, on the black: its name, its ?, then the switch, which a tap on
     the name flips too. Its ? is the question mark's outline, filled under the pointer (Justin, 2026-12-01: "outline
     instead of filled. They should only be filled whenever you hover over them"). -->
{#snippet editorSwitch(name: string, key: string, isOn: boolean, title: string, flip: () => void)}
	<div
		class="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-neutral-300"
		data-switch={key}
	>
		<label
			for="{uid}-{key}"
			class="cursor-pointer whitespace-nowrap">{name}</label
		>{#if rows.helpOf(`photo.${key}`)}<Help
				label={name}
				text={rows.helpOf(`photo.${key}`)}
				class="text-neutral-500 hover:text-on-shade [&>.help-icon]:icon-[mdi--help-circle-outline] hover:[&>.help-icon]:icon-[mdi--help-circle]"
			/>{/if}<button
			id="{uid}-{key}"
			type="button"
			class="relative h-5 w-[34px] shrink-0 rounded-full transition before:absolute before:-inset-2 before:content-[''] {isOn
				? 'bg-primary'
				: 'bg-on-shade/25'}"
			role="switch"
			aria-checked={isOn}
			{title}
			onclick={flip}
			><span
				class="absolute top-0.5 size-4 rounded-full bg-surface shadow transition-all {isOn
					? 'left-4'
					: 'left-0.5'}"
			></span></button
		>
	</div>
{/snippet}

<div
	popover="manual"
	class="fixed z-[110] m-0 size-full max-h-none max-w-none overflow-visible border-0 bg-transparent p-0 text-on-shade"
	style="inset: 0"
	{@attach lift}
>
	<button
		type="button"
		class="fixed inset-0 hidden cursor-default bg-secondary/60 md:block"
		aria-label="Close"
		tabindex="-1"
		onclick={dim}
		transition:fade={{ duration: 180 }}
	></button>
	<div
		class="fixed inset-0 flex flex-col bg-[#05070b] md:inset-auto md:top-1/2 md:left-1/2 md:h-[min(812px,calc(100dvh-48px))] md:w-[min(1040px,calc(100vw-48px))] md:-translate-x-1/2 md:-translate-y-1/2 md:overflow-hidden md:rounded-3xl md:shadow-[0_30px_80px_-20px_rgb(0_0_0/0.7)]"
		role="dialog"
		aria-modal="true"
		aria-label="Edit {noun ?? ATTACHMENT_NOUNS[photo?.kind ?? 'photo']}"
		data-editor
		transition:fade={{ duration: 180 }}
	>
		<!-- The top, its middle truly in the middle whatever is on either side (Justin, 2026-11-27): back, or the X once
		     something changed; Rotate and Flip; the i, the ⋮, and the ✓ once something changed. On a phone the middle
		     has a row of its own under the rest. -->
		<div
			class="box-content grid shrink-0 grid-cols-[1fr_auto] items-center gap-x-1 px-2 pt-[env(safe-area-inset-top)] pb-1 md:h-16 md:grid-cols-[1fr_auto_1fr] md:px-2.5 md:pt-0 md:pb-0"
		>
			<div class="flex h-14 items-center justify-self-start md:h-auto">
				<Button
					ghost
					invert
					lg
					icon={isEdited ? 'icon-[mdi--close]' : 'icon-[mdi--arrow-left]'}
					aria-label={isEdited ? 'Close without saving' : 'Back'}
					title={isEdited ? 'Close without saving' : 'Back'}
					data-editor-close
					onclick={onclose}
				/>
			</div>
			<div
				class="col-span-2 row-start-2 flex min-w-0 items-center justify-center gap-1.5 md:col-span-1 md:col-start-2 md:row-start-1"
				data-editor-middle
			>
				{#if isDetailsOpen && photo}
					<!-- #592: Preview, the photo on a map, and Metadata, every field, in Rotate and Flip's place. -->
					{#each DETAILS_VIEWS as each (each.id)}
						{@const isOn = detailsView === each.id}
						<button
							type="button"
							class="{topClass} w-[64px] {isOn
								? 'text-on-shade'
								: 'text-neutral-500 hover:text-on-shade'}"
							aria-pressed={isOn}
							data-details-view={each.id}
							onclick={() => {
								stopPlacing();
								detailsView = each.id;
							}}><span class="{each.icon} size-5 {isOn ? PICKED : ''}"></span>{each.word}</button
						>
					{/each}
				{:else if mine}
					<button
						type="button"
						class="{topClass} text-neutral-500 hover:text-on-shade"
						data-edit="rotate"
						onclick={rotate}><span class="icon-[mdi--rotate-left] size-5"></span>Rotate</button
					>
					<button
						type="button"
						class="{topClass} {current.isFlipped
							? 'text-on-shade'
							: 'text-neutral-500 hover:text-on-shade'}"
						aria-pressed={Boolean(current.isFlipped)}
						data-edit="flip"
						onclick={flip}
						><span class="icon-[mdi--flip-horizontal] size-5 {current.isFlipped ? PICKED : ''}"
						></span>Flip</button
					>
				{/if}
			</div>
			<div class="col-start-2 row-start-1 flex items-center gap-1 justify-self-end md:col-start-3">
				{#if !isPictureOnly}
					<Button
						ghost
						invert
						md
						icon="icon-[mdi--information-outline]"
						iconToggle="icon-[mdi--information]"
						toggled={isDetailsOpen}
						aria-label="Details"
						title="Details"
						aria-pressed={isDetailsOpen}
						onclick={() => {
							stopPlacing();
							isDetailsOpen = !isDetailsOpen;
						}}
					/>
				{/if}
				<div
					bind:this={moreBox}
					class={MORE.length ? '' : 'hidden'}
				>
					<Menu
						label="More"
						value=""
						options={MORE}
						align={isWide ? 'left' : 'right'}
						button={(_, isOpen) => ({
							ghost: true,
							invert: true,
							md: true,
							icon: 'icon-[mdi--dots-vertical]',
							title: 'More',
							toggled: isOpen
						})}
						onpick={pickMore}
					/>
				</div>
				{#if isEdited}
					<span in:fade={{ duration: 140 }}>
						<Button
							primary
							heavy
							md
							class="rounded-full"
							icon="icon-[mdi--check]"
							aria-label="Save"
							title="Save"
							data-editor-save
							onclick={save}
						/>
					</span>
				{/if}
			</div>
		</div>

		<!-- The picture. The swipe is for a finger or the mouse; the strip and the arrow keys move along too. -->
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			class="relative min-h-0 flex-1 overflow-hidden md:mx-6 {isDetailsOpen ? '' : 'touch-none'}"
			bind:clientWidth={stageWidth}
			bind:clientHeight={stageHeight}
			onpointerdown={onstagedown}
			onpointermove={onstagemove}
			onpointerup={onstageup}
			onpointercancel={onstageup}
			onwheel={onstagewheel}
			data-stage
		>
			<div
				class="absolute inset-0 flex items-center justify-center will-change-transform {isGliding
					? 'transition-transform duration-[260ms] ease-[cubic-bezier(0.2,0.8,0.2,1)]'
					: ''} {isDetailsOpen ? 'invisible' : ''}"
				style:transform="translateX({offset}px)"
			>
				{#if photo && isStacked && crop && tool !== 'layout'}
					{@const box = tool === 'text' && printed ? printed : crop}
					<!-- All pages on: the next pages under the one on screen, each a little further up and to the right, as
					     selected photos stack (#402); a tap on one brings it up. Laid in the middle as the page on screen is. -->
					{#each underOf(pageAt, pageCount).toReversed() as page (page)}
						{@const depth = (page - pageAt + pageCount) % pageCount}
						{@const own = editIn(photo, page + 1)}
						<button
							type="button"
							class="absolute overflow-hidden rounded-[3px] bg-surface shadow-[0_6px_20px_rgb(0_0_0/0.5)]"
							style="width: {box.width}px; height: {box.height}px; transform: translate({depth *
								STACK_STEP}px, {-depth * STACK_STEP * 0.7}px) rotate({depth * 2.5}deg)"
							aria-label="Bring page {page + 1} on top"
							data-stack-page={page + 1}
							onclick={() => goTo(index, page)}
						>
							{#if pictureOf(photo, page + 1)}
								<Picture
									src={pictureOf(photo, page + 1)}
									edit={tool === 'text' ? own : { turns: own.turns, isFlipped: own.isFlipped }}
									aspect={pictureAspectOf(photo, page + 1)}
									fit={tool === 'text' ? 'fill' : 'fit'}
									width={box.width}
									height={box.height}
									class="pointer-events-none"
								/>
							{/if}
						</button>
					{/each}
				{/if}
				{#if photo && tool === 'layout'}
					<!-- #594: the report page it lands on. -->
					<PhotoPage
						group={worked}
						id={photo.id}
						page={isPdf ? pageAt + 1 : 1}
						{word}
					/>
				{:else if photo && !pictureOf(photo, pageAt + 1)}
					<!-- A PDF still on its way, or a page not drawn yet. -->
					<span class="relative flex flex-col items-center gap-2 text-sm text-base-400">
						<span class="{ATTACHMENT_ICONS[photo.kind ?? 'photo']} size-10 text-base-500"></span>
						{isPdf ? `Page ${pageAt + 1}` : 'Not ready yet'}
					</span>
				{:else if photo && tool === 'crop' && crop && mine}
					{@const view = pinch.view}
					{@const shown = pinch.framed(crop.frame)}
					<div
						class="relative shrink-0"
						style="width: {crop.width}px; height: {crop.height}px"
						{@attach keepCropBox}
						data-crop
					>
						<!-- While two fingers or the wheel zoom the photo, it is drawn zoomed and moved so the frame holds still
						     (#537); let go, it eases back to the whole photo. -->
						<div
							class="absolute inset-0 origin-top-left"
							style:transform="translate({view.x * crop.width}px, {view.y * crop.height}px) scale({view.zoom})"
							data-crop-view
						>
							<div
								class="absolute inset-0 overflow-hidden {isPdf ? 'bg-surface' : ''} {isStacked
									? 'outline-2 outline-offset-2 outline-label-sky-400'
									: ''}"
							>
								<div
									class="absolute top-0 left-0"
									style="width: {crop.width}px; height: {crop.height}px; transform-origin: {(crop
										.frame.x +
										crop.frame.w / 2) *
										crop.width}px {(crop.frame.y + crop.frame.h / 2) *
										crop.height}px; transform: rotate({crop.tilt}deg) scale({crop.grow})"
								>
									<img
										src={pictureOf(photo, pageAt + 1)}
										alt=""
										draggable="false"
										class="pointer-events-none absolute block max-w-none select-none"
										style="left: {(crop.width - crop.imageWidth) / 2}px; top: {(crop.height -
											crop.imageHeight) /
											2}px; width: {crop.imageWidth}px; height: {crop.imageHeight}px; transform: scaleX({current.isFlipped
											? -1
											: 1}) rotate({-crop.turns * 90}deg)"
									/>
								</div>
								<!-- What the crop leaves out, dimmed. -->
								<div
									class="pointer-events-none absolute shadow-[0_0_0_9999px_rgb(5_7_11/0.62)]"
									style="left: {crop.frame.x * crop.width}px; top: {crop.frame.y *
										crop.height}px; width: {crop.frame.w * crop.width}px; height: {crop.frame.h *
										crop.height}px"
								></div>
							</div>
						</div>
						<!-- The frame stands over the picture's edge, never cut off: its corners stay in view, white brackets a little
						     way out from the picture with black between (Justin, 2026-11-28, as Google Photos draws them). Its edges
						     still take hold, unseen; its outline and grid show only while it is dragged or pinched, or the picture
						     turned. It is drawn where the zoomed photo puts it, so it keeps its size while the photo zooms. -->
						<div
							class="absolute cursor-move {isFraming || isTurning || pinch.isPinching
								? 'outline outline-on-shade/70'
								: ''}"
							style="left: {shown.x * crop.width}px; top: {shown.y *
								crop.height}px; width: {shown.w * crop.width}px; height: {shown.h * crop.height}px"
							data-handle="move"
						>
							{#if isRound}
								<span
									class="pointer-events-none absolute inset-0 rounded-full border-2 border-on-shade/85"
								></span>
							{/if}
							{#if isFraming || isTurning || pinch.isPinching}
								{#each [1, 2] as at (at)}
									<span
										class="pointer-events-none absolute inset-y-0 w-px bg-on-shade/45"
										style="left: {at * 33.333}%"
										data-grid-line
									></span>
									<span
										class="pointer-events-none absolute inset-x-0 h-px bg-on-shade/45"
										style="top: {at * 33.333}%"
										data-grid-line
									></span>
								{/each}
							{/if}
							{#if isTurning}
								{#each [1, 2, 3, 4, 5, 7, 8, 9, 10, 11] as at (at)}
									<span
										class="pointer-events-none absolute inset-y-0 w-px bg-on-shade/20"
										style="left: {(at * 100) / 12}%"
									></span>
									<span
										class="pointer-events-none absolute inset-x-0 h-px bg-on-shade/20"
										style="top: {(at * 100) / 12}%"
									></span>
								{/each}
							{/if}
							{#each HANDLES as handle (handle)}
								<span
									class="absolute grid size-11 place-items-center {handle.includes('n')
										? '-top-[22px]'
										: handle.includes('s')
											? '-bottom-[22px]'
											: 'top-1/2 -mt-[22px]'} {handle.includes('w')
										? '-left-[22px]'
										: handle.includes('e')
											? '-right-[22px]'
											: 'left-1/2 -ml-[22px]'} {handle === 'n' || handle === 's'
										? 'cursor-ns-resize'
										: handle === 'e' || handle === 'w'
											? 'cursor-ew-resize'
											: handle === 'nw' || handle === 'se'
												? 'cursor-nwse-resize'
												: 'cursor-nesw-resize'}"
									data-handle={handle}
								>
									{#if handle.length === 2}
										<!-- A corner: two short bars, 6px out from the picture's corner. -->
										<span
											class="pointer-events-none absolute size-[26px] border-surface {handle.includes(
												'n'
											)
												? 'top-[13px] border-t-[3px]'
												: 'bottom-[13px] border-b-[3px]'} {handle.includes('w')
												? 'left-[13px] border-l-[3px]'
												: 'right-[13px] border-r-[3px]'}"
										></span>
									{/if}
								</span>
							{/each}
						</div>
					</div>
				{:else if photo && tool === 'text' && printed && crop && mine}
					<!-- Text: the attachment as it prints, the description typed over its foot, the day it was taken over that. -->
					<Picture
						src={pictureOf(photo, pageAt + 1)}
						edit={current}
						frame={crop.frame}
						{aspect}
						width={printed.width}
						height={printed.height}
						class="shrink-0 rounded-sm {isPdf ? 'bg-surface' : 'bg-secondary'} {isStacked
							? 'outline-2 outline-offset-2 outline-label-sky-400'
							: ''}"
					>
						<div
							class="absolute inset-x-0 bottom-0 z-[4] bg-linear-to-t from-shade/75 via-shade/40 to-transparent px-3.5 pt-9 pb-3"
						>
							{#if textDate}
								<span
									class="mb-1.5 flex items-center gap-1.5 text-[15px] leading-snug font-medium text-on-shade tabular-nums"
									data-photo-date
									><span
										class="icon-[mdi--calendar-blank-outline] size-[1.2em] shrink-0"
										aria-hidden="true"
									></span>{textDate}</span
								>
							{/if}
							<textarea
								rows="1"
								class="-mx-[7px] -my-[5px] block min-h-7 w-[76%] resize-none overflow-hidden rounded-lg border-[1.5px] border-dashed border-on-shade/75 bg-shade/20 px-1.5 py-1 text-[15px] leading-snug font-medium text-on-shade outline-none placeholder:text-on-shade/65"
								placeholder="Describe this {ATTACHMENT_NOUNS[photo.kind ?? 'photo']}"
								aria-label="Description"
								value={mine.words}
								onfocus={() => (isTyping = false)}
								oninput={(event) => {
									// The first letter typed since the box took focus is one step for undo.
									if (!isTyping) remember();
									isTyping = true;
									mine.words = event.currentTarget.value;
									fit(event.currentTarget);
								}}
								onkeydown={(event) => {
									if (event.key === 'Enter' && !event.shiftKey) {
										event.preventDefault();
										save();
									}
								}}
								{@attach focusWords}></textarea>
						</div>
					</Picture>
				{/if}
			</div>
			{#if isDetailsOpen && photo}
				<!-- #592: the Details in the picture's place, the map or every field. -->
				{#if detailsView === 'preview'}
					<PhotoMap
						place={here}
						src={pictureOf(photo, pageAt + 1, 400)}
						edit={editIn(photo, pageAt + 1)}
						kind={photo.kind ?? 'photo'}
						type={details ? toTypeLabel(details.original.type) : ''}
						date={details ? toPhotoMapDate(details.taken.at) : ''}
						link={here ? toMapLink({ from: '', ...here }) : ''}
						isReading={isReadingDetails}
						{others}
						{home}
						{isPlacing}
						onpick={pickPinned}
						bind:this={mapView}
					/>
				{:else}
					<PhotoFields
						rows={fieldRows}
						note={isReadingDetails
							? 'Reading the details'
							: details?.hasFieldList && fields === undefined
								? 'Reading the fields'
								: !details
									? 'No details were kept for this file.'
									: ''}
						isReading={isReadingDetails || Boolean(details?.hasFieldList && fields === undefined)}
					/>
				{/if}
			{/if}
		</div>

		<!-- #585: right under the picture, All Pages for a PDF of more than one page and Popout (Justin, 2026-12-01:
		     "right below the PDF pages and right above the page numbers"). The row keeps its height for every
		     attachment, so nothing moves going from a photo to a PDF. -->
		{#if !isPictureOnly}
			<div
				class="flex h-11 shrink-0 items-center justify-center gap-6"
				data-editor-switches
			>
				{#if isDetailsOpen}
					<!-- #592 (Justin, 2026-12-02: the switches "don't belong on that screen"): the row stays, empty, but for
					     #593's Place under the map of one whose file says no place, and Cancel and Set Place while it is placed. -->
					{#if detailsView === 'preview' && isPlacing}
						<Button
							sm
							ghost
							invert
							class="rounded-full ring-1 ring-on-shade/20"
							label="Cancel"
							onclick={stopPlacing}
						/>
						<Button
							sm
							class="rounded-full bg-primary text-on-shade"
							icon="icon-[mdi--map-marker-check-outline]"
							label={ticked.length ? `Set Place · ${ticked.length + 1}` : 'Set Place'}
							aria-label={ticked.length ? `Set Place for ${ticked.length + 1}` : 'Set Place'}
							onclick={setPlace}
						/>
					{:else if detailsView === 'preview' && canPlace}
						<span class="flex items-center gap-1.5">
							<Button
								sm
								ghost={isSet}
								invert={isSet}
								class="rounded-full {isSet
									? 'ring-1 ring-on-shade/20'
									: 'bg-primary text-on-shade'}"
								icon={isSet ? 'icon-[mdi--cursor-move]' : 'icon-[mdi--map-marker-plus-outline]'}
								label={isSet ? 'Move' : 'Place'}
								onclick={startPlacing}
							/>{#if rows.helpOf('photo.place')}<Help
									label="Place"
									text={rows.helpOf('photo.place')}
									class="text-neutral-500 hover:text-on-shade [&>.help-icon]:icon-[mdi--help-circle-outline] hover:[&>.help-icon]:icon-[mdi--help-circle]"
								/>{/if}
						</span>
					{/if}
				{:else}
					{#if isPdf && pageCount > 1}
						{@render editorSwitch(
							'All Pages',
							'allPages',
							isAllPages,
							isAllPages ? 'A change goes to every page' : 'A change goes to the page on screen',
							() => (isAllPages = !isAllPages)
						)}
					{/if}
					{#if mine}
						{@render editorSwitch(
							'Popout',
							'popOut',
							Boolean(mine.ownLayout),
							mine.ownLayout
								? `On pages after the ${word}’s`
								: `On the ${word}’s pages with the others`,
							togglePopOut
						)}
					{/if}
				{/if}
			</div>
		{/if}

		<!-- Right under the picture, where it is among the stage's attachments ("2 of 6"), always in the same spot however
		     big the picture (Justin, 2026-11-28), back and next on each side of it, each dimmed where there is none
		     (Justin, 2026-11-28: "1 of 9" with its arrows). The words keep one width, so the arrows never move. -->
		<div
			class="flex h-9 shrink-0 items-center justify-center gap-1 {shownAt ? '' : 'invisible'}"
			data-stepper
		>
			<Button
				ghost
				invert
				sm
				class="disabled:opacity-35"
				icon="icon-[mdi--chevron-left]"
				aria-label="Previous"
				title="Previous"
				disabled={!back}
				onclick={() => back && goTo(back.at, back.page, true)}
			/>
			<p
				class="w-28 text-center text-[13px] font-medium text-neutral-500 tabular-nums"
				data-shown-at
			>
				{shownAt}
			</p>
			<Button
				ghost
				invert
				sm
				class="disabled:opacity-35"
				icon="icon-[mdi--chevron-right]"
				aria-label="Next"
				title="Next"
				disabled={!on}
				onclick={() => on && goTo(on.at, on.page, true)}
			/>
		</div>

		<!-- #593: while placing, each with no place shows whether it gets the spot too; one with a place cannot. -->
		{#snippet tickMark(each: PhotoType)}
			{#if isPlacing && each.id !== openId && !placeOf(each)}
				{@const isTicked = ticked.includes(each.id)}
				<span
					class="pointer-events-none absolute top-0.5 right-0.5 grid size-4 place-items-center rounded-full {isTicked
						? 'bg-primary text-on-shade'
						: 'bg-shade/60 ring-1 ring-on-shade/80'}"
					data-ticked={isTicked}
					>{#if isTicked}<span class="icon-[mdi--check-bold] size-3"></span>{/if}</span
				>
			{/if}
		{/snippet}

		{#snippet pageThumb(each: PhotoType, page: number)}
			{#if pictureOf(each, page + 1, 200)}
				<Picture
					src={pictureOf(each, page + 1, 200)}
					edit={editIn(each, page + 1)}
					aspect={pictureAspectOf(each, page + 1)}
					fit="fit"
					class="pointer-events-none size-full"
				/>
			{:else}
				<span class="grid size-full place-items-center text-[8px] font-semibold text-base-400"
					>{page + 1}</span
				>
			{/if}
		{/snippet}

		<!-- Under the picture: the stage's attachments in a row, in the middle on a phone too, a PDF in line with them
		     (Justin, 2026-11-27): with All pages on, the page on screen alone with how many there are, as its pages stack
		     in the picture; with it off, its pages side by side in one box, to pick the one to change (2026-11-28: "if I
		     have the all pages turned off, then I want to show the second thumbnail view"). -->
		{#if items.length > 1 || pageCount > 1}
			<div
				class="mt-1 mb-2 flex h-[66px] shrink-0 [scrollbar-width:none] items-center overflow-x-auto px-3"
				data-strip
				{@attach keepInView}
			>
				<!-- Its own margins keep the row in the middle while it fits, and let it scroll from its start once it does not. -->
				<div class="mx-auto flex shrink-0 items-center gap-1.5">
					{#each items as each, at (each.id)}
						{@const isOpen = at === index}
						{#if each.kind === 'pdf'}
							{@const count = Math.max(1, each.pageCount ?? 1)}
							{@const top = isOpen ? pageAt : 0}
							{#if !isAllPages && count > 1}
								<!-- All pages off: one box round its pages, in white while it is open, the page on screen in blue; a
							     swipe goes through them one by one too. -->
								<div
									class="relative flex h-12 shrink-0 items-center gap-1 rounded-lg bg-on-shade/[0.07] px-1 transition {isOpen
										? 'ring-2 ring-surface ring-offset-2 ring-offset-[#05070b]'
										: 'opacity-55 ring-1 ring-on-shade/15 hover:opacity-90'}"
									role="group"
									aria-label="PDF, {count} pages"
									data-strip-pdf={at}
								>
									{#each Array.from({ length: count }, (_, page) => page) as page (page)}
										{@const isHere = isOpen && page === pageAt}
										<button
											type="button"
											class="relative h-10 w-[29px] shrink-0 overflow-hidden rounded-[3px] bg-surface transition {isHere
												? 'ring-2 ring-label-sky-400'
												: ''}"
											aria-label="PDF page {page + 1}"
											aria-current={isHere}
											data-current={isHere || undefined}
											data-strip-page={page + 1}
											onclick={() => pickAt(at, page)}>{@render pageThumb(each, page)}</button
										>
									{/each}
									{@render tickMark(each)}
								</div>
							{:else}
								<!-- All pages on (or a page alone): the page on screen, with how many there are. -->
								<button
									type="button"
									class="relative h-12 w-[34px] shrink-0 overflow-hidden rounded-[4px] bg-surface transition {isOpen
										? 'ring-2 ring-surface ring-offset-2 ring-offset-[#05070b]'
										: 'opacity-55 hover:opacity-90'}"
									aria-label="PDF page {top + 1} of {count}"
									aria-current={isOpen}
									data-current={isOpen || undefined}
									data-strip-pdf={at}
									data-strip-page={top + 1}
									onclick={() => pickAt(at, top)}
									>{@render pageThumb(each, top)}{#if count > 1}<span
											class="absolute right-0.5 bottom-0.5 rounded-[3px] bg-shade/70 px-0.5 text-[8px] leading-tight font-semibold text-on-shade tabular-nums"
											>{top + 1}/{count}</span
										>{/if}{@render tickMark(each)}</button
								>
							{/if}
						{:else}
							<button
								type="button"
								class="relative size-12 shrink-0 overflow-hidden rounded-lg bg-base-600 transition {isOpen
									? 'ring-2 ring-surface ring-offset-2 ring-offset-[#05070b]'
									: 'opacity-55 hover:opacity-90'}"
								aria-label="{ATTACHMENT_NOUNS[each.kind ?? 'photo']} {at + 1}"
								aria-current={isOpen}
								data-current={isOpen || undefined}
								data-go={at}
								onclick={() => pickAt(at)}
							>
								{#if each.src}
									<Picture
										src={each.src}
										edit={editIn(each)}
										class="pointer-events-none size-full"
									/>
								{/if}
								{#if each.kind === 'video'}
									<span
										class="absolute top-1/2 left-1/2 grid size-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-on-shade/90 text-secondary"
										><span class="icon-[mdi--play] size-3.5"></span></span
									>
								{/if}
								{@render tickMark(each)}
							</button>
						{/if}
					{/each}
				</div>
			</div>
		{/if}

		{#if isDetailsOpen && photo && isPlacing}
			<!-- #593: while it is placed, how, in the facts' room, so nothing above moves. -->
			<div
				class="mb-2 flex h-[114px] shrink-0 flex-col items-center justify-center gap-2 px-5 text-center text-[13px] leading-5 text-base-400"
				data-placing-hint
			>
				<p class="flex items-center gap-2">
					<span class="icon-[mdi--gesture-swipe] size-[18px] shrink-0"></span>Move the map until the
					photo’s tail is on the spot.
				</p>
				{#if canTick}
					<p class="flex items-center gap-2">
						<span class="icon-[mdi--checkbox-marked-circle-outline] size-[18px] shrink-0"
						></span>Tick others in the strip to give them the same spot.
					</p>
				{/if}
			</div>
		{:else if isDetailsOpen && photo}
			<!-- #592: what the Details say, in the room the shapes and the dial take while editing. -->
			<PhotoFacts
				view={detailsView}
				{photo}
				words={mine?.words ?? photo.description}
				address={detailsAddress}
				{details}
				{fields}
				groups={fieldGroups}
				rows={fieldRows}
				placed={isSet ? mine?.place : undefined}
				oncopy={copyFields}
				isCopied={Boolean(copiedAt)}
				class="mb-2 h-[114px]"
			/>
		{:else if tool === 'layout'}
			<!-- #594: the stage's layout, on the black, each pick saved at once. -->
			<div
				class="mb-1 flex shrink-0 flex-col gap-2 px-3 md:mx-auto md:w-[560px]"
				data-layout-controls
			>
				<PanelLayout
					{group}
					{onsave}
					invert
				/>
			</div>
		{:else if tool === 'crop' && mine}
			<!-- The frame's shapes, all in one row: the stage's first when it sets one, where the frame starts, then every
			     other, any of them picked for this attachment alone. -->
			<div
				class="mb-2 flex h-[58px] shrink-0 items-stretch gap-0.5 px-2 md:justify-center md:gap-1.5"
				data-options
			>
				{#if stageAspect}
					{@const glyph = glyphOf('', stageAspect)}
					{@const isOn = !current.ratio}
					<button
						type="button"
						class="{optionClass} {isOn ? 'text-on-shade' : 'text-neutral-500 hover:text-on-shade'}"
						aria-pressed={isOn}
						title={stageShapeLabel}
						data-crop-ratio="stage"
						onclick={() => pickRatio(undefined)}
						><span class="grid h-5 place-items-center {isOn ? PICKED : ''}"
							><span
								class="block rounded-[2px] border-[1.5px] border-current"
								style="width: {glyph.width * 0.9}px; height: {glyph.height * 0.9}px"
							></span></span
						>{stageShapeName}</button
					>
				{/if}
				{#each PHOTO_CROP_RATIOS as ratio (ratio.id)}
					{@const glyph = glyphOf(ratio.id)}
					{@const isOn = stageAspect
						? current.ratio === ratio.id
						: (current.ratio ?? 'free') === ratio.id}
					<button
						type="button"
						class="{optionClass} {isOn ? 'text-on-shade' : 'text-neutral-500 hover:text-on-shade'}"
						aria-pressed={isOn}
						data-crop-ratio={ratio.id}
						onclick={() => pickRatio(ratio.id)}
						><span class="grid h-5 place-items-center {isOn ? PICKED : ''}"
							><span
								class="block rounded-[2px] border-[1.5px] border-current {ratio.id === 'free'
									? 'border-dashed'
									: ''}"
								style="width: {glyph.width * 0.9}px; height: {glyph.height * 0.9}px"
							></span></span
						>{ratio.label}</button
					>
				{/each}
			</div>
		{/if}

		<!-- At the bottom: undo, the straighten dial, redo. Undo and redo show once there is something to step to. -->
		<div
			class="flex h-14 shrink-0 items-center gap-2 px-3 md:mx-auto md:w-[560px]"
			hidden={isDetailsOpen}
		>
			<span class={history.length ? '' : 'invisible'}>
				<Button
					ghost
					invert
					md
					icon="icon-[mdi--undo]"
					aria-label="Undo"
					title="Undo"
					data-edit="undo"
					onclick={undo}
				/>
			</span>
			{#if tool === 'crop'}
				{@const tilt = current.tilt ?? 0}
				<div
					class="relative h-12 min-w-0 flex-1 cursor-ew-resize touch-none select-none"
					role="slider"
					tabindex="0"
					aria-label="Straighten"
					aria-valuemin={-45}
					aria-valuemax={45}
					aria-valuenow={Math.round(tilt)}
					aria-valuetext="{Math.round(tilt)} degrees"
					data-dial
					onpointerdown={ondialdown}
					onpointermove={ondialmove}
					onpointerup={ondialup}
					onpointercancel={ondialup}
					onkeydown={ondialkey}
				>
					<span
						class="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 text-[11px] font-semibold tabular-nums {tilt
							? 'text-on-shade'
							: 'text-base-400'}">{Math.round(tilt)}°</span
					>
					<div
						class="pointer-events-none absolute inset-x-0 bottom-1 h-6 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_22%,black_78%,transparent)]"
					>
						<div
							class="absolute top-0 left-1/2 h-full"
							style="transform: translateX({-tilt * DEG - 45 * DEG}px)"
						>
							{#each Array.from({ length: 91 }, (_, at) => at - 45) as at (at)}
								<span
									class="absolute bottom-0 w-px {at % 15 === 0
										? 'h-5 bg-surface'
										: at % 5 === 0
											? 'h-3.5 bg-on-shade/70'
											: 'h-2 bg-on-shade/40'}"
									style="left: {(at + 45) * DEG}px"
								></span>
							{/each}
						</div>
						<span
							class="absolute bottom-0 left-1/2 h-6 w-0.5 -translate-x-1/2 rounded-full bg-label-sky-400"
						></span>
					</div>
				</div>
			{:else if tool === 'layout'}
				<p class="min-w-0 flex-1 text-center text-xs text-base-400">
					Changes the whole {word}, saved at once.
				</p>
			{:else}
				<p class="min-w-0 flex-1 text-center text-xs text-base-400">
					Type the description over the {isPdf ? 'PDF' : 'picture'}.
				</p>
			{/if}
			<span class={future.length ? '' : 'invisible'}>
				<Button
					ghost
					invert
					md
					icon="icon-[mdi--redo]"
					aria-label="Redo"
					title="Redo"
					data-edit="redo"
					onclick={redo}
				/>
			</span>
		</div>

		<!-- The tools, Crop, Layout, Text and Reset, in the middle and always there, so nothing jumps (Justin, 2026-11-28:
		     "keep that reset there at all times and just center it"; 2026-12-02, Layout after Crop); Reset is dimmed while
		     there is nothing to undo. Open and Play are in the ⋮. -->
		<div
			class="flex shrink-0 justify-center gap-2 px-2.5 pt-1 pb-[max(14px,env(safe-area-inset-bottom))] md:px-5 md:pb-5"
			data-tools
		>
			<button
				type="button"
				class="{toolClass} {tool === 'crop' && !isDetailsOpen ? 'text-on-shade' : ''}"
				aria-pressed={tool === 'crop' && !isDetailsOpen}
				data-tool="crop"
				onclick={() => pickTool('crop')}
				><span
					class="icon-[mdi--crop] size-6 md:size-5 {tool === 'crop' && !isDetailsOpen
						? PICKED
						: ''}"
				></span><span>Crop</span></button
			>
			{#if !isPictureOnly}
				<button
					type="button"
					class="{toolClass} {tool === 'layout' && !isDetailsOpen ? 'text-on-shade' : ''}"
					aria-pressed={tool === 'layout' && !isDetailsOpen}
					data-tool="layout"
					onclick={() => pickTool('layout')}
					><span
						class="icon-[mdi--view-dashboard-outline] size-6 md:size-5 {tool === 'layout' &&
						!isDetailsOpen
							? PICKED
							: ''}"
					></span><span>Layout</span></button
				>
				<button
					type="button"
					class="{toolClass} {tool === 'text' && !isDetailsOpen ? 'text-on-shade' : ''}"
					aria-pressed={tool === 'text' && !isDetailsOpen}
					data-tool="text"
					onclick={() => pickTool('text')}
					><span
						class="icon-[mdi--pencil-outline] size-6 md:size-5 {tool === 'text' && !isDetailsOpen
							? PICKED
							: ''}"
					></span><span>Text</span></button
				>
			{/if}
			<button
				type="button"
				class="{toolClass} disabled:pointer-events-none disabled:opacity-35"
				disabled={!hasEdit(current)}
				data-tool="reset"
				onclick={() => {
					isDetailsOpen = false;
					reset();
				}}><span class="icon-[mdi--restore] size-6 md:size-5"></span><span>Reset</span></button
			>
		</div>
	</div>
</div>
