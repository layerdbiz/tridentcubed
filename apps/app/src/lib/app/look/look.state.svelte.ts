// PROTOTYPE (#161): in-memory state for the look. A project opens with every panel closed (Justin's run 8 note 4).
// Every input counts toward its panel, and the panels toward the project, so the percents move as you type. The
// Transport and Facility lists are kept once, so one added from a project shows on its dashboard page. Every delete asks
// first (`confirm`, Justin 2026-10-25). Run 9: everything is kept in this browser, so a reload keeps your edits.
// Run 11 (2026-10-26 19:22): a project marked Sent remembers its state before, so Unsend puts it back; a Sent or
// Complete project is frozen (`isFrozen`); the floating bar's + adds a project, customer, team member, transport or
// facility (`adding`), and the dashboard's pages slide in from the side they sit on (`slide`). Run 12 (2026-11-07): a
// customer, team member, transport or facility opens its own screen (`record`, tabs Page and Edit), where it is edited
// or deleted; a rename follows it into every project that uses it. Run 15 (2026-11-10): the organization's own details
// and report wording are kept too (`organization`), edited on the Settings screen. Run 16 (2026-11-10, "no dummy
// data"): the Project panel is the project (an effect copies its title, subtitle, type, customer, location and team
// onto the project's row as they change, so its Page, rows and cards follow Edit); every project and record keeps
// when it was made and last changed; one `add` and one `patch` serve the + sheet and every Edit tab. Run 17: the
// places picked in location fields are kept with their coordinates (`places`), and the map pins read them.
//
// #497: of all that, the rows themselves (the projects and their panels, the lists, the organization, the places), who
// is signed in and the sync loop left for the rows state (lib/app/rows/rows.state.svelte.ts), which this is handed as it
// is made. What stays is where the User is: the screen, the open project, record, tab and panel, the sheets and the
// toasts. The four actions that change a row and the screen together (`create`, `remove`, `rename`, `removeRecord`)
// keep a step here that moves the screen and call the rows state for the row.
import { createContext, untrack, type Component } from 'svelte';
import {
	DEFAULT_CHART,
	type ChartKindType,
	type RangeType
} from '#lib/app/dashboard/dashboard.chart.js';
import {
	newPanel,
	nowIso,
	PAGES,
	STATUS,
	type ClientType,
	type DatasetType,
	type FacilityType,
	type PanelStatusType,
	type PanelType,
	type ProjectType,
	type StatusType,
	type TransportType
} from './look.data';
import { readMenuPanels, writeMenuPanels, type MenuPanelsType } from '#lib/app/menu/menu.panels.js';
import type { ActivityAboutType } from '#lib/app/activity/activity.types.js';
import type { RowsState } from '#lib/app/rows/rows.state.svelte.js';
import { contactsOf, type PageType } from './look.records';
import { Selection } from '#lib/app/photo/photo.selection.svelte.js';
import {
	emptyOf,
	hasRequired,
	sectionsOf,
	tallyOf,
	toPercent,
	type EmptyType,
	type SectionType
} from '#lib/app/panel/panel.tally.js';

export type RecordDraftType = ClientType | TeamMemberType | TransportType | FacilityType;
import type { TeamMemberType } from './look.team';

export type ScreenType = 'dashboard' | 'workspace' | 'record' | 'settings' | 'account';

/** The parts of Settings (#403) shown inside it; the rest open their own pages. */
export type AccountSectionType = 'activity' | 'notifications';
export type ViewType = 'table' | 'cards' | 'board';
// A project has Edit (its panels, once called Panels) and Preview; a record has Page (how it reads) and Edit.
export type TabType = 'page' | 'edit' | 'preview';
// A project's tabs in order; a record has Page and Edit.
export const PROJECT_TABS: TabType[] = ['page', 'edit', 'preview'];

export type MetricsType = { done: number; total: number; percent: number; status: PanelStatusType };

// The "Are you sure?" dialog: what is about to go, and what to do on yes.
export type ConfirmType = { title: string; note?: string; onyes: () => void };

// The states a project is no longer being worked on in: it opens on its Page, not on Edit (LookState.open).
const FINISHED: StatusType[] = ['Sent', 'Complete', 'Archived'];

// The inputs a panel holds, section by section (panel.tally.ts, the one place that says what counts). The Project
// panel's Contact field reads the picked customer's contacts, so the app's customers are needed to count it.
function sectionsIn(panel: PanelType, rows: RowsState) {
	const customer = panel.fields.find((field) => field.label === 'Customer')?.value ?? '';
	return sectionsOf(panel, panel.kind === 'project' ? contactsOf(rows, customer) : []);
}

// A panel's count is its sections' counts added up: every input counts once, done when it holds something. A
// panel with no input yet (no rows, no days) has one thing to do.
export function metricsOf(panel: PanelType, rows: RowsState): MetricsType {
	const metrics = metricsFrom(sectionsIn(panel, rows));
	// A panel switched off is not planned: it reads like any other panel, with nothing of its total done, 0% (#225).
	if (!panel.isEnabled) return { ...metrics, done: 0, percent: 0, status: 'Not planned' };
	return metrics;
}

/**
 * The count, percent and state of any sections' inputs (panel.tally.ts): a project's panel, or a Team member's panel and
 * their whole profile (2026-11-28), counted the one way.
 */
export function metricsFrom(sections: SectionType[]): MetricsType {
	const tally = tallyOf(sections.flatMap((section) => section.inputs.map((input) => input.value)));
	const total = Math.max(1, tally.total);
	const percent = toPercent(tally.done, total);
	const status: PanelStatusType =
		percent >= 100 ? 'Complete' : percent === 0 ? 'To do' : 'In progress';
	return { done: tally.done, total, percent, status };
}

// A project's percent: every input of its switched-on panels counts the same.
export function percentOf(panels: PanelType[], rows: RowsState) {
	const enabled = panels.filter((panel) => panel.isEnabled).map((panel) => metricsOf(panel, rows));
	const done = enabled.reduce((sum, item) => sum + item.done, 0);
	const total = enabled.reduce((sum, item) => sum + item.total, 0);
	return toPercent(done, total);
}

/** An empty input of a project's panel (#305): where it is, and what the list says, "Team Assigned, Project panel". */
export type EmptyInputType = EmptyType & { panelId: string; text: string };

// What keeps a percent under 100% (#305): the empty inputs of the switched-on panels, panel by panel, read from the
// same list as their counts (panel.tally.ts), so there is one named here for each input a count is short of.
export function emptyInputsOf(panels: PanelType[], rows: RowsState): EmptyInputType[] {
	return panels
		.filter((panel) => panel.isEnabled)
		.flatMap((panel) =>
			emptyOf(sectionsIn(panel, rows)).map((input) => ({
				...input,
				panelId: panel.id,
				text: `${input.label}, ${panel.name} panel`
			}))
		);
}

/** How far a project's work has got: its Project panel complete, and every input filled in (its 100%). */
export type WorkType = { isStarted: boolean; isDone: boolean };

// Whether a project's Project panel holds every input but the optional ones (#229; a Team Lead is team enough, #328).
function isStartedOf(panels: PanelType[], rows: RowsState) {
	const panel = panels.find((item) => item.kind === 'project');
	return panel ? hasRequired(sectionsIn(panel, rows)) : false;
}

// A project's work, from its panels. `toPercent` reads 100 only once every input is filled in, so 100% is done.
export function workOf(panels: PanelType[], rows: RowsState): WorkType {
	return { isStarted: isStartedOf(panels, rows), isDone: percentOf(panels, rows) === 100 };
}

// What moves a project's status by itself (#328, Justin 2026-11-25: "it needs to automatically change ... if it's
// at 100%, it needs to turn into a ready state"). A Draft becomes In Progress once its Project panel is complete
// (`isStarted`, Justin 2026-11-10), and a Draft or In Progress project becomes Ready once every input of its
// switched-on panels is filled in (`isDone`, its 100%). Nothing moves back: a Ready project stays Ready when it is
// edited (ADR 0006), and Review, Revision and the states after it are only ever picked by hand.
export function toFollowing(status: StatusType, { isStarted, isDone }: WorkType): StatusType {
	if (status !== 'Draft' && status !== 'In Progress') return status;
	if (isDone) return 'Ready';
	return isStarted ? 'In Progress' : status;
}

/**
 * Where a project's work stood when it was last saved, for the first time this device sees it: a Draft had not
 * started, and its saved percent says whether it was done. A status picked by hand on work that has not moved on
 * since (a project at 100% kept In Progress) is left as it is.
 */
export function toWorkBefore(project: Pick<ProjectType, 'status' | 'progress'>): WorkType {
	return { isStarted: project.status !== 'Draft', isDone: project.progress === 100 };
}

/** Whether a project's work has moved on: its Project panel newly complete, or its last input newly filled in. */
export function isMovedOn(before: WorkType, work: WorkType) {
	return (work.isStarted && !before.isStarted) || (work.isDone && !before.isDone);
}

/** A project's first stop's facility: the one it had when last seen (none when it has just opened), the one it has
 * now (empty with no stop), and that facility's city now. */
type FirstStopType = { was?: string; now: string; city: string };

/**
 * Where a project is (run 19): the city of its first stop's facility, taken when someone picks that facility or
 * changes it while the project is open; else the place it already had, also once its last stop goes. Opening a
 * project changes nothing (2026-11-26): a facility's address may have moved on since the project was saved, and
 * taking it then would save a change nobody made, under the name of whoever opened it.
 */
export function toLocation(location: string, { was, now, city }: FirstStopType) {
	return was !== undefined && now && now !== was ? city : location;
}

// Run 9 kept the projects, their panels and the lists in this browser. The database replaced that storage table by
// table: customers (#183), the team (#185), the Transport Modes, Facilities, places and organization (#184), and
// projects and their panels (#186). Nothing is kept here any more, and what an earlier version kept is cleared.
const KEEP = 'trident-v1-app';

// Sent and Complete projects can be looked at, not edited (2026-10-26 19:22); Archived ones too, as the server
// refuses them (#186).
export const FROZEN: StatusType[] = ['Sent', 'Complete', 'Archived'];

/** The colours of a percent's state and bar: a project's status (Draft, Sent) or a panel's (In progress). */
export function progressToneOf(status: StatusType | PanelStatusType) {
	if (status in STATUS) {
		const { tone, bar } = STATUS[status as StatusType];
		return { text: tone, bar };
	}
	return toneOf(status as PanelStatusType);
}

export function toneOf(status: PanelStatusType) {
	if (status === 'Complete')
		return { bar: 'bg-success', text: 'text-success', ring: 'stroke-success' };
	if (status === 'Not planned')
		return { bar: 'bg-neutral-500', text: 'text-base-400', ring: 'stroke-neutral-500' };
	return { bar: 'bg-primary', text: 'text-primary', ring: 'stroke-primary' };
}

// A Sent, Complete or Archived project is drawn all in its status colour, everything that otherwise shows progress
// (Justin, 2026-11-25, #335: "whenever I do sent, those should all turn to purple"; Complete all green, even a
// panel still in progress; Archived "the whole everything should be gray"). The other states keep the progress
// colours: green for what is complete, blue for what is under way, grey for what is to do. The colours are set
// once, on the Edit tab's project bar and panel list: the theme's blue and green are read where they are used
// (@theme inline), so every ring, icon, word and bar under them follows, open panels included.
const THEMES: Partial<Record<StatusType, string>> = {
	Sent: '[--theme-color-primary:var(--color-label-violet)] [--theme-color-success:var(--color-label-violet)]',
	Complete: '[--theme-color-primary:var(--theme-color-success)]',
	Archived:
		'[--theme-color-primary:var(--color-base-400)] [--theme-color-success:var(--color-base-400)]'
};

/** The classes that draw a whole Edit tab in its project's status colour, or none for a project still in work. */
export function themeOf(status: StatusType) {
	return THEMES[status] ?? '';
}

export class LookState {
	screen = $state<ScreenType>('dashboard');
	// The part of Settings (#403) a desktop shows beside its menu, and a phone opens on its own; none is its menu.
	accountSection = $state<AccountSectionType | ''>('');
	view = $state<ViewType>('table');
	filter = $state('All');
	dataset = $state<DatasetType>('projects');
	range = $state<RangeType>('7d');
	chart = $state<ChartKindType>(DEFAULT_CHART.projects);
	projectId = $state('');
	tab = $state<TabType>('edit');
	panelId = $state('');
	// The page of the open project's Preview a report link asked for (the QR code on a report page, #216), from 1;
	// 0 for none. The Preview opens there; opening a panel, or a project by hand, forgets it.
	pageAsked = $state(0);
	// The attachment open in the photo editor, by id, '' for none: the address keeps it, so a copied link opens the
	// editor on it (Justin, 2026-11-28).
	editingId = $state('');
	// The project whose status is being changed in the Change Status sheet, by id.
	statusFor = $state<string>();
	// The project or record whose own Activity Log is open, from its ⋮ menu's View Activity (#403), and its name.
	activityOf = $state<{ about: ActivityAboutType; name: string }>();
	// The project whose texts are being put into English in the Translate to English sheet (#360), by id.
	translateFor = $state<string>();
	// What the + is adding, or nothing while its sheet is shut.
	adding = $state<DatasetType>();
	// "Add new" in a dropdown opens that same sheet on one page (run 28): what it starts filled with, whether its
	// page chips are hidden, and who is told the name once it is added.
	addSeed: Record<string, unknown> | undefined;
	isAddLocked = $state(false);
	#afterAdd: ((name: string) => void) | undefined;
	// The project a record was opened from by a dropdown's pencil; back returns there.
	#backTo: { projectId: string; tab: TabType; panelId: string } | undefined;
	// A page opened from Settings (#403) goes back to Settings.
	#isFromAccount = false;
	navSection = $state<string>('projects');
	// The menu's panels (#212): which are open, the same in the sidebar and the phone's drawer, and remembered on
	// the device (menu.panels.ts).
	menuPanels = $state(readMenuPanels());
	// Which way the dashboard's next page slides in: 1 from the right, -1 from the left.
	slide = $state(0);
	// The record on show: which page it belongs to and its name.
	record = $state<{ page: PageType; key: string }>();
	// The first tab 0, the second 1, and in between while a finger swipes from one to the other.
	tabProgress = $state(0);
	isSaving = $state(false);
	toast = $state('');
	// Whose empty inputs the toast lists (#305): a panel's, once its percent is tapped, or the whole project's.
	emptyFor = $state<{ projectId: string; panelId?: string }>();
	// The input an entry of that list opens, until the panel showing it has put the focus on it (panel-body.svelte).
	reaching = $state<EmptyInputType>();
	// A record's own list of what is still empty, in that same toast: a Team member's Edit (record-team-edit.svelte).
	recordEmpties = $state<{
		note: string;
		items: { label: string; onclick: () => void }[];
		onclose: () => void;
	}>();
	// The Not saved sheet, opened from the red cloud.
	isSaveSheetOpen = $state(false);
	asking = $state<ConfirmType>();
	// The photos selected in one photo panel, to move, describe or delete together (#402).
	readonly selection = new Selection();
	// The rows state (#497): the copy the open project, its panels and its percent are read from. It is handed in when
	// the look state is made, so what reads it is worked out in a function, once the look state exists.
	#rows: RowsState;
	project = $derived.by(
		() =>
			this.#rows.projects.find((project) => project.id === this.projectId) ?? this.#rows.projects[0]
	);
	panels = $derived.by(() => this.#rows.workspaces[this.projectId] ?? []);
	overall = $derived.by(() => percentOf(this.panels, this.#rows));
	isFrozen = $derived(FROZEN.includes(this.project?.status));
	// How far the open project's work has got, for its status (`toFollowing`). Two yes-or-no answers, so the step
	// below runs again only when one of them changes.
	#isStarted = $derived.by(() => isStartedOf(this.panels, this.#rows));
	#isDone = $derived(this.overall === 100);

	#saveTimer: ReturnType<typeof setTimeout> | undefined;
	// Each project's first stop's facility as it was last seen here, for `toLocation`; not state, as nothing draws it.
	#firstFacilities = new Map<string, string>();
	#toastTimer: ReturnType<typeof setTimeout> | undefined;

	// Everything comes from the server, into the rows state this is handed: the lists at start, a project's panels as
	// it opens (#186).
	constructor(rows: RowsState) {
		this.#rows = rows;
		try {
			localStorage.removeItem(KEEP);
		} catch {
			// No storage here (a private window, a test): nothing to clear.
		}
		// The Project panel is the project: its row follows the panel as it is typed in.
		$effect(() => this.#syncProject());
		// Its status follows its work (#328) whatever filled the last input in: a keystroke, a pick that lands a
		// moment later, a photo whose upload finishes after its project was left, or a project opened whose work
		// moved on since it was saved. It moves only when the work does (`isMovedOn`), and reads the status
		// untracked, so one picked by hand stays until the work moves on again.
		$effect(() => {
			const work = { isStarted: this.#isStarted, isDone: this.#isDone };
			const id = this.projectId;
			if (!this.#rows.isLoaded(id)) return;
			untrack(() => this.#onWork(id, work));
		});
	}

	// Opens or shuts one of the menu's panels, and keeps that on the device (#212).
	toggleMenuPanel(panel: keyof MenuPanelsType) {
		this.menuPanels[panel] = !this.menuPanels[panel];
		writeMenuPanels(this.menuPanels);
	}

	// A count card picks what the list shows and what the chart counts; the chart picked stays for every page (run
	// 22). The view (list, cards or board) stays as it is: every page has all three since run 12.
	pick(dataset: DatasetType) {
		this.slide = Math.sign(PAGES.indexOf(dataset) - PAGES.indexOf(this.dataset));
		this.navSection = dataset;
		this.dataset = dataset;
		this.filter = 'All';
	}

	/** Whether photos are being selected where the Selection bar shows: a project's Edit tab (#402). */
	get isSelecting() {
		// A selection outside a project's panels (an Email Signature's) is on wherever its photo panel is.
		if (this.selection.source) return this.selection.isOn;
		return this.selection.isOn && this.screen === 'workspace' && this.tab === 'edit';
	}

	// The page of what is open, never the list last visited (Justin, 2026-11-16: his own Team page, opened from his
	// picture while on Projects, said Projects). A project belongs to Projects and a record to its own page. The
	// dashboard and the Organization, which is none of the five pages, give the list on show or last on show.
	get place(): DatasetType {
		if (this.screen === 'workspace') return 'projects';
		if (this.screen === 'record' && this.record) return this.record.page;
		return this.dataset;
	}

	// Unless asked for a tab, a project still being worked on opens on Edit, where its panels are, and one that is
	// Sent, Complete or Archived on its Page (Justin, 2026-11-16: the Page of an unfinished project is not the
	// place to land). Every other kind of record opens on its Page.
	open(id: string, tab?: TabType) {
		if (this.screen === 'workspace') this.#keepProject();
		const status = this.#rows.projects.find((project) => project.id === id)?.status;
		const first = tab ?? (status && FINISHED.includes(status) ? 'page' : 'edit');
		this.projectId = id;
		this.panelId = '';
		this.pageAsked = 0;
		this.editingId = '';
		this.tab = first;
		this.tabProgress = PROJECT_TABS.indexOf(first);
		this.screen = 'workspace';
	}

	// Translate to English (#360): the project opens, if it is not open already, and the sheet shows once its panels
	// have loaded.
	translate(id: string) {
		if (this.screen !== 'workspace' || this.projectId !== id) this.open(id);
		this.translateFor = id;
	}

	addFor(page: PageType, seed: Record<string, unknown>, done: (name: string) => void) {
		this.addSeed = seed;
		this.#afterAdd = done;
		this.isAddLocked = true;
		this.adding = page;
	}

	// The + sheet has added `name`: true when a dropdown was waiting for it, which then picks it.
	finishAdd(name: string) {
		const done = this.#afterAdd;
		this.endAdd();
		done?.(name);
		return Boolean(done);
	}

	endAdd() {
		this.adding = undefined;
		this.addSeed = undefined;
		this.#afterAdd = undefined;
		this.isAddLocked = false;
	}

	// A dropdown's pencil: the record opens on Edit, and back returns to the project and panel it was opened from.
	editRecord(page: PageType, key: string) {
		if (this.screen === 'workspace')
			this.#backTo = { projectId: this.projectId, tab: this.tab, panelId: this.panelId };
		this.openRecord(page, key, 'edit');
	}

	openRecord(page: PageType, key: string, tab: TabType = 'page') {
		if (this.screen === 'workspace') this.#keepProject();
		this.record = { page, key };
		this.screen = 'record';
		const tabs = this.recordTabs;
		this.tab = tabs.includes(tab) ? tab : 'page';
		this.tabProgress = tabs.indexOf(this.tab);
	}

	// Settings: the organization's details and report wording (run 15).
	openSettings() {
		if (this.screen === 'workspace') this.#keepProject();
		this.tab = 'page';
		this.tabProgress = 0;
		this.screen = 'settings';
	}

	// The Activity Log (#306), from the menu on the profile picture: Settings at its Activity Log, the one full page
	// every Activity Log link opens (Justin, 2026-11-28); an Admin's is everyone's, anyone else's only what they are
	// privy to (#403).
	openActivity() {
		this.openAccount('activity');
	}

	// Email Signature (#354): one's own, on one's Team page, at its Preview (Justin, 2026-11-28: "I want to include
	// the email signature into the main edit page of the team member").
	openSignature() {
		const me = this.#rows.me;
		if (!me) return this.say('Your Team record is not here yet');
		this.openRecord('team', me.name, 'preview');
	}

	/**
	 * Whether the record open is a Team member whose Email Signature the signed-in person may see (#354): their own,
	 * or anyone's for an Admin, as the server allows. Its page then has a Preview, the signature.
	 */
	get isSignatureOpen() {
		if (this.screen !== 'record' || this.record?.page !== 'team') return false;
		const member = this.#rows.members.find((each) => each.name === this.record?.key);
		return Boolean(member?.id && (this.#rows.isAdmin || member.id === this.#rows.me?.id));
	}

	/** The open record's tabs: Page and Edit, and a Team member's Preview of their Email Signature (#354). */
	get recordTabs(): TabType[] {
		return this.isSignatureOpen ? PROJECT_TABS : ['page', 'edit'];
	}

	// Settings (#403; Justin, 2026-11-27): everything that is the person's own, opened from the menu on their picture
	// or the Notifications' Activity Log link, at one of its parts or at its menu.
	openAccount(section: AccountSectionType | '' = '') {
		if (this.screen === 'workspace') this.#keepProject();
		this.#isFromAccount = false;
		this.tab = 'page';
		this.tabProgress = 0;
		this.accountSection = section;
		this.screen = 'account';
	}

	// A page Settings opens (Profile, Organization, Activity Log, Email Signature), whose back comes back to Settings.
	openFromAccount(open: () => void) {
		open();
		if (this.screen !== 'account' && this.screen !== 'dashboard') this.#isFromAccount = true;
	}

	home() {
		if (this.#isFromAccount) {
			this.#isFromAccount = false;
			if (this.screen !== 'workspace' && this.screen !== 'dashboard') {
				this.screen = 'account';
				return;
			}
		}
		const back = this.#backTo;
		this.#backTo = undefined;
		if (this.screen === 'record' && back) {
			this.open(back.projectId, back.tab);
			this.panelId = back.panelId;
			return;
		}
		if (this.screen === 'workspace') this.#keepProject();
		this.screen = 'dashboard';
		this.navSection = this.dataset;
	}

	// Leaving a project writes back what the dashboard lists: its progress and its trip's transports and facilities.
	#keepProject() {
		const trip = this.#rows.workspaces[this.projectId]?.find((panel) => panel.kind === 'transport');
		if (!trip || FROZEN.includes(this.project.status)) return;
		this.project.progress = this.overall;
		this.project.stops = trip.stops
			.filter((stop) => stop.name || stop.facility)
			.map((stop) => ({
				point: stop.point || 'Stop',
				transport: stop.name,
				facility: stop.facility
			}));
	}

	// What the Project panel holds, copied onto the project's row: the one place its Page, rows, cards, map pin and
	// number read from.
	#syncProject() {
		const panel = this.panels.find((item) => item.kind === 'project');
		const project = this.project;
		if (!panel || !project || FROZEN.includes(project.status)) return;
		const value = (label: string) =>
			panel.fields.find((field) => field.label === label)?.value ?? '';
		// Where the project is: the city of its first stop's facility, once it is picked or changed (`toLocation`).
		const first =
			this.panels.find((item) => item.kind === 'transport')?.stops.find((stop) => stop.facility)
				?.facility ?? '';
		const location = toLocation(project.location, {
			was: this.#firstFacilities.get(project.id),
			now: first,
			city: this.#rows.facilities.find((facility) => facility.name === first)?.city ?? ''
		});
		this.#firstFacilities.set(project.id, first);
		const next = {
			title: value('Title').trim() || 'Untitled project',
			subtitle: value('Subtitle'),
			type: value('Project Type'),
			client: value('Customer'),
			location
		};
		for (const [key, text] of Object.entries(next) as [keyof typeof next, string][])
			if (project[key] !== text) project[key] = text;
		const team = [panel.owner, ...panel.assigned].filter(Boolean);
		if (team.join('|') !== project.team.join('|')) project.team = team;
		// Its number's two typed parts and the customer's own number for the job (#217).
		if (panel.day && project.day !== panel.day) project.day = panel.day;
		if (project.job !== panel.job) project.job = panel.job;
		const reference = panel.customerReference?.trim() ?? '';
		if ((project.customerReference ?? '') !== reference) project.customerReference = reference;
	}

	// A new project, from the Project panel the + sheet filled in: the rows state makes it, and it opens on Edit.
	create(draft: PanelType) {
		this.adding = undefined;
		const id = this.#rows.createProject(draft);
		this.open(id, 'edit');
		this.#rows.advance(id);
	}

	// Deleting a project (the rows state says whether it went): the screen that showed it goes back.
	remove(id: string) {
		if (!this.#rows.removeProject(id)) return;
		if (this.screen === 'workspace' && this.projectId === id) this.home();
	}

	/**
	 * The server no longer has these projects (someone moved them to the Trash): if one of them is the project open,
	 * the User is told and its screen goes back. The app's layout hands this to the rows state (`onlose`).
	 */
	lose(projects: ProjectType[]) {
		const open = projects.find((project) => project.id === this.projectId);
		if (!open || this.screen !== 'workspace') return;
		this.say(`"${open.title}" was moved to the Trash by someone else`);
		this.home();
	}

	// Every delete asks first; Cancel keeps the thing.
	confirm(ask: ConfirmType) {
		this.asking = ask;
	}

	// Called by every input, so the "Saved" badge shows auto-save at work. The status follows in the effect above.
	saved() {
		this.project.updated = nowIso();
		this.flash();
	}

	// The work each project had when this device last looked (`toWorkBefore` until it has).
	#seen = new Map<string, WorkType>();

	// The open project's status follows its work as it moves on (the effect above; the rows state moves it, `follow`).
	#onWork(id: string, work: WorkType) {
		const project = this.#rows.projects.find((item) => item.id === id);
		if (!project) return;
		const before = this.#seen.get(id) ?? toWorkBefore(project);
		this.#seen.set(id, work);
		if (isMovedOn(before, work)) this.#rows.follow(id, work);
	}

	flash() {
		this.isSaving = true;
		clearTimeout(this.#saveTimer);
		this.#saveTimer = setTimeout(() => (this.isSaving = false), 700);
	}

	say(message: string) {
		this.toast = message;
		clearTimeout(this.#toastTimer);
		this.#toastTimer = setTimeout(() => (this.toast = ''), 2600);
	}

	// What keeps a percent under 100% (#305): a tap on a panel's percent lists that panel's empty inputs, a tap on the
	// project's percent the whole project's. The list stays until it is closed or nothing is left in it: it is read
	// anew as inputs are filled in, and only while that project is the one open.
	// One panel by its id, or every panel when none is named: whose empty inputs a percent lists.
	#panelsOf(panelId?: string) {
		return panelId ? this.panels.filter((panel) => panel.id === panelId) : this.panels;
	}

	showEmpty(panelId?: string) {
		const panels = this.#panelsOf(panelId);
		if (!emptyInputsOf(panels, this.#rows).length) {
			this.emptyFor = undefined;
			return this.say(`Everything${panelId ? ` in ${panels[0]?.name}` : ''} is filled in`);
		}
		this.emptyFor = { projectId: this.projectId, panelId };
	}

	closeEmpty() {
		this.emptyFor = undefined;
	}

	get empties(): EmptyInputType[] {
		const asked = this.emptyFor;
		if (!asked || this.screen !== 'workspace' || asked.projectId !== this.projectId) return [];
		return emptyInputsOf(this.#panelsOf(asked.panelId), this.#rows);
	}

	// An entry of that list opens its input: the Edit tab, the input's panel, and the input to put the focus on.
	openInput(input: EmptyInputType) {
		this.tab = 'edit';
		this.panelId = input.panelId;
		this.reaching = input;
	}

	// A record's new name (the rows state says whether it took it): the screen showing that record follows.
	rename(page: PageType, from: string, to: string) {
		if (!this.#rows.rename(page, from, to)) return false;
		if (this.record?.page === page && this.record.key === from)
			this.record = { page, key: to.trim() };
		return true;
	}

	// Deleting a record asks first (the caller's confirm): the screen that showed it goes back.
	removeRecord(page: PageType, key: string) {
		this.#rows.removeRecord(page, key);
		if (this.screen === 'record' && this.record?.key === key) this.home();
	}

	addPanel() {
		const count = this.panels.filter((panel) => panel.control === 'remove').length + 1;
		const panel = newPanel(count);
		this.panels.push(panel);
		this.panelId = panel.id;
		this.saved();
	}

	removePanel(id: string) {
		const index = this.panels.findIndex((panel) => panel.id === id);
		const [removed] = this.panels.splice(index, 1);
		this.say(`${removed.name} removed`);
		this.saved();
	}

	// Only the photo panels move, and only among themselves, as in the app prototype.
	movePanel(from: number, to: number) {
		if (this.isFrozen || !this.panels[from]?.isDraggable || !this.panels[to]?.isDraggable)
			return false;
		const [panel] = this.panels.splice(from, 1);
		this.panels.splice(to, 0, panel);
		this.saved();
	}
}

/**
 * The one look state of the signed-in app (#460): `routes/(app)/+layout.svelte` makes it and sets it, and every piece
 * inside reads it with `getLook()`; none is handed it. A piece drawn outside that layout has none, and says so.
 */
export const [getLook, setLook] = createContext<LookState>();

/**
 * A piece with a look state set around it, as the app's layout sets it: what a test draws (Svelte docs, "Mounting
 * components with context"). `make` runs as the piece starts, so it may make a real look state, whose effects need a
 * component around them.
 */
export function withLook<Props extends Record<string, unknown>>(
	piece: Component<Props>,
	make: () => LookState
): Component<Props> {
	return function Wrapper(internals, props) {
		setLook(make());
		return piece(internals, props);
	};
}
