<script lang="ts">
	// PROTOTYPE (#161) run 5: the frame, from look G. Plain grey (note 3). No bottom bar: a menu
	// button top left opens the sidebar as a flat drawer (note 15), a bell sits top right. The dashboard is one screen
	// split 35/65 on the phone and the desktop alike (note 34): the edge-to-edge chart and the three cards on top, the
	// list below, scrolling on its own; on a desktop the cards and list sit in a narrower column. Inside a project
	// the phone gets WorkspacePhone; the desktop the panels in a floating column over the pages. Run 9 (note 21): a
	// project slides in from the right over the dashboard, which stays underneath, so a swipe back can uncover it.
	// 2026-10-26 16:34: the list sits in a sheet whose top drags down to grow the chart (like Airbnb's map and list);
	// the phone menu pulls out from the left edge and pushes back the same way; the desktop sidebar's right edge drags
	// it narrower, down to the icons alone, or wider, up to a limit. Run 11 (2026-10-26 19:22): one floating bar at the
	// bottom for the pages, the + and, in a project, Panels and Preview (nav-bar.svelte then, variants/bar-c.svelte now); a finger swipes the list
	// sideways to the next page; the sheet has rounder corners and a deep shadow that falls under the cards. Run 12
	// (2026-11-07): the list's four menus stay put over the sheet while a swipe slides the title and the list, and the
	// coming page fades in as it slides (notes 2 and 3); a customer, team member, transport or facility opens its own
	// screen (record-page.svelte), as a project does; the bell and the menu share one Recent list. Run 13 (2026-11-07
	// 22:21): the split is page-split.svelte, shared with the Page views; the map chart is a real map filling the top of the
	// screen edge to edge, down behind the sheet; a swipe slides the pages without fading them; the bell's list sits
	// over the list's menus. Run 15 (2026-11-10): Settings is a screen of its own (settings-organization.svelte), opened from
	// the menu's cog or Admin, and slides in like a record.
	// #486: the Loading screen waits for the first list to be drawn and for the bell's number. The map starts only once
	// the list is drawn, so its code and its work never hold the list up; it then holds the Loading screen itself.
	import { afterPaint, Avatar, Badge, Button, mq, Popover } from '@layerd/ui';
	import {
		whatsNew,
		PAGES,
		faceOf,
		getLook,
		getRows,
		recordOf,
		PIN_SIZES,
		type ClosenessType,
		MapWorld as WorldMap,
		ActivityBell as Notifications,
		NOTIFICATIONS_EVERY_MS,
		NotificationsState,
		Settings as AccountPage,
		SettingsOrganization as SettingsPage,
		PhotoSelection,
		ReportPreview,
		PanelList,
		PageSplit as Split,
		RecordPage,
		ProjectBar,
		ProjectPage,
		ProjectPhone as WorkspacePhone,
		DashboardViews as DashboardList,
		DashboardChart as HeroChart,
		pinsOf,
		type DashboardPinType,
		DashboardMenus as ListMenus,
		DashboardStats as StatCards,
		MenuAccount as AccountMenu,
		MenuSearch as SearchPopup,
		MenuSidebar as Sidebar,
		toShellFlightMs,
		toShellStrip,
		type DatasetType
	} from '#lib/app';
	import { getLoadingScreen } from '#lib/components';
	import { onMount, untrack } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { cubicOut } from 'svelte/easing';
	import { fade, fly, scale } from 'svelte/transition';
	import AddSheet from './shell-add.svelte';
	import { freeText, holdText } from './shell.hold';
	import BarC from './shell-bar.svelte';

	const look = getLook();
	const rows = getRows();
	const loading = getLoadingScreen();
	const letGoOfList = loading.hold();
	// The first list is on screen: the map may start.
	let isListDrawn = $state(false);
	onMount(() => {
		void afterPaint().then(() => {
			isListDrawn = true;
			letGoOfList();
		});
	});

	// Where the phone's sheet rests (page-split.svelte): the map stands closer, with bigger markers, the lower it is
	// (Justin, 2026-11-16). A desktop has no rests, so its map stays at the middle one.
	let sheetRest = $state(0);
	// Counts each time the sheet is let go, wherever it comes to rest: the map fits its markers again each time.
	let sheetMoves = $state(0);
	let isBellOpen = $state(false);

	// The bell's Notifications (#403): read as the app opens, each time the bell opens, and every few minutes; the
	// bell counts the lines not seen yet. A phone shows them on a page of their own over the menu.
	const notifications = new NotificationsState(() => rows, whatsNew);
	let isBellPage = $state(false);
	$effect(() => {
		loading.holdUntil(notifications.read());
		const timer = setInterval(() => void notifications.read(), NOTIFICATIONS_EVERY_MS);
		return () => clearInterval(timer);
	});
	// The search pop-up (#345): from Search in the menu, or Ctrl K / ⌘ K.
	let isSearchOpen = $state(false);
	let headHeight = $state(0);
	let cardsHeight = $state(0);
	// A desktop is 768 px wide or more: the library's breakpoints (MQ) say so, the md bucket and up (#431).
	const isWide = $derived(!mq.sm);
	// A desktop's line (page-split.svelte) dragged up: the cards are put away once the top part cannot hold the header, the
	// cards and this much of the chart, and the line stops while the chart still has that much (Justin, 2026-11-17:
	// "after a certain point of dragging up, we need to automatically hide the stat cards", and the line is never
	// "above" them). `cardsHeight` keeps the cards' last height while they are away.
	const CHART_ROOM = 96;
	let sheetAt = $state(0);
	const hasCards = $derived(
		!isWide || !sheetAt || sheetAt >= headHeight + cardsHeight + CHART_ROOM
	);
	// Where the desktop's bar centres: in what is left beside the sidebar, or beside a project's panels.
	function barLeft() {
		if (!isWide) return '50%';
		// Inside something open, Edit keeps its column on the left, so the bar centres in what is beside it.
		if (look.screen !== 'dashboard')
			return look.tab === 'edit' ? 'calc(444px + (100vw - 444px) / 2)' : '50%';
		return `calc(${side}px + (100vw - ${side}px) / 2)`;
	}
	const record = $derived(
		look.record ? recordOf(rows, look.record.page, look.record.key) : undefined
	);

	const isSelecting = $derived(look.isSelecting);

	const CANVAS = 'bg-neutral-200';
	// The cards and the list run the full width of the main part, inside its padding (2026-11-10: "see more"); a very
	// wide screen stops them at 1600px.
	const COLUMN = 'mx-auto w-full max-w-[1600px]';
	const FLOAT =
		'rounded-[28px] bg-surface/85 shadow-[0_2px_6px_rgb(15_23_42/0.05),0_24px_60px_-24px_rgb(15_23_42/0.35)] ring-1 ring-surface/70 backdrop-blur-xl';
	// The bell on the phone menu's white: the library Button in the types picked on #386, a black icon on no shape.
	const ROUND = { secondary: true, ghost: true, md: true };
	// The menu and the bell at the top of the dashboard (run 33): black icons, each on a white circle that blurs what
	// is behind it, with the number and what changed between them, in the centre (dashboard-chart.svelte draws it there).
	const ROUND_GLASS = { glass: true, md: true };
	const PREVIEW = {
		days: 'timeline',
		surface: CANVAS
	} as const;

	function clamp(value: number, min: number, max: number) {
		return Math.min(max, Math.max(min, value));
	}

	// The phone menu: 0 shut, 1 open, in between under a finger. From the left-edge strip it follows the finger at
	// once; on the open menu a sideways push to the left closes it, while an up or down move still scrolls Recent.
	let drawer = $state(0);
	let isPulling = $state(false);
	let drawerBox: HTMLElement | undefined = $state();
	let pull = { x: 0, y: 0, t: 0, from: 0, isDown: false, isOn: false, isDragged: false };

	function pullStart(event: PointerEvent, isEdge: boolean) {
		pull = {
			x: event.clientX,
			y: event.clientY,
			t: event.timeStamp,
			from: drawer,
			isDown: true,
			isOn: isEdge,
			isDragged: false
		};
		if (!isEdge) return;
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		isPulling = true;
	}

	function pullMove(event: PointerEvent) {
		if (!pull.isDown) return;
		const dx = event.clientX - pull.x;
		if (!pull.isOn) {
			if (dx > -8 || Math.abs(dx) < Math.abs(event.clientY - pull.y)) return;
			pull.isOn = true;
			isPulling = true;
			// The bell's Notifications float over the page, not in the menu, so they close as it is pushed shut.
			isBellOpen = false;
			(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		}
		pull.isDragged = Math.abs(dx) > 4;
		drawer = clamp(pull.from + dx / (drawerBox?.offsetWidth || 300), 0, 1);
	}

	function pullEnd(event: PointerEvent) {
		pull.isDown = false;
		if (!pull.isOn) return;
		pull.isOn = false;
		isPulling = false;
		const speed = (event.clientX - pull.x) / Math.max(1, event.timeStamp - pull.t);
		drawer = speed > 0.4 ? 1 : speed < -0.4 ? 0 : Math.round(drawer);
	}

	// A push that closed the menu ends on whatever was under the finger; that tap is not a pick.
	function swallowClick(event: MouseEvent) {
		if (!pull.isDragged) return;
		pull.isDragged = false;
		event.stopPropagation();
		event.preventDefault();
	}

	// Swipe the list sideways for the page before or after (Justin, 2026-10-26 19:22): the list follows the finger with
	// the next page peeking in beside it and, past a quarter of its width or on a flick, the two slide the rest of the
	// way together; at either end it only gives a little. Only a finger: a mouse selects and drags as usual. Photo
	// strips and the board scroll sideways themselves (data-swipe-ignore), and the heading row drags the sheet.
	let swipeX = $state(0);
	let isSwiping = $state(false);
	let swipe = { x: 0, y: 0, t: 0, id: -1, isOn: false, isDragged: false };
	let pagerWidth = $state(0);
	const neighbour = $derived(
		swipeX ? PAGES[PAGES.indexOf(look.dataset) + (swipeX < 0 ? 1 : -1)] : undefined
	);

	// The five lists side by side in one strip (#578, Justin, 2026-11-30): a change of list moves the whole strip, so a
	// tap on a list far away flies past every list on the way (shell.utils.ts). `landed` is the list the strip last came
	// to rest on; it catches up once a flight is over, counted from the first frame after the change, when the flight
	// has begun (#561: counted from the change itself, a slow phone was still drawing when the time ran out).
	let landed = $state(look.dataset);
	// The rest of a swipe, once it lets go, takes the strip's own time: a quarter of a second, from where the finger
	// left it (Justin, 2026-11-16).
	const SWIPE_MS = 240;
	// cubicOut, as CSS: the strip's lists and one drawn as it moves (`arrive`) keep pace.
	const EASE_OUT = 'cubic-bezier(0.33, 1, 0.68, 1)';
	let isSwipeFlight = $state(false);
	const flightMs = $derived(isSwipeFlight ? SWIPE_MS : toShellFlightMs(landed, look.dataset));
	$effect(() => {
		const on = look.dataset;
		if (on === landed) return;
		const ms = untrack(() => flightMs);
		let waiting: ReturnType<typeof setTimeout> | undefined;
		let isGone = false;
		void afterPaint().then(() => {
			if (isGone) return;
			waiting = setTimeout(() => {
				landed = on;
				isSwipeFlight = false;
			}, ms);
		});
		return () => {
			isGone = true;
			clearTimeout(waiting);
		};
	});
	// How many of the other four lists are drawn: none until the first screen is up, then one more each time the strip
	// stands still, nearest first, so drawing them never holds up the first screen or a flight. A project, a record or
	// Settings drops them once it has slid in over the Dashboard, which stays drawn under it: there, every change
	// would work out five lists. Coming back draws them again, once the Dashboard is uncovered: drawn as it slid back,
	// they held up the slide.
	const STRIP_WAIT_MS = 150;
	// A project, a record or Settings slides over the Dashboard, or off it, in 320 ms.
	const SCREEN_SLIDE_MS = 400;
	let ready = $state(0);
	$effect(() => {
		if (look.screen !== 'dashboard') {
			const dropping = setTimeout(() => (ready = 0), SCREEN_SLIDE_MS);
			return () => clearTimeout(dropping);
		}
		const isStill = landed === look.dataset && !isSwiping;
		if (!loading.isLifted || !isStill || ready >= PAGES.length - 1) return;
		let waiting: ReturnType<typeof setTimeout> | undefined;
		let isGone = false;
		void afterPaint().then(() => {
			if (isGone) return;
			waiting = setTimeout(() => (ready += 1), ready ? STRIP_WAIT_MS : SCREEN_SLIDE_MS);
		});
		return () => {
			isGone = true;
			clearTimeout(waiting);
		};
	});
	const strip = $derived(toShellStrip({ on: look.dataset, landed, ready, peek: neighbour }));
	// A list drawn just as the strip moves, one it had not drawn yet, starts where it would have stood and flies with the
	// rest. One already drawn is moved by its own transition (`flightMs`); one drawn while the strip stands still is in
	// place already.
	function arrive(node: HTMLElement, page: DatasetType) {
		const width = node.clientWidth || pagerWidth;
		const from = (PAGES.indexOf(page) - PAGES.indexOf(landed)) * width;
		const to = (PAGES.indexOf(page) - PAGES.indexOf(look.dataset)) * width;
		if (from === to) return { duration: 0 };
		return {
			duration: flightMs,
			css: (t: number) => `transform: translateX(${from + (to - from) * cubicOut(t)}px)`
		};
	}
	// The map takes a list's pins once the strip has landed on it (#561). Making them, and moving the map to fit them,
	// the moment a swipe let go held the list still where the finger left it, so the map keeps the pins it has until
	// then.
	let mapPinsKept: DashboardPinType[] = [];
	const mapPins = $derived.by(() => {
		if (landed === look.dataset) mapPinsKept = pinsOf(rows, look.dataset, look.filter);
		return mapPinsKept;
	});

	const pageSwipe: Attachment<HTMLElement> = (node) => {
		function down(event: PointerEvent) {
			swipe.isDragged = false;
			if (event.pointerType !== 'touch' || look.screen !== 'dashboard') return;
			if ((event.target as HTMLElement).closest('[data-swipe-ignore], [data-sheet-grip]')) return;
			swipe = {
				x: event.clientX,
				y: event.clientY,
				t: event.timeStamp,
				id: event.pointerId,
				isOn: false,
				isDragged: false
			};
		}
		function move(event: PointerEvent) {
			if (event.pointerId !== swipe.id) return;
			const dx = event.clientX - swipe.x;
			const dy = event.clientY - swipe.y;
			if (!swipe.isOn) {
				if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) swipe.id = -1;
				if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
				swipe.isOn = true;
				isSwiping = true;
				node.setPointerCapture(event.pointerId);
			}
			swipe.isDragged = true;
			const index = PAGES.indexOf(look.dataset);
			const isEnd = (dx > 0 && index === 0) || (dx < 0 && index === PAGES.length - 1);
			swipeX = isEnd ? dx * 0.25 : dx;
		}
		function up(event: PointerEvent) {
			if (event.pointerId !== swipe.id) return;
			swipe.id = -1;
			if (!swipe.isOn) return;
			isSwiping = false;
			const dx = event.clientX - swipe.x;
			const speed = dx / Math.max(1, event.timeStamp - swipe.t);
			const next = PAGES.indexOf(look.dataset) + (dx < 0 ? 1 : -1);
			const isFar = Math.abs(dx) > node.clientWidth / 4 || Math.abs(speed) > 0.5;
			// The strip goes on from where the finger left it: its transition starts from there.
			if (event.type === 'pointerup' && isFar && next >= 0 && next < PAGES.length) {
				isSwipeFlight = true;
				look.pick(PAGES[next]);
			}
			swipeX = 0;
		}
		// The swipe ends on whatever was under the finger; that tap is not a pick.
		function click(event: MouseEvent) {
			if (!swipe.isDragged) return;
			swipe.isDragged = false;
			event.stopPropagation();
			event.preventDefault();
		}
		node.addEventListener('pointerdown', down);
		node.addEventListener('pointermove', move);
		node.addEventListener('pointerup', up);
		node.addEventListener('pointercancel', up);
		node.addEventListener('click', click, true);
		return () => {
			node.removeEventListener('pointerdown', down);
			node.removeEventListener('pointermove', move);
			node.removeEventListener('pointerup', up);
			node.removeEventListener('pointercancel', up);
			node.removeEventListener('click', click, true);
		};
	};

	// The desktop sidebar's width: its right edge drags from the icons alone (RAIL) up to SIDE_MAX, the words sliding
	// out as it widens; let go nearer the icons than SIDE_MIN and it snaps to the icons. A double-click toggles.
	const RAIL = 80;
	const SIDE_MIN = 232;
	const SIDE_MAX = 340;
	let side = $state(288);
	let isSizing = $state(false);
	let sizeFrom = { x: 0, width: 0 };

	function sizeDown(event: PointerEvent) {
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		isSizing = true;
		sizeFrom = { x: event.clientX, width: side };
	}

	function sizeMove(event: PointerEvent) {
		if (isSizing) side = clamp(sizeFrom.width + event.clientX - sizeFrom.x, RAIL, SIDE_MAX);
	}

	function sizeUp() {
		if (!isSizing) return;
		isSizing = false;
		side = side < (RAIL + SIDE_MIN) / 2 ? RAIL : Math.max(SIDE_MIN, side);
	}
</script>

<svelte:window
	ongotpointercapture={holdText}
	onlostpointercapture={freeText}
	onkeydown={(event) => {
		if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
			event.preventDefault();
			isSearchOpen = !isSearchOpen;
			return;
		}
		if (event.key !== 'Escape') return;
		drawer = 0;
	}}
/>

<!-- The bell: top right of a desktop's dashboard, and in the phone's menu beside the name (`isPlain`: on the menu's
     white it needs no circle of its own), with the number of Notifications not seen yet (#403). On a desktop they are
     the library Popover (#405), opening toward the left from the top right; on a phone, a page of their own over the
     menu, with a back arrow (Justin, 2026-11-27, picked on the prototype). -->
{#snippet bellButton(isPlain = false)}
	<div class="relative">
		{#if isPlain}
			<Button
				{...ROUND}
				icon="icon-[mdi--bell-outline]"
				aria-label="Notifications"
				title="Notifications"
				onclick={() => {
					isBellPage = true;
					void notifications.read();
				}}
			/>
		{:else}
			<Popover
				label="Notifications"
				align="right"
				class="w-[420px]"
				button={{
					...ROUND_GLASS,
					icon: 'icon-[mdi--bell-outline]',
					title: 'Notifications',
					onclick: () => {
						if (!isBellOpen) void notifications.read();
					}
				}}
				bind:isOpen={isBellOpen}
			>
				<Notifications
					{notifications}
					onclose={() => (isBellOpen = false)}
					onall={() => {
						isBellOpen = false;
						look.openAccount('activity');
					}}
				/>
			</Popover>
		{/if}
		{#if notifications.count}
			<span class="pointer-events-none absolute -top-0.5 -right-0.5"
				><Badge
					count={notifications.count}
					danger
					xs
					class="ring-2 ring-surface"
				/></span
			>
		{/if}
	</div>
{/snippet}

{#snippet drawerBell()}{@render bellButton(true)}{/snippet}

<!-- The map chart: the whole top of the screen, edge to edge (under the desktop sidebar too), its pins kept in the
     part between the header and the cards. -->
{#snippet mapBackdrop()}
	<WorldMap
		pins={mapPins}
		isSpread
		closeness={(isWide ? 1 : sheetRest) as ClosenessType}
		refit={sheetMoves}
		isWaiting={!isListDrawn}
		size={isWide ? PIN_SIZES.desktop : PIN_SIZES.phone}
		onpick={(item) => {
			if (!item.id) return;
			if (item.page === 'projects') look.open(item.id);
			else if (item.page) look.openRecord(item.page, item.id);
		}}
		padding={{
			top: headHeight + 64,
			bottom: (hasCards ? cardsHeight : 0) + 76,
			left: 28,
			right: 28
		}}
	/>
{/snippet}

<div class="min-h-dvh {CANVAS}">
	<div
		inert={look.screen !== 'dashboard'}
		style="--side: {side}px"
	>
		<!-- Run 22: on a desktop the sidebar is fixed from top to bottom, so nothing sits beside it and the map stops at
		     its edge; the bottom half below (Split) has more room at the sides and a higher heading, and is flat. -->
		<aside
			class="group/side fixed inset-y-0 left-0 z-40 hidden overflow-hidden bg-surface md:block {isSizing
				? ''
				: 'transition-[width] duration-200 ease-out'}"
			style="width: {side}px"
		>
			<Sidebar
				isCollapsed={side < 150}
				onsearch={() => (isSearchOpen = true)}
			/>
			<!-- The sidebar's edge: a grey line that turns blue under the pointer and drags left and right, the way the
			     line over the list drags up and down (page-split.svelte). -->
			<div
				class="group/edge absolute inset-y-0 right-0 flex w-2.5 cursor-col-resize touch-none justify-end"
				title="Drag to resize, double-click to fold"
				aria-hidden="true"
				onpointerdown={sizeDown}
				onpointermove={sizeMove}
				onpointerup={sizeUp}
				onpointercancel={sizeUp}
				ondblclick={() => (side = side > RAIL ? RAIL : 288)}
			>
				<span
					class="h-full transition-[width,background-color] group-hover/edge:w-0.5 group-hover/edge:bg-primary {isSizing
						? 'w-0.5 bg-primary'
						: 'w-px bg-neutral-300'}"
				></span>
			</div>
		</aside>

		<!-- The phone menu stays in place, off screen while shut, so a finger can pull it out part way. -->
		<button
			class="fixed inset-0 z-[60] bg-secondary-600/30 md:hidden {drawer
				? ''
				: 'pointer-events-none'} {isPulling ? '' : 'transition-opacity duration-200'}"
			style="opacity: {drawer}"
			aria-label="Close menu"
			tabindex={drawer ? 0 : -1}
			onclick={() => (drawer = 0)}
		></button>
		<aside
			bind:this={drawerBox}
			class="fixed inset-y-0 left-0 z-[61] w-[84%] max-w-xs touch-pan-y overflow-hidden bg-surface md:hidden {drawer
				? 'shadow-2xl'
				: ''} {isPulling ? '' : 'transition-transform duration-[260ms] ease-out'}"
			style="transform: translateX({(drawer - 1) * 100}%)"
			inert={!drawer}
			onpointerdown={(event) => pullStart(event, false)}
			onpointermove={pullMove}
			onpointerup={pullEnd}
			onpointercancel={pullEnd}
			onclickcapture={swallowClick}
		>
			<Sidebar
				onnavigate={() => (drawer = 0)}
				onsearch={() => {
					drawer = 0;
					isSearchOpen = true;
				}}
				bell={isWide ? undefined : drawerBell}
			/>
		</aside>
		<div
			class="fixed inset-y-0 left-0 z-30 w-4 touch-none md:hidden"
			aria-hidden="true"
			onpointerdown={(event) => pullStart(event, true)}
			onpointermove={pullMove}
			onpointerup={pullEnd}
			onpointercancel={pullEnd}
		></div>

		<main
			class="h-dvh overflow-hidden md:pl-[var(--side)] {isSizing
				? ''
				: 'transition-[padding] duration-200 ease-out'}"
		>
			<Split
				{isWide}
				sheetClass="md:px-8"
				isTight
				isFlat={isWide}
				isLined={isWide}
				bind:rest={sheetRest}
				bind:at={sheetAt}
				least={headHeight + CHART_ROOM}
				room={isWide ? headHeight + cardsHeight + CHART_ROOM : 0}
				onsettle={() => (sheetMoves += 1)}
				backdrop={look.chart === 'map' ? mapBackdrop : undefined}
			>
				{#snippet head()}
					<header
						class="pointer-events-auto flex shrink-0 items-center justify-between px-4 pt-[max(0.5rem,env(safe-area-inset-top))] md:justify-end md:px-6 md:pt-5"
						bind:clientHeight={headHeight}
					>
						<span class="contents md:hidden">
							<Button
								{...ROUND_GLASS}
								icon="icon-[mdi--menu]"
								aria-label="Open menu"
								title="Open menu"
								onclick={() => (drawer = 1)}
							/>
						</span>
						<!-- Your own picture, which opens the menu the sidebar's picture opens (Justin, 2026-11-16). A phone
						     has the bell in its menu. A desktop has the bell here too, just left of the picture (#348, Justin,
						     2026-11-25: "for the desktop only"); the sidebar keeps its picture as well. -->
						<div class="flex items-center gap-2">
							{#if isWide}{@render bellButton()}{/if}
							<AccountMenu align="right">
								{#snippet picture(isOpen)}
									<span
										class="flex rounded-full transition {isOpen ? 'ring-2 ring-primary/50' : ''}"
										><Avatar
											{...faceOf(rows.me?.name ?? '')}
											size={40}
											ring="ring-2 ring-surface"
										/></span
									>
								{/snippet}
							</AccountMenu>
						</div>
					</header>
					<div class="min-h-0 flex-1 pt-1 md:pt-0">
						<HeroChart />
					</div>
					{#if hasCards}
						<div
							class="pointer-events-auto shrink-0 px-4 pt-2 pb-3 md:px-8 md:pt-3 md:pb-4"
							bind:clientHeight={cardsHeight}
							transition:fade={{ duration: 150 }}
						>
							<div class={COLUMN}><StatCards /></div>
						</div>
					{/if}
				{/snippet}
				<!-- The lists side by side in one strip (#578); on a change the whole strip slides, through every list on
				     the way. The four menus sit over the pages' heading row and never move. -->
				<div class="{COLUMN} relative flex min-h-0 flex-1 flex-col px-2.5 md:px-0 md:pt-4">
					<!-- White behind the menus, fading in from the left, so a title sliding under them goes out of sight. On a
					     desktop they sit lower, on the line of the heading (Justin, 2026-11-16). -->
					<div
						class="absolute top-0 right-0 z-10 bg-[linear-gradient(to_right,transparent,white_2.5rem)] pr-3.5 pl-12 md:top-4 md:pr-0"
					>
						<ListMenus />
					</div>
					<div
						class="grid min-h-0 flex-1 touch-pan-y grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] overflow-clip"
						bind:clientWidth={pagerWidth}
						{@attach pageSwipe}
					>
						<!-- Only the list on show is reached: the others are out of sight, or flying past. -->
						{#each strip as { page, place, isOn } (page)}
							<div
								class="min-h-0 [grid-area:1/1] {isOn ? '' : 'pointer-events-none'}"
								style:transform="translateX(calc({place * 100}% + {swipeX}px))"
								style:transition={isSwiping ? 'none' : `transform ${flightMs}ms ${EASE_OUT}`}
								inert={!isOn}
								aria-hidden={isOn ? undefined : 'true'}
								in:arrive={page}
							>
								<DashboardList page={isOn ? undefined : page} />
							</div>
						{/each}
					</div>
				</div>
			</Split>
		</main>
	</div>

	{#if look.screen === 'record' && record}
		<div
			class="fixed inset-0 z-50"
			transition:fly={{ x: '100%', opacity: 1, duration: 320, easing: cubicOut }}
		>
			<RecordPage {record} />
		</div>
	{/if}

	{#if look.screen === 'settings'}
		<div
			class="fixed inset-0 z-50"
			transition:fly={{ x: '100%', opacity: 1, duration: 320, easing: cubicOut }}
		>
			<SettingsPage />
		</div>
	{/if}

	{#if look.screen === 'account'}
		<!-- Settings (#403): anyone's own, opened from the menu on their profile picture, or at the Activity Log from an
		     Admin's bell, sliding in like the Organization. -->
		<div
			class="fixed inset-0 z-50"
			transition:fly={{ x: '100%', opacity: 1, duration: 320, easing: cubicOut }}
		>
			<AccountPage />
		</div>
	{/if}

	{#if look.screen === 'workspace'}
		<div
			class="fixed inset-0 z-50"
			transition:fly={{ x: '100%', opacity: 1, duration: 320, easing: cubicOut }}
		>
			<WorkspacePhone
				panels="ring"
				surface={CANVAS}
				preview={{ ...PREVIEW, start: 'column' }}
			/>
			{#if isWide}
				<!-- A desktop project has the three views a phone has (Justin, 2026-11-16). Page: the project as it reads,
				     with no panels. Edit: the panels in their column, the report beside them, starting from the left.
				     Preview: the report alone. -->
				<div class="fixed inset-0 bg-neutral-200">
					{#if look.tab === 'page'}
						<ProjectPage
							project={look.project}
							isWide
							buttons="ghost"
						/>
					{:else if look.tab === 'edit'}
						<ReportPreview
							highlight={look.panelId}
							{...PREVIEW}
							start="spread"
							left={444}
							isLeft
						/>
					{:else}
						<ReportPreview
							{...PREVIEW}
							start="spread"
						/>
					{/if}
				</div>
				{#if look.tab === 'edit'}
					<aside
						class="fixed top-3 bottom-3 left-3 z-40 flex w-[420px] flex-col overflow-hidden {FLOAT}"
					>
						<div class="pt-4 pr-3 pb-4 pl-4">
							<ProjectBar />
						</div>
						<div class="flex-1 overflow-y-auto px-4 pb-4">
							<PanelList style="ring" />
						</div>
					</aside>
				{/if}
			{/if}
		</div>
	{/if}

	<!-- The Organization has Page and Edit on the bar too. While photos are selected (#402), the Selection bar takes
	     its place. Settings (#403) has its own way back and its own menu, so the bar steps aside there. -->
	<div
		class="transition-opacity duration-150 {isSelecting || look.screen === 'account'
			? 'pointer-events-none opacity-0'
			: ''}"
		inert={isSelecting || look.screen === 'account'}
	>
		<BarC left={barLeft()} />
	</div>
	<PhotoSelection left={barLeft()} />
	<!-- Run 14 (note 11): a desktop dashboard has no floating bar (the sidebar has the pages), so its + floats on its
	     own at the bottom right. -->
	{#if isWide && look.screen === 'dashboard'}
		<div
			class="fixed right-[max(1.5rem,env(safe-area-inset-right))] bottom-[max(1.5rem,env(safe-area-inset-bottom))] z-[55]"
			transition:scale={{ start: 0.8, duration: 160 }}
		>
			<Button
				primary
				heavy
				lg
				icon="icon-[mdi--plus]"
				label="Add"
				title="Add a Project, Customer, Team, Transport Mode or Facility"
				onclick={() => (look.adding = look.dataset)}
			/>
		</div>
	{/if}
	<AddSheet />
	{#if isSearchOpen}<SearchPopup onclose={() => (isSearchOpen = false)} />{/if}
	{#if isBellPage && !isWide}
		<div
			class="fixed inset-0 z-[70] bg-surface"
			transition:fly={{ x: 40, duration: 180, easing: cubicOut }}
		>
			<Notifications
				{notifications}
				hasBack
				onclose={(hasOpened) => {
					isBellPage = false;
					if (hasOpened) drawer = 0;
				}}
				onall={() => {
					isBellPage = false;
					drawer = 0;
					look.openAccount('activity');
				}}
			/>
		</div>
	{/if}
</div>
