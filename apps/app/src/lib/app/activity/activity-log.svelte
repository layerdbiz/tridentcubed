<script lang="ts">
	// The Activity Log's list and how it loads (#306; #403, Justin, 2026-11-27): worn by the Activity Log's own page
	// and by Settings. Its newest entries are read each time it opens (`fetchActivity`), and Show Older reads the next
	// ones before the oldest shown through the same query; how it stays up to date while open is the live updates
	// research's to decide (#282). It opens on All, grouped (#306: grouped first). What others did since the person
	// last opened it is light blue for this visit; on the first visit, nothing is. The lines they tapped in the bell
	// are seen already. With `about` it is one project's or record's own, from its ⋮ menu's View Activity (Justin,
	// 2026-11-28): sorted All or by Users, and it leaves what is light blue in the whole Log as it was. Each load reads
	// on, a page at a time, until the entries make ACTIVITY_GROUPS_EACH_LOAD more groups, the first and every Show Older
	// (#551, Justin 2026-11-30: "You're expecting to see a page filled up of groups").
	import { Button } from '@layerd/ui';
	import { untrack } from 'svelte';
	import {
		ACTIVITY_GROUPS_EACH_LOAD,
		fetchActivity,
		type ActivityAboutType,
		type ActivityEventType,
		getRows,
		logSeenAt,
		markLogSeen,
		toActivityGroups
	} from '#lib/app';
	import ActivityList, { type ActivityTabType } from './activity-list.svelte';

	let {
		about,
		top = $bindable(0),
		ontap
	}: {
		about?: ActivityAboutType;
		// How tall the sorts, Group and filters are, stuck to the top of what scrolls the Log (activity-list.svelte).
		top?: number;
		// Told of a tap on a row, before it opens what the row is about: View Activity's window closes.
		ontap?: () => void;
	} = $props();

	const rows = getRows();

	const since = untrack(() => (about ? '' : logSeenAt(rows)));
	const tapped = untrack(() => new Set(rows.seen.map((each) => each.line)));
	untrack(() => !about && markLogSeen(rows));
	function unreadOf(events: ActivityEventType[]) {
		if (!since) return new Set<string>();
		return new Set(
			events
				.filter(
					(event) => event.at > since && event.userId !== rows.userId && !tapped.has(event.id)
				)
				.map((event) => event.id)
		);
	}

	let tab = $state<ActivityTabType>('all');
	let isGrouped = $state(true);

	// The newest entries, read as it opens; those read after them, oldest last; and the time the next ones are read
	// before (none when nothing older is left).
	let newest: ActivityEventType[] = [];
	let older = $state<ActivityEventType[]>([]);
	let olderBefore = $state<string>();
	let isLoadingOlder = $state(false);
	let hasOlderFailed = $state(false);

	// How many groups the entries read so far make, as the Group view shows them: the oldest waits while older ones
	// are left, since they may join it.
	function countGroups() {
		return toActivityGroups([...newest, ...older], (event) => event, {
			hasOlder: Boolean(olderBefore)
		}).length;
	}

	// Reads the next pages, at least one, until the entries make `groups` groups or nothing older is left.
	async function readOn(groups: number) {
		if (!olderBefore || isLoadingOlder) return;
		isLoadingOlder = true;
		hasOlderFailed = false;
		try {
			while (olderBefore) {
				const page = await fetchActivity({ before: olderBefore, ...(about ? { about } : {}) });
				if (!page.isAllowed || page.events.length === 0) {
					olderBefore = undefined;
					break;
				}
				older.push(...page.events);
				olderBefore = page.olderBefore;
				if (countGroups() >= groups) break;
			}
		} catch {
			hasOlderFailed = true;
		} finally {
			isLoadingOlder = false;
		}
	}

	// Read once as it opens, then on until the page is full of groups. A query already asked for on an earlier visit
	// is asked again, so it is never stale.
	async function load() {
		const query = fetchActivity(untrack(() => (about ? { about } : undefined)));
		await query.refresh();
		const found = await query;
		if (found.isAllowed) {
			newest = found.events;
			olderBefore = found.olderBefore;
			if (countGroups() < ACTIVITY_GROUPS_EACH_LOAD) void readOn(ACTIVITY_GROUPS_EACH_LOAD);
		}
		return found;
	}
	const activity = load();

	function showOlder() {
		return readOn(countGroups() + ACTIVITY_GROUPS_EACH_LOAD);
	}
</script>

{#await activity}
	<div
		class="flex justify-center py-16"
		role="status"
	>
		<span class="icon-[svg-spinners--ring-resize] size-8 text-base-400"></span>
		<span class="sr-only">Loading</span>
	</div>
{:then found}
	{#if !found.isAllowed}
		<p class="px-1 py-10 text-center text-sm text-base-500">{found.reason}</p>
	{:else}
		<ActivityList
			events={[...found.events, ...older]}
			unread={unreadOf([...found.events, ...older])}
			isFull
			tabs={about ? ['all', 'users'] : undefined}
			{ontap}
			bind:tab
			bind:isGrouped
			hasOlder={Boolean(olderBefore)}
			bind:top
		/>
		{#if olderBefore}
			<div class="mt-4 flex flex-col items-center gap-2">
				<Button
					neutral
					lite
					sm
					icon={isLoadingOlder ? 'icon-[svg-spinners--ring-resize]' : undefined}
					label="Show Older"
					disabled={isLoadingOlder}
					onclick={showOlder}
				/>
				{#if hasOlderFailed}
					<p class="text-xs text-base-500">
						Older activity could not load. Check the connection and try again.
					</p>
				{/if}
			</div>
		{/if}
	{/if}
{:catch}
	<p class="px-1 py-10 text-center text-sm text-base-500">
		The Activity Log could not load. Check the connection and open it again.
	</p>
{/await}
