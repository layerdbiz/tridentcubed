<script lang="ts">
	// PROTOTYPE (#161): the one ⋮ menu, the same on every page and wherever a thing shows (Justin's run 9 note 11,
	// 2026-10-26 16:34, and run 12 note 19: every page's rows, not only Projects). A project offers Send, Mark sent (or
	// Unsend, back to its state before) and Delete; a customer, team member, transport or facility offers Edit and
	// Delete. Every delete asks first. `isOpenable` adds Open first, for the lists; `tone` 'photo' is white dots in a
	// dark glass circle, readable on any photo; 'bare' just the dots, in the colour around them (a Page's top bar).
	// Run 18: a project also offers Mark Complete and Change Status, which opens every status (status-sheet.svelte).
	// #346: anything saved offers Pin, which puts it in the menu's Pinned list (pins.ts), and Unpin once it is there.
	// #360: a project still being worked on offers Translate to English (translate-sheet.svelte).
	// #403 (Justin, 2026-11-28): anything saved offers View Activity, its own Activity Log in a window
	// (activity-sheet.svelte).
	import { DATASETS, type DatasetType } from './look.data';
	import { FROZEN, type LookState } from './look.state.svelte';
	import type { ActivityTableType } from '#lib/activity/activity.types.js';
	import { isPinnable, isPinned, recordIdOf, togglePin } from './pins';
	import { IS_TRANSLATING } from './translation';
	import { Menu, type MenuOptionType } from '@layerd/ui';

	let {
		look,
		page,
		id,
		isOpenable = false,
		tone = 'plain',
		onact
	}: {
		look: LookState;
		page: DatasetType;
		// A project's id, or a record's name.
		id: string;
		isOpenable?: boolean;
		tone?: 'plain' | 'photo' | 'bare' | 'light';
		// Runs after any pick, so a drawer the menu sits in can close (the menu's Recent, run 14).
		onact?: () => void;
	} = $props();

	// The table each page's things are kept in.
	const TABLE_OF_PAGE: Record<DatasetType, ActivityTableType> = {
		projects: 'project',
		customers: 'customer',
		team: 'team',
		transport: 'transport',
		facilities: 'facility'
	};

	const project = $derived(
		page === 'projects' ? look.projects.find((item) => item.id === id) : undefined
	);
	const name = $derived(project?.title ?? id);
	// Its page's own word, both words capitalised: "Edit Transport Mode" (run 16).
	const one = $derived(DATASETS[page].one);
	const isPinnedNow = $derived(isPinned(look, page, id));
	const recordId = $derived(recordIdOf(look, page, id));

	const options = $derived<MenuOptionType[]>([
		...(isOpenable
			? [{ id: 'open', label: `Open ${one}`, icon: 'icon-[mdi--arrow-top-right]' }]
			: []),
		...(isPinnable(look, page, id)
			? [
					isPinnedNow
						? { id: 'pin', label: 'Unpin', icon: 'icon-[mdi--pin-off-outline]' }
						: { id: 'pin', label: 'Pin', icon: 'icon-[mdi--pin-outline]' }
				]
			: []),
		...(project
			? [
					{ id: 'send', label: 'Send Project', icon: 'icon-[mdi--send-outline]' },
					project.status === 'Sent'
						? { id: 'unsend', label: 'Unsend', icon: 'icon-[mdi--undo-variant]' }
						: { id: 'sent', label: 'Mark Sent', icon: 'icon-[mdi--send-check-outline]' },
					...(project.status === 'Complete'
						? []
						: [
								{
									id: 'complete',
									label: 'Mark Complete',
									icon: 'icon-[mdi--check-decagram-outline]'
								}
							]),
					{ id: 'status', label: 'Change Status', icon: 'icon-[mdi--swap-horizontal]' },
					// #360: a Sent, Complete or Archived project takes no change, so it offers none; nor does a build
					// that does not translate yet (translation.ts).
					...(!IS_TRANSLATING || FROZEN.includes(project.status)
						? []
						: [{ id: 'translate', label: 'Translate to English', icon: 'icon-[mdi--translate]' }])
				]
			: [{ id: 'edit', label: `Edit ${one}`, icon: 'icon-[mdi--pencil-outline]' }]),
		...(recordId
			? [{ id: 'activity', label: 'View Activity', icon: 'icon-[mdi--timeline-clock-outline]' }]
			: []),
		{ id: 'delete', label: 'Delete', icon: 'icon-[mdi--trash-can-outline]', isDanger: true }
	]);

	function act(choice: string) {
		// Pin keeps a drawer open, so the pin can be seen arriving in the Pinned list.
		if (choice === 'pin') {
			look.say(isPinnedNow ? `Unpinned ${name}` : `Pinned ${name} to the menu`);
			return togglePin(look, page, id);
		}
		if (choice !== 'delete') onact?.();
		if (choice === 'activity' && recordId) {
			look.activityOf = { about: { table: TABLE_OF_PAGE[page], rowId: recordId }, name };
			return;
		}
		if (page !== 'projects') {
			if (choice === 'open') look.openRecord(page, id, 'page');
			if (choice === 'edit') look.openRecord(page, id, 'edit');
			if (choice === 'delete')
				look.confirm({
					title: `Delete ${one}?`,
					note: 'It moves to Trash, where an admin can restore it. Projects that use it keep its name.',
					onyes: () => look.removeRecord(page, id)
				});
			return;
		}
		if (!project) return;
		if (choice === 'open') look.open(project.id);
		if (choice === 'send')
			look.say('Send opens the send flow in V1. Not wired up in this prototype.');
		if (choice === 'sent') look.markSent(project);
		if (choice === 'unsend') look.unsend(project);
		if (choice === 'complete') look.setStatus(project, 'Complete');
		if (choice === 'status') look.statusFor = project.id;
		if (choice === 'translate') look.translate(project.id);
		if (choice === 'delete')
			look.confirm({
				title: 'Delete Project?',
				note: 'It moves to Trash, where an admin can restore it.',
				onyes: () => {
					if (look.screen === 'workspace') look.home();
					look.remove(project.id);
				}
			});
	}
</script>

<Menu
	label="More for {name}"
	value=""
	{options}
	onpick={act}
>
	{#snippet trigger(_, isOpen)}
		{#if tone === 'light'}
			<!-- Over a photo with no circle behind (run 18): white dots with a soft shadow so they read on any picture. -->
			<span
				class="flex size-9 items-center justify-center text-on-shade drop-shadow-[0_1px_2px_rgb(0_0_0/0.7)]"
				><span class="icon-[mdi--dots-vertical] size-6"></span></span
			>
		{:else if tone === 'bare'}
			<span class="flex size-9 items-center justify-center"
				><span class="icon-[mdi--dots-vertical] size-[22px]"></span></span
			>
		{:else if tone === 'photo'}
			<span
				class="flex size-9 items-center justify-center rounded-full bg-secondary-600/25 text-on-shade backdrop-blur-sm"
				><span class="icon-[mdi--dots-vertical] size-[22px]"></span></span
			>
		{:else}
			<span
				class="flex size-9 items-center justify-center rounded-full text-base-500 transition {isOpen
					? 'bg-secondary/[0.06] text-secondary'
					: 'hover:bg-secondary/5 hover:text-secondary'}"
				><span class="icon-[mdi--dots-vertical] size-[22px]"></span></span
			>
		{/if}
	{/snippet}
</Menu>
