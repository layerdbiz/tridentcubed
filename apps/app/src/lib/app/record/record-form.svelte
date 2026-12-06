<script lang="ts">
	// PROTOTYPE (#161) run 12: a record's Edit tab, the same form for a customer, a team, a transport mode and a
	// facility (Justin's run 12 note 18). Every change is kept as it is typed, like a project's panels; a new name is
	// kept when the field is left, and follows the record into every project that uses it. Delete is at the bottom and
	// asks first. Run 15 added everything a report prints about the record. Run 16: the fields themselves are
	// record-fields.svelte, shared with the + sheet, so this is only where their changes go (`rows.patch`) and Delete.
	import type { Snippet } from 'svelte';
	import { Button } from '@layerd/ui';
	import { DATASETS, getLook, getRows, customerOf, type RecordType } from '#lib/app';
	import RecordFields from './record-fields.svelte';

	let {
		record,
		children = undefined
	}: {
		record: RecordType;
		/** What stands in place of the fields, before Delete: a Team member's panels (record-team-edit.svelte, 2026-11-28). */
		children?: Snippet;
	} = $props();

	const look = getLook();
	const rows = getRows();

	const value = $derived(
		record.page === 'customers'
			? customerOf(rows, record.key)
			: record.page === 'team'
				? record.member
				: record.page === 'transport'
					? rows.transports.find((item) => item.name === record.key)
					: rows.facilities.find((item) => item.name === record.key)
	);

	function remove() {
		look.confirm({
			title: `Delete ${DATASETS[record.page].one}?`,
			note: 'It moves to Trash, where an admin can restore it. Projects that use it keep its name.',
			onyes: () => look.removeRecord(record.page, record.key)
		});
	}
</script>

<div class="space-y-4">
	{#if children}
		{@render children()}
	{:else if value}
		<RecordFields
			page={record.page}
			{value}
			set={(change) => rows.patch(record.page, record.key, change)}
			onname={(name) => look.rename(record.page, record.key, name)}
		/>
	{/if}

	<Button
		danger
		lite
		sm
		width="full"
		align="center"
		icon="icon-[mdi--trash-can-outline]"
		label="Delete"
		onclick={remove}
	/>
</div>
