<script
	lang="ts"
	module
>
	export type ActivityTabType = 'all' | 'projects' | 'users';

	// The Log's three sorts.
	const TABS: ActivityTabType[] = ['all', 'projects', 'users'];

	/**
	 * How tall a heading (Today, Yesterday...) is, in pixels: it sticks to the top of the box that scrolls the list, so
	 * that box's top fade (the library Scroller's `inset`) starts under it and the heading shows whole.
	 */
	export const HEADING_HEIGHT = 32;

	/**
	 * What the fade of the box that scrolls the list never touches, for the library Scroller's `keep` (Justin,
	 * 2026-11-27): what sticks to its top, the day headings and the Log's sorts, Group and filters (2026-11-28:
	 * "whenever there's controls on a page, you always want to show them"), and the open panel's header, which glides
	 * up to just under them, where the fade would otherwise grey it out.
	 */
	export const KEEP = '[data-sticky], [data-activity] .accordion-head[aria-expanded="true"]';

	/** A new version's line in the bell: What's New's day, its first things in words, and whether it is unseen. */
	export type ReleaseLineType = {
		id: string;
		at: string;
		/** "v1.2.0", or the day ("2026-11-27") while no release has ended it. */
		title: string;
		/** Its section in What's New, by when its first change landed: a tap opens What's New there. */
		from: string;
		/** The day's things: "Pin anything to your menu · Search from the menu". */
		words: string;
		isNew: boolean;
	};
</script>

<script lang="ts">
	// The Activity Log's list (#403, Justin, 2026-11-27, picked on the prototype): one list, worn by the Activity Log
	// and by the bell. Every row is the face of who did it with the action as a badge on it (added, changed, deleted,
	// opened...), then two lines: who did what, and how long ago in the Online list's colours with where it happened,
	// under the headings Today, Yesterday, Last 7 days and Earlier. A tap on a row opens what it is about: the project,
	// at its panel when it is one, the record, or the person's Team page.
	//
	// The Log (`isFull`) sorts the rows three ways, All, Projects and Users, each grouped or not (Group), with filters
	// for the person, the project and the time. A group keeps its big picture (a face, a project); its lines hang under
	// it on a grey line, each one's small icon on the line, the action's icon on a light circle of its own colour, or
	// the face of who did it with the action as its badge. A group shows how many of each action it holds, like the
	// file counts (#350): on the right where the list is wide, after the time on a phone. Not grouped, Projects and
	// Users are rows like any other, with no arrow: one per project, with its newest action, and one per person, with
	// their online dot and how long they have been online or away, coloured like the Online list.
	//
	// Justin, 2026-11-28, for every Activity Log: with Group on, everything is in a group, even one line, and every
	// group is the library Accordion, one open at a time, gliding to the top as it opens; a run lasts until someone
	// else's line comes in between, across days too. The Log's sorts, Group and filters stick to the top of what
	// scrolls the list, and the day headings stick under them (`top`).
	//
	// Only the rows on screen and one screen more each way are built (#485), through the app's List, as every
	// dashboard list does: a day's heading, a line, a group are each one row of it. The group open in the list is kept
	// here (`openId`), so it is still open when it comes back on screen after scrolling far enough away to be let go.
	import {
		Accordion,
		Avatar,
		Badge,
		Button,
		ListRow,
		Menu,
		Tabs,
		type MenuOptionType
	} from '@layerd/ui';
	import {
		type ActivityEventType,
		type ChangeEventType,
		ACTIVITY_TIMES,
		byBucket,
		isInTime,
		projectOfEvent,
		toAgo,
		toPeopleGroups,
		toProjectGroups,
		toActivityGroups,
		toRun,
		toRunSummary,
		toActivityTally,
		type ActivityPersonGroupType,
		type ActivityProjectGroupType,
		type ActivityRunType,
		type ActivityTimeType,
		type AgoToneType,
		ICON_192,
		toDeviceIcons,
		PAGE_ICONS,
		STATUS,
		presenceOf,
		toPresenceText,
		getLook,
		getRows,
		faceOf,
		type PageType
	} from '#lib/app';
	import { List } from '#lib/components';

	let {
		events,
		isFull = false,
		tabs = TABS,
		tab = $bindable('all'),
		isGrouped = $bindable(true),
		hasOlder = false,
		top = $bindable(0),
		unread = undefined,
		releases = [],
		ontap = undefined,
		onrelease = undefined
	}: {
		events: ActivityEventType[];
		// The Log's: the three sorts, Group and the filters. The bell has none.
		isFull?: boolean;
		// The sorts it offers: all three, or, for one project's or record's own Log, All and Users, with no project filter.
		tabs?: ActivityTabType[];
		tab?: ActivityTabType;
		isGrouped?: boolean;
		// True while older entries are still to load (Show Older): the oldest group waits, since they may join it.
		hasOlder?: boolean;
		// How tall the Log's sorts, Group and filters are, stuck to the top of what scrolls the list, in pixels: the
		// day headings stick under them, and its owner starts the Scroller's top fade under both.
		top?: number;
		// The ids of the rows not seen yet: light blue, with a dot.
		unread?: ReadonlySet<string>;
		// Told of every tap on a row, before it opens what the row is about.
		ontap?: (event: ActivityEventType) => void;
		// The bell's: What's New's days, each a line among the rest, which a tap opens.
		releases?: ReleaseLineType[];
		onrelease?: (release: ReleaseLineType) => void;
	} = $props();

	const look = getLook();
	const rows = getRows();

	type KindType = ActivityEventType['kind'];

	// Each action's mark: its icon, the colour of the badge on a face, of the icon on a group's line and of the light
	// circle under it, and what it is read out as.
	const MARKS: Record<
		KindType,
		{ icon: string; badge: string; ink: string; tint: string; label: string }
	> = {
		signIn: {
			icon: 'icon-[mdi--login-variant]',
			badge: 'bg-success text-on-shade',
			ink: 'text-success',
			tint: 'bg-success/15',
			label: 'Signed in'
		},
		signOut: {
			icon: 'icon-[mdi--logout-variant]',
			badge: 'bg-base-400 text-on-shade',
			ink: 'text-base-400',
			tint: 'bg-base-400/15',
			label: 'Signed out'
		},
		code: {
			icon: 'icon-[mdi--email-alert-outline]',
			badge: 'bg-danger text-on-shade',
			ink: 'text-danger',
			tint: 'bg-danger/15',
			label: 'Sign-in code never used'
		},
		open: {
			icon: 'icon-[mdi--eye-outline]',
			badge: 'bg-label-sky text-on-shade',
			ink: 'text-label-sky',
			tint: 'bg-label-sky/15',
			label: 'Opened'
		},
		download: {
			icon: 'icon-[mdi--download]',
			badge: 'bg-label-violet text-on-shade',
			ink: 'text-label-violet',
			tint: 'bg-label-violet/15',
			label: 'Downloaded'
		},
		add: {
			icon: 'icon-[mdi--plus]',
			badge: 'bg-success text-on-shade',
			ink: 'text-success',
			tint: 'bg-success/15',
			label: 'Added'
		},
		change: {
			icon: 'icon-[mdi--pencil]',
			badge: 'bg-warning text-on-shade',
			ink: 'text-warning',
			tint: 'bg-warning/15',
			label: 'Changed'
		},
		trash: {
			icon: 'icon-[mdi--trash-can-outline]',
			badge: 'bg-danger text-on-shade',
			ink: 'text-danger',
			tint: 'bg-danger/15',
			label: 'Deleted'
		}
	};

	// A new version's mark, on the app's own picture.
	const RELEASE_MARK = {
		icon: 'icon-[mdi--rocket-launch]',
		badge: 'bg-primary text-on-shade',
		label: 'New version'
	};

	// How long ago, in the Online list's colours: green within 5 minutes, orange within the hour, grey after.
	const AGO_TONES: Record<AgoToneType, string> = {
		fresh: 'text-success-700',
		recent: 'text-warning-700',
		old: 'text-base-500'
	};
	const PRESENCE_TONES = {
		online: 'text-success-700',
		idle: 'text-warning-700',
		offline: 'text-base-500'
	};

	const TAB_LABELS: Record<ActivityTabType, string> = {
		all: 'All',
		projects: 'Projects',
		users: 'Users'
	};

	// The record page a row opens, by the row's table.
	const PAGE_OF_TABLE: Partial<Record<ChangeEventType['table'], PageType>> = {
		customer: 'customers',
		team: 'team',
		transport: 'transport',
		facility: 'facilities'
	};

	// The filters: a person, a project ('' for anyone, any project) and a time.
	let person = $state('');
	let project = $state('');
	let time = $state<ActivityTimeType>('any');
	// The groups open one at a time, as What's New's sections and a project's edit panels do (Justin, 2026-11-28): one
	// name for this list's, so another list on the page keeps its own.
	const uid = $props.id();
	const panels = `activity-${uid}`;

	// The time every "3 hours ago" is read at, kept to the minute while the list is open.
	let now = $state(Date.now());
	$effect(() => {
		const timer = setInterval(() => (now = Date.now()), 60_000);
		return () => clearInterval(timer);
	});

	const me = $derived(rows.me?.name ?? '');
	const shown = $derived(
		events.filter(
			(event) =>
				(!person || event.who === person) &&
				(!project || (projectOfEvent(event)?.id ?? '') === project) &&
				isInTime(event.at, time, now)
		)
	);
	const view = $derived(isFull ? tab : 'all');
	// The bell's new versions, one line for each day's (Justin, 2026-11-28: "those should also be grouped together"):
	// a day with one is its line; a day with more is one line that opens on them all.
	type ReleaseItemType = {
		id: string;
		at: string;
		release?: ReleaseLineType;
		releases?: ReleaseLineType[];
	};
	const releaseItems = $derived<ReleaseItemType[]>(
		byBucket(releases, (release) => release.at, now).map(({ label, items }) =>
			items.length === 1
				? { id: items[0].id, at: items[0].at, release: items[0] }
				: { id: `releases-${label}`, at: items[0].at, releases: items }
		)
	);
	// One by one, with the bell's new versions among the lines, newest first.
	type FlatType = ReleaseItemType & { event?: ActivityEventType };
	const flat = $derived<FlatType[]>(
		[...shown.map((event) => ({ id: event.id, at: event.at, event })), ...releaseItems].toSorted(
			(a, b) => Date.parse(b.at) - Date.parse(a.at)
		)
	);
	// Grouped (Justin, 2026-11-28): everything in a group, each one person's back-to-back work, however long it took
	// and across days, until someone else's comes in between, they move to another project, or it holds 50 (#551);
	// the bell's new versions back to back are a group too.
	type GroupedType = {
		id: string;
		at: string;
		run?: ActivityRunType;
		releases?: ReleaseLineType[];
	};
	const grouped = $derived<GroupedType[]>(
		toActivityGroups(
			[
				...shown.map((event) => ({ at: event.at, event })),
				...releases.map((release) => ({ at: release.at, release }))
			].toSorted((a, b) => Date.parse(b.at) - Date.parse(a.at)),
			(item) => ('event' in item ? item.event : undefined),
			{ hasOlder }
		).map((streak) => {
			const [newest] = streak;
			if ('event' in newest) {
				const run = toRun(streak.flatMap((item) => ('event' in item ? [item.event] : [])));
				return { id: run.id, at: run.to, run };
			}
			const list = streak.flatMap((item) => ('release' in item ? [item.release] : []));
			return { id: `releases-${list[0].id}`, at: list[0].at, releases: list };
		})
	);
	const projects = $derived(toProjectGroups(shown));
	const people = $derived(toPeopleGroups(shown));

	// What the list lists (`listed`), each row named for the sort and the grouping it is drawn in: a day's heading
	// over the lines or groups of that day (All), or one project's or one person's line or group (Projects, Users).
	type ActivityRowType = { id: string } & (
		| { heading: string }
		| { item: FlatType }
		| { group: GroupedType }
		| { project: ActivityProjectGroupType }
		| { person: ActivityPersonGroupType }
	);
	// A row's height, a line's or a shut group's, before it is measured.
	const ROW_HEIGHT = 62;
	// A day's rows under its heading, day by day.
	function toHeadedRows<T extends { id: string; at: string }>(
		list: T[],
		toRow: (item: T) => ActivityRowType
	): ActivityRowType[] {
		return byBucket(list, (item) => item.at, now).flatMap((bucket) => [
			{ id: `heading-${bucket.label}`, heading: bucket.label },
			...bucket.items.map(toRow)
		]);
	}
	const listed = $derived.by<ActivityRowType[]>(() => {
		const prefix = `${view}${isGrouped ? '-grouped' : ''}`;
		if (view === 'all' && !isGrouped)
			return toHeadedRows(flat, (item) => ({ id: `${prefix}-${item.id}`, item }));
		if (view === 'all')
			return toHeadedRows(grouped, (group) => ({ id: `${prefix}-${group.id}`, group }));
		if (view === 'projects')
			return projects.map((project) => ({ id: `${prefix}-${project.id}`, project }));
		return people.map((person) => ({ id: `${prefix}-${person.userId ?? person.who}`, person }));
	});
	// The id of the group open in this list, by its row; one at a time. Another sort, or Group turned off or on, shuts
	// it, as when each drew its own groups anew.
	let openId = $derived.by<string | undefined>(() => {
		void view;
		void isGrouped;
		return undefined;
	});

	// The filters' choices, from every row, not only those shown.
	const personOptions = $derived<MenuOptionType[]>([
		{ id: '', label: 'Anyone' },
		...toPeopleGroups(events).map((group) => ({
			id: group.who,
			label: group.who === me ? `${group.who} (you)` : group.who
		}))
	]);
	const projectOptions = $derived<MenuOptionType[]>([
		{ id: '', label: 'Any project' },
		...toProjectGroups(events)
			.filter((group) => group.id)
			.map((group) => ({ id: group.id, label: group.title || 'A project no longer there' }))
	]);
	const timeOptions = ACTIVITY_TIMES.map((each) => ({ id: each.id, label: each.label }));

	function isUnread(event: ActivityEventType) {
		return Boolean(unread?.has(event.id));
	}

	function unreadIn(list: ActivityEventType[]) {
		return unread ? list.filter(isUnread).length : 0;
	}

	// "a customer", "an attachment".
	function articleOf(thing: string) {
		return /^[aeiou]/i.test(thing) ? 'an' : 'a';
	}

	function whoOf(name: string) {
		return name === me ? 'You' : name;
	}

	function memberOf(name: string) {
		return rows.members.find((member) => member.name === name);
	}

	// How long someone has been online or away, coloured like the Online list.
	function presenceWords(name: string) {
		const member = memberOf(name);
		return member
			? { words: toPresenceText(member, now), tone: PRESENCE_TONES[presenceOf(name, now)] }
			: undefined;
	}

	function agoOf(at: string) {
		const ago = toAgo(at, now);
		return { words: ago.words, tone: AGO_TONES[ago.tone] };
	}

	// A project's picture: its folder in the colours of its state, as the dashboard's lists show it.
	function projectTint(id: string) {
		const status = rows.projects.find((each) => each.id === id)?.status;
		return status && STATUS[status] ? STATUS[status].pill : 'bg-neutral-200 text-base-500';
	}

	// "Marco and Priya", "Leo, Sofia and 1 more".
	function firstNames(names: string[]) {
		const short = names.map((name) => whoOf(name).split(' ')[0]);
		if (short.length > 2) return `${short.slice(0, 2).join(', ')} and ${short.length - 2} more`;
		return short.join(' and ');
	}

	function updates(count: number) {
		return `${count} ${count === 1 ? 'update' : 'updates'}`;
	}

	// "made 3 changes", "signed in and opened a project": a run's heading.
	function runWords(run: ActivityRunType) {
		const summary = toRunSummary(run);
		const changes = summary.added + summary.changed + summary.trashed;
		const said: string[] = [];
		const count = (value: number, word: string, one: string) =>
			value === 1 ? one : `${value} ${word}s`;
		if (summary.codes) said.push('asked for a sign-in code and never used it');
		if (summary.signIns)
			said.push(summary.signIns === 1 ? 'signed in' : `signed in ${summary.signIns} times`);
		if (summary.opened) said.push(`opened ${count(summary.opened, 'project', 'a project')}`);
		if (changes) said.push(`made ${count(changes, 'change', '1 change')}`);
		if (summary.downloads) said.push(`downloaded ${count(summary.downloads, 'PDF', 'a PDF')}`);
		if (summary.signOuts)
			said.push(summary.signOuts === 1 ? 'signed out' : `signed out ${summary.signOuts} times`);
		return said.length < 2 ? said.join('') : `${said.slice(0, -1).join(', ')} and ${said.at(-1)}`;
	}

	// A run's second line: the projects it touched.
	function runWhere(run: ActivityRunType) {
		const titles = toRunSummary(run).projects.map((each) => each.title);
		if (titles.length > 2) return `${titles.slice(0, 2).join(', ')} and ${titles.length - 2} more`;
		return titles.join(' and ');
	}

	// A row's second line after the time: where (the project), then what (the fields changed, what a new project
	// started with, the device, the address a code went to).
	function whereOf(event: ActivityEventType, hasProject = true) {
		const parts: string[] = [];
		const where = projectOfEvent(event);
		// What is about the reader says its project and its columns in its first line.
		if ('isAboutYou' in event && event.isAboutYou) return '';
		if (hasProject && where?.title && !(event.kind === 'open' || event.kind === 'download'))
			parts.push(where.title);
		if (event.kind === 'signIn' || event.kind === 'signOut') {
			if (event.isGuest) parts.push('Waiting for access');
			if (event.device) parts.push(event.device);
		} else if (event.kind === 'code') {
			if (event.email !== event.who) parts.push(`To ${event.email}`);
		} else if (event.kind === 'add' || event.kind === 'change' || event.kind === 'trash') {
			if (event.parts?.length) parts.push(`With ${event.parts.join(', ')}`);
			else if (event.columns.length) parts.push(event.columns.join(', '));
		}
		return parts.join(' · ');
	}

	// What a tap on a row opens: the project (at its panel for a panel), the record, the person's Team page; nothing
	// when it is gone (in the Trash) or has no page of its own.
	function openerOf(event: ActivityEventType) {
		const where = projectOfEvent(event);
		const toProject =
			where && rows.projects.some((each) => each.id === where.id)
				? () => look.open(where.id)
				: undefined;
		if (event.kind === 'signIn' || event.kind === 'signOut' || event.kind === 'code')
			return rows.has('team', event.who) ? () => look.openRecord('team', event.who) : undefined;
		if (event.kind === 'open' || event.kind === 'download') return toProject;
		if (event.table === 'panel' && event.kind !== 'trash' && toProject)
			return () => {
				look.open(where?.id ?? '', 'edit');
				look.panelId = event.rowId;
			};
		const page = PAGE_OF_TABLE[event.table];
		if (page && event.name && rows.has(page, event.name)) {
			const name = event.name;
			return () => look.openRecord(page, name);
		}
		return toProject;
	}

	function tap(event: ActivityEventType) {
		ontap?.(event);
		openerOf(event)?.();
	}
</script>

<!-- ---------- Words ---------- -->

{#snippet bold(text: string)}<b class="font-semibold text-secondary">{text}</b>{/snippet}

<!-- Who did what: "Marco Ellison changed Cargo". Without `hasWho` (the face or a group's heading says who) it starts
     with the doing: "Changed Cargo"; without `hasProject` (a project's group says where) it leaves the project out. -->
{#snippet said(event: ActivityEventType, hasWho = true, hasProject = true)}
	{@const where = projectOfEvent(event)}
	<span class={hasWho ? '' : 'inline-block first-letter:uppercase'}
		>{#if hasWho}{@render bold(
				whoOf(event.who)
			)}{' '}{/if}{#if 'isAboutYou' in event && event.isAboutYou}{@render aboutYou(
				event,
				hasProject
			)}{:else if event.kind === 'signIn'}signed in{#if event.isGuest}, waiting for access{/if}{:else if event.kind === 'signOut'}signed
			out{:else if event.kind === 'code'}asked for a sign-in code and never used it{:else if event.kind === 'open'}opened
			{#if hasProject && where?.title}{@render bold(where.title)}{:else}the project{/if}{:else if event.kind === 'download'}downloaded
			the PDF{#if hasProject && where?.title}{' '}of
				{@render bold(
					where.title
				)}{/if}{:else if event.kind === 'add'}{#if event.table === 'project'}started a project{:else if event.name}added
				{event.thing}
				{@render bold(event.name)}{:else}added {articleOf(event.thing)}
				{event.thing}{/if}{:else if event.kind === 'trash'}deleted {#if event.name}{@render bold(
					event.name
				)}{:else}the {event.thing}{/if}{:else if event.table === 'project'}changed the project{:else if event.name}changed
			{@render bold(event.name)}{:else}changed the {event.thing}{/if}</span
	>
{/snippet}

<!-- What was done to the reader (#403): put on or taken off a project's Team Assigned, their Team record changed. -->
{#snippet aboutYou(event: ChangeEventType, hasProject: boolean)}
	{@const title = hasProject ? event.project : undefined}
	{#if event.table === 'project_team'}{event.kind === 'trash'
			? 'took you off'
			: 'added you to'}{' '}{#if title}{@render bold(title)}{:else}the project{/if}{:else if event.kind === 'trash'}deleted
		your Team record{:else}changed your {event.columns.join(', ') || 'Team record'}{/if}
{/snippet}

<!-- A row's second line: how long ago (or how long online), coloured, then the counts on a phone, then where. -->
{#snippet second(
	when: { words: string; tone: string } | undefined,
	note: string,
	counts?: ActivityEventType[]
)}
	<span class="block truncate text-xs leading-5 text-base-400"
		>{#if when}<span class="font-medium {when.tone}">{when.words}</span>{/if}{#if counts}<span
				class="@md:hidden"
				>{' · '}<span class="inline-flex align-top">{@render tally(counts)}</span></span
			>{/if}{#if when && note}{' · '}{/if}{note}</span
	>
{/snippet}

<!-- ---------- Pictures ---------- -->

<!-- A face with the action as its badge. -->
{#snippet face(event: ActivityEventType, size: number, hasPresence = false)}
	<Avatar
		{...faceOf(event.who, { hasPresence })}
		{size}
		badgeIcon={MARKS[event.kind].icon}
		badgeTint={MARKS[event.kind].badge}
		badgeLabel={MARKS[event.kind].label}
		badgeScale={0.45}
	/>
{/snippet}

<!-- A project: its folder in the colours of its state; the rest, outside every project, three dots. -->
{#snippet projectMark(id: string, title: string, kind: KindType | undefined = undefined)}
	<Avatar
		fallback={id ? PAGE_ICONS.projects : 'icon-[mdi--dots-horizontal]'}
		tint={id ? projectTint(id) : undefined}
		size={40}
		alt={title || 'Not in a project'}
		badgeIcon={kind ? MARKS[kind].icon : undefined}
		badgeTint={kind ? MARKS[kind].badge : undefined}
		badgeLabel={kind ? MARKS[kind].label : undefined}
		badgeScale={0.45}
	/>
{/snippet}

<!-- The device someone last used, by the Online list's icons, beside their name. -->
{#snippet devices(name: string)}
	{@const member = memberOf(name)}
	{#if member?.deviceName}
		{@const icons = toDeviceIcons(member.device, member.deviceName)}
		<span
			class="ml-1.5 inline-flex shrink-0 items-center gap-1 align-[-2px] text-base-500"
			role="img"
			aria-label={member.deviceName}
		>
			{#if icons.kind}<span class="{icons.kind} size-3.5 text-base-400"></span>{/if}
			{#if icons.system}<span class="{icons.system} size-3"></span>{/if}
			{#if icons.browser}<span class="{icons.browser} size-3"></span>{/if}
		</span>
	{/if}
{/snippet}

<!-- A group's counts: each action's icon in its colour and how many, like the file counts (#350). -->
{#snippet tally(list: ActivityEventType[])}
	<span
		class="flex shrink-0 items-center gap-2.5 text-xs font-medium text-secondary-400 tabular-nums"
	>
		{#each toActivityTally(list) as each (each.kind)}
			<span
				class="flex items-center gap-1"
				title="{each.count} {MARKS[each.kind].label.toLowerCase()}"
				><span class="{MARKS[each.kind].icon} size-[15px] {MARKS[each.kind].ink}"
				></span>{each.count}</span
			>
		{/each}
	</span>
{/snippet}

<!-- ---------- Rows ---------- -->

<!-- One row: a picture, two lines, and a dot while it is new. A button when a tap does something. A group is a panel
     instead (`panel`). -->
{#snippet row(
	picture: import('svelte').Snippet,
	first: import('svelte').Snippet,
	when: { words: string; tone: string } | undefined,
	note: string,
	{ isNew = false, onclick = undefined }: { isNew?: boolean; onclick?: () => void } = {}
)}
	<ListRow
		tag={onclick ? 'button' : 'div'}
		type={onclick ? 'button' : undefined}
		{onclick}
		class="gap-3 rounded-2xl px-2 py-2 transition {isNew
			? 'bg-primary/[0.06]'
			: onclick
				? 'hover:bg-secondary/[0.03]'
				: ''}"
		start={picture}
	>
		{#snippet label()}<span class="block truncate text-sm leading-5 text-secondary-400"
				>{@render first()}</span
			>{@render second(when, note)}{/snippet}
		{#snippet end()}{#if isNew}<span
					class="size-2 shrink-0 rounded-full bg-primary"
					aria-label="New"
				></span>{/if}{/snippet}
	</ListRow>
{/snippet}

<!-- One line: the doer's face with the action as its badge, who did what, how long ago and where. -->
{#snippet line(event: ActivityEventType)}
	{#snippet picture()}{@render face(event, 40)}{/snippet}
	{#snippet first()}{@render said(event)}{/snippet}
	<div class="py-[3px]">
		{@render row(picture, first, agoOf(event.at), whereOf(event), {
			isNew: isUnread(event),
			onclick: () => tap(event)
		})}
	</div>
{/snippet}

<!-- A new version: the app's picture with a rocket, "v1.2.0 release notes", how long ago and its first things. -->
{#snippet releasePicture()}<Avatar
		src={ICON_192}
		alt="Trident Cubed"
		size={40}
		badgeIcon={RELEASE_MARK.icon}
		badgeTint={RELEASE_MARK.badge}
		badgeLabel={RELEASE_MARK.label}
		badgeScale={0.45}
	/>{/snippet}

{#snippet releaseLine(release: ReleaseLineType)}
	{#snippet picture()}{@render releasePicture()}{/snippet}
	{#snippet first()}{@render bold(release.title)} release notes{/snippet}
	<div class="py-[3px]">
		{@render row(picture, first, agoOf(release.at), release.words, {
			isNew: release.isNew,
			onclick: () => onrelease?.(release)
		})}
	</div>
{/snippet}

<!-- New versions under a group's picture: each a small rocket on the grey line that drops from it, which a tap opens in
     What's New. -->
{#snippet releaseLines(list: ReleaseLineType[])}
	<div class="relative -mt-2 mb-1 pt-2">
		<span
			class="absolute top-0 bottom-6 left-[27px] w-0.5 rounded-full bg-neutral-500"
			aria-hidden="true"
		></span>
		<ul>
			{#each list as release (release.id)}
				{@const ago = agoOf(release.at)}
				<li class="py-[3px]">
					<button
						type="button"
						class="relative flex w-full min-w-0 items-center text-left"
						onclick={() => onrelease?.(release)}
					>
						<span class="relative ml-2 flex w-10 shrink-0 justify-center">
							<span
								class="flex size-7 items-center justify-center rounded-full bg-surface ring-2 ring-surface"
								role="img"
								aria-label={RELEASE_MARK.label}
								><span class="flex size-7 items-center justify-center rounded-full bg-primary/15"
									><span class="{RELEASE_MARK.icon} size-4 text-primary"></span></span
								></span
							>
						</span>
						<span
							class="ml-1 flex min-w-0 flex-1 items-center gap-2 rounded-xl px-2 py-1.5 transition {release.isNew
								? 'bg-primary/[0.06]'
								: 'hover:bg-secondary/[0.03]'}"
						>
							<span class="min-w-0 flex-1">
								<span class="block truncate text-[13px] leading-5 text-secondary-400"
									>{@render bold(release.title)} release notes</span
								>
								<span class="block truncate text-xs leading-5 text-base-400"
									><span class="font-medium {ago.tone}">{ago.words}</span
									>{#if release.words}{' · '}{release.words}{/if}</span
								>
							</span>
							{#if release.isNew}<span
									class="size-2 shrink-0 rounded-full bg-primary"
									aria-label="New"
								></span>{/if}
						</span>
					</button>
				</li>
			{/each}
		</ul>
	</div>
{/snippet}

<!-- New versions as a group under the app's picture: "v1.2.0 release notes" for one, "3 new versions" for more. -->
{#snippet releasePanel(id: string, list: ReleaseLineType[])}
	{@const titles = list.map((release) => release.title)}
	{#snippet picture()}{@render releasePicture()}{/snippet}
	{#snippet first()}{#if list.length === 1}{@render bold(list[0].title)} release notes{:else}{@render bold(
				`${list.length} new versions`
			)}{/if}{/snippet}
	{#snippet body()}{@render releaseLines(list)}{/snippet}
	{@render panel(
		id,
		picture,
		first,
		agoOf(list[0].at),
		list.length === 1
			? list[0].words
			: titles.length > 2
				? `${titles.slice(0, 2).join(', ')} and ${titles.length - 2} more`
				: titles.join(' and '),
		body,
		{ fresh: list.filter((release) => release.isNew).length }
	)}
{/snippet}

<!-- One by one, a day's new versions: one version's line, or one group for them all. -->
{#snippet releaseItem(id: string, item: ReleaseItemType)}
	{#if item.release}
		{@render releaseLine(item.release)}
	{:else if item.releases}
		{@render releasePanel(id, item.releases)}
	{/if}
{/snippet}

<!-- A group: the library Accordion, one open at a time in this list, gliding to the top of what scrolls the list as it
     opens, under the stuck headings (Justin, 2026-11-28: the same as What's New's sections and a project's edit
     panels). Its header is a row like any other: a picture, two lines, the counts, how many are new. -->
{#snippet panel(
	id: string,
	picture: import('svelte').Snippet,
	first: import('svelte').Snippet,
	when: { words: string; tone: string } | undefined,
	note: string,
	body: import('svelte').Snippet,
	{ counts = undefined, fresh = 0 }: { counts?: ActivityEventType[]; fresh?: number } = {}
)}
	<div class="py-[3px]">
		<Accordion
			group={panels}
			open={openId === id}
			ontoggle={(isOpen) => {
				if (isOpen) openId = id;
				else if (openId === id) openId = undefined;
			}}
			snap
			icon="icon-[mdi--chevron-down] text-base-400"
			class="text-base [&_.accordion-body]:space-y-0 [&_.accordion-body]:p-0 [&_.accordion-foot]:hidden [&_.accordion-head]:gap-3 [&_.accordion-head]:rounded-2xl [&_.accordion-head]:p-2 [&_.accordion-head]:transition [&_.accordion-head:hover]:bg-secondary/[0.03]"
			style="scroll-margin-top: {top + HEADING_HEIGHT}px"
		>
			{#snippet head()}
				<span class="flex shrink-0">{@render picture()}</span>
				<span class="min-w-0 flex-1"
					><span class="block truncate text-sm leading-5 text-secondary-400">{@render first()}</span
					>{@render second(when, note, counts)}</span
				>
				{#if counts}<span class="hidden shrink-0 @md:flex">{@render tally(counts)}</span>{/if}
				{#if fresh}<Badge
						count={fresh}
						xs
						aria-label="{fresh} new"
					/>{/if}
			{/snippet}
			{@render body()}
		</Accordion>
	</div>
{/snippet}

<!-- One person's back-to-back work as a group under their face. -->
{#snippet runPanel(id: string, run: ActivityRunType)}
	{@const isSpread = toRunSummary(run).projects.length > 1}
	{#snippet picture()}<Avatar
			{...faceOf(run.who, { hasPresence: false })}
			size={40}
		/>{/snippet}
	{#snippet first()}{@render bold(whoOf(run.who))} {runWords(run)}{/snippet}
	{#snippet body()}{@render groupLines(run.events, false, isSpread)}{/snippet}
	{@render panel(id, picture, first, agoOf(run.to), runWhere(run), body, {
		counts: run.events,
		fresh: unreadIn(run.events)
	})}
{/snippet}

<!-- A group's lines, under its big picture: each one's small icon on the grey line that drops from it. With `hasFace`
     (a project's lines, by different people) each is the small face of who did it with the action as its badge;
     without (one person's lines) the action's icon on a light circle of its own colour. -->
{#snippet groupLines(list: ActivityEventType[], hasFace: boolean, hasProject: boolean)}
	<div class="relative -mt-2 mb-1 pt-2">
		<span
			class="absolute top-0 bottom-6 left-[27px] w-0.5 rounded-full bg-neutral-500"
			aria-hidden="true"
		></span>
		<ul>
			{#each list as event (event.id)}
				{@const mark = MARKS[event.kind]}
				{@const ago = agoOf(event.at)}
				{@const note = whereOf(event, hasProject)}
				<li class="py-[3px]">
					<button
						type="button"
						class="relative flex w-full min-w-0 items-center text-left"
						onclick={() => tap(event)}
					>
						<span class="relative ml-2 flex w-10 shrink-0 justify-center">
							{#if hasFace}
								<span class="relative rounded-full ring-[3px] ring-surface"
									>{@render face(event, 26)}</span
								>
							{:else}
								<span
									class="flex size-7 items-center justify-center rounded-full bg-surface ring-2 ring-surface"
									role="img"
									aria-label={mark.label}
									><span class="flex size-7 items-center justify-center rounded-full {mark.tint}"
										><span class="{mark.icon} size-4 {mark.ink}"></span></span
									></span
								>
							{/if}
						</span>
						<span
							class="ml-1 flex min-w-0 flex-1 items-center gap-2 rounded-xl px-2 py-1.5 transition {isUnread(
								event
							)
								? 'bg-primary/[0.06]'
								: 'hover:bg-secondary/[0.03]'}"
						>
							<span class="min-w-0 flex-1">
								<span class="block truncate text-[13px] leading-5 text-secondary-400"
									>{@render said(event, hasFace, hasProject)}</span
								>
								<span class="block truncate text-xs leading-5 text-base-400"
									><span class="font-medium {ago.tone}">{ago.words}</span
									>{#if note}{' · '}{note}{/if}</span
								>
							</span>
							{#if isUnread(event)}<span
									class="size-2 shrink-0 rounded-full bg-primary"
									aria-label="New"
								></span>{/if}
						</span>
					</button>
				</li>
			{/each}
		</ul>
	</div>
{/snippet}

<!-- A soft heading: Today, Yesterday, Last 7 days, Earlier. The list sticks it to the top of what scrolls it, under
     the Log's controls, its height HEADING_HEIGHT, and the fade of what scrolls the list leaves it whole (`KEEP`). -->
{#snippet heading(label: string)}
	<div
		data-sticky
		class="h-8 bg-surface px-2 pt-3 pb-1 text-xs leading-4 font-semibold text-base-400"
	>
		{label}
	</div>
{/snippet}

<!-- A filter: the library Menu hanging from a small Button, blue while something is picked. -->
{#snippet filter(
	label: string,
	value: string,
	options: MenuOptionType[],
	onpick: (id: string) => void,
	isSet: boolean,
	align: 'left' | 'right' = 'left'
)}
	<Menu
		{label}
		{value}
		{options}
		{onpick}
		{align}
		isSearchable={options.length > 8}
		button={{
			...(isSet ? { primary: true, lite: true } : { neutral: true, lite: true }),
			xs: true,
			label: options.find((each) => each.id === value)?.label ?? label,
			iconEnd: 'icon-[mdi--chevron-down]',
			class: 'max-w-[11rem] truncate'
		}}
	/>
{/snippet}

<!-- ---------- The list ---------- -->

<div
	data-activity
	class="@container flex min-w-0 flex-col"
>
	{#if isFull}
		<!-- The sorts, Group and the filters stay at the top while the list scrolls under them (Justin, 2026-11-28). -->
		<div
			data-sticky
			class="sticky top-0 z-20 space-y-2.5 bg-surface pb-2"
			bind:offsetHeight={top}
		>
			<div class="flex items-center gap-2">
				<div class="min-w-0 flex-1">
					<Tabs
						class="flex w-full rounded-full bg-secondary/[0.05] p-1"
						label="Sort by"
						options={tabs}
						bind:value={tab}
					>
						{#snippet option({ value: item, isOn, props })}
							<button
								{...props}
								type="button"
								class="flex h-8 flex-1 items-center justify-center rounded-full px-2 text-[13px] font-semibold whitespace-nowrap transition {isOn
									? 'bg-surface text-secondary shadow-sm'
									: 'text-base-500'}">{TAB_LABELS[item]}</button
							>
						{/snippet}
					</Tabs>
				</div>
				<Button
					{...isGrouped ? { primary: true, lite: true } : { secondary: true, ghost: true }}
					sm
					icon="icon-[mdi--format-list-group]"
					label="Group"
					aria-pressed={isGrouped}
					title={isGrouped ? 'Grouped: tap to list one by one' : 'One by one: tap to group'}
					onclick={() => (isGrouped = !isGrouped)}
				/>
			</div>
			<div class="flex flex-wrap items-center gap-1.5">
				{@render filter('Anyone', person, personOptions, (id) => (person = id), Boolean(person))}
				{#if tabs.includes('projects')}
					{@render filter(
						'Any project',
						project,
						projectOptions,
						(id) => (project = id),
						Boolean(project)
					)}
				{/if}
				{@render filter(
					'Any time',
					time,
					timeOptions,
					(id) => (time = id as ActivityTimeType),
					time !== 'any',
					'right'
				)}
			</div>
		</div>
	{/if}

	<div>
		{#if !shown.length && !releases.length}
			<p class="px-3 py-10 text-center text-sm text-base-500">
				{events.length ? 'Nothing here matches. Try another filter.' : 'Nothing has happened yet.'}
			</p>
		{:else}
			<List
				items={listed}
				key={(each) => each.id}
				rowHeight={ROW_HEIGHT}
				hasLines={false}
				isHeading={(each) => 'heading' in each}
				headingTop={top}
				rowProps={(each) => ('heading' in each ? { class: 'z-10' } : {})}
			>
				{#snippet children(each)}
					{#if 'heading' in each}
						{@render heading(each.heading)}
					{:else if 'item' in each}
						<!-- All, one by one, under the heading of its day. -->
						{#if each.item.event}{@render line(each.item.event)}{:else}{@render releaseItem(
								each.id,
								each.item
							)}{/if}
					{:else if 'group' in each}
						<!-- All, grouped: everything in groups, each one person's back-to-back work, the bell's new
						     versions back to back as one too, under the heading of its newest. -->
						{#if each.group.run}
							{@render runPanel(each.id, each.group.run)}
						{:else if each.group.releases}
							{@render releasePanel(each.id, each.group.releases)}
						{/if}
					{:else if 'project' in each}
						<!-- Projects: each project's newest line; grouped, every line under the project's picture. -->
						{@const group = each.project}
						{@const newest = group.events[0]}
						{@const by = group.people.length ? ` by ${firstNames(group.people)}` : ''}
						{#snippet picture()}{@render projectMark(
								group.id,
								group.title,
								isGrouped ? undefined : newest.kind
							)}{/snippet}
						{#snippet first()}{@render bold(
								group.id ? group.title || 'A project no longer there' : 'Not in a project'
							)}{/snippet}
						{#if isGrouped}
							{#snippet body()}{@render groupLines(group.events, true, false)}{/snippet}
							{@render panel(
								each.id,
								picture,
								first,
								agoOf(group.at),
								`${updates(group.events.length)}${by}`,
								body,
								{ counts: group.events, fresh: unreadIn(group.events) }
							)}
						{:else}
							<div class="py-[3px]">
								{@render row(
									picture,
									first,
									agoOf(group.at),
									`${updates(group.events.length)}${by}`,
									{
										isNew: isUnread(newest),
										onclick: () => tap(newest)
									}
								)}
							</div>
						{/if}
					{:else}
						<!-- Users: one row each, their face with its online dot; grouped, their lines under it. -->
						{@const group = each.person}
						{@const newest = group.events[0]}
						{@const when = presenceWords(group.who) ?? agoOf(group.at)}
						{#snippet picture()}{#if isGrouped}<Avatar
									{...faceOf(group.who)}
									size={40}
								/>{:else}{@render face(newest, 40, true)}{/if}{/snippet}
						{#snippet first()}{#if isGrouped}{@render bold(
									group.who === me ? `${group.who} (you)` : group.who
								)}{@render devices(group.who)}{:else}{@render said(newest)}{/if}{/snippet}
						{#if isGrouped}
							{#snippet body()}{@render groupLines(group.events, false, true)}{/snippet}
							{@render panel(each.id, picture, first, when, updates(group.events.length), body, {
								counts: group.events,
								fresh: unreadIn(group.events)
							})}
						{:else}
							<div class="py-[3px]">
								{@render row(picture, first, when, whereOf(newest), {
									isNew: isUnread(newest),
									onclick: () => tap(newest)
								})}
							</div>
						{/if}
					{/if}
				{/snippet}
			</List>
		{/if}
	</div>
</div>
