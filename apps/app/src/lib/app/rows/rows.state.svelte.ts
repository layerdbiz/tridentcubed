// The rows state (#497; spec #496, "Give every screen its own address"): the one copy of the organization's rows
// that every screen reads and edits in place, who is signed in, and the sync loop that sends what changed (glossary
// "How the app saves"). It left the look state, which keeps only where the User is. `routes/(app)/+layout.svelte`
// makes it once, from the lists (`fetchLists`) and who is signed in (`fetchSelf`), and every piece inside reads it with
// `getRows()`; a project's own rows join it as the project opens (`fetchProject`, the sync loop's `merge`).
//
// The copy is in the screens' shape (a project with its panels, a record by its name); the mapper turns it into rows
// and rows back into it (lib/app/look/mapper). The server and the screen come in from outside: the save command and the
// lists query (`send`, `fetch`), the note a change shows the User (`say`), and the word that a project is gone from the
// server (`onlose`), so a test hands it plain functions.
import { createContext, type Component } from 'svelte';
import {
	clientOf as clientOfName,
	createPanels,
	DATASETS,
	forgetCustomer,
	nowIso,
	registerCustomer,
	registerPerson,
	type ClientType,
	type FacilityType,
	type PanelType,
	type ProjectType,
	type StatusType,
	type TransportType
} from '#lib/app/look/look.data.js';
import { knowPlaces } from '#lib/app/look/look.location.js';
import type { PageType } from '#lib/app/look/look.records.js';
import type { SeenType } from '#lib/app/look/look.seen.js';
import {
	percentOf,
	toFollowing,
	workOf,
	type RecordDraftType,
	type WorkType
} from '#lib/app/look/look.state.svelte.js';
import type { TeamMemberType } from '#lib/app/look/look.team.js';
import { takeReads, takeRows, toLookRows } from '#lib/app/look/mapper/look.mapper.js';
import type { MapPlaceType } from '#lib/app/map/map.data.js';
import type { MenuPinType } from '#lib/app/menu/menu.pins.js';
import { ORGANIZATION, type OrganizationType } from '#lib/app/start/organization.js';
import type { BatchType, RowType, SavedRowType, SaveResultType } from './rows.schema';
import { SyncLoop } from './rows.sync.svelte';
import { toStableId } from './rows.utils';

/** Who is signed in, as the server says it (`fetchSelf`): their User id, their membership's role, the Super admin. */
export type RowsSelfType = {
	userId: string;
	role?: TeamMemberType['role'] | null;
	isSuperAdmin: boolean;
};

/** What the rows state asks of the server and of the screen. */
export type RowsOptionsType = {
	/** The save command. */
	send?: (batch: BatchType) => Promise<SaveResultType>;
	/** The lists query, asked again. */
	fetch?: () => Promise<SavedRowType[]>;
	/** A short note for the User: "KOGA added to Customers". */
	say?: (message: string) => void;
	/** The projects the server no longer has (someone moved them to the Trash), as its rows are taken in. */
	onlose?: (projects: ProjectType[]) => void;
	/** How long after the last change a batch goes. */
	delay?: number;
};

// A rows state made with no server (a test of what the copy holds) saves nothing and loads nothing.
async function sendNowhere(): Promise<SaveResultType> {
	throw new Error('This rows state was made without a save command');
}

async function fetchNothing(): Promise<SavedRowType[]> {
	return [];
}

export class RowsState {
	projects = $state<ProjectType[]>([]);
	// Each loaded project's panels, by project id.
	workspaces = $state<Record<string, PanelType[]>>({});
	transports = $state<TransportType[]>([]);
	facilities = $state<FacilityType[]>([]);
	// The customers' names, in the order the lists show them (#183: the server's rows, through look.mapper.ts).
	customers = $state<string[]>([]);
	// Every customer in `customers`, whole: its id, details and contacts.
	added = $state<ClientType[]>([]);
	// Records in the Trash: out of the lists, but a project that used one still shows its name (#183).
	trashed: {
		customers: ClientType[];
		team: TeamMemberType[];
		transports: TransportType[];
		facilities: FacilityType[];
	} = { customers: [], team: [], transports: [], facilities: [] };
	// The Team records (#185: the server's rows, through look.mapper.ts).
	members = $state<TeamMemberType[]>([]);
	// Who is signed in (#185): their User id and their membership's role, from the server (`start`). Their Team record
	// is `me`; a new project's Team Lead is them.
	userId = $state('');
	role = $state<TeamMemberType['role'] | ''>('');
	isSuperAdmin = $state(false);
	me = $derived(this.members.find((member) => member.userId && member.userId === this.userId));
	// Only an Admin changes a Team role (the server refuses it from anyone else).
	isAdmin = $derived(this.isSuperAdmin || this.role === 'admin');
	// An Admin or a Manager changes the organization: its details, disclaimer and sign-off (#303). Team reads it.
	isOrganizationEditable = $derived(this.isAdmin || this.role === 'manager');
	organization = $state<OrganizationType>(structuredClone(ORGANIZATION));
	// Every place a location field has been given, with where it is: looked up once, then read from here. The
	// server's rows since #184 (the seed's starting places, then every one a member picked).
	places = $state<MapPlaceType[]>([]);
	// The Help text of every input by its key (#299), from the server's `help_text` rows. The app holds none of its own:
	// an input whose key has no row shows no ?.
	help = $state.raw<Record<string, string>>({});
	// The signed-in person's own pins (#346, menu.pins.ts), newest first: the menu's Pinned list.
	pins = $state<MenuPinType[]>([]);
	// What the signed-in person has seen (#403, look.seen.ts): the bell's lines they opened, and when they last opened the
	// Activity Log.
	seen = $state<SeenType[]>([]);
	// Each project's row, Team Assigned rows and trip's stops (#188) as the server last gave them (#186, look.mapper.ts):
	// what a project whose panels have not loaded saves as, since only its status and percent change from the lists.
	fromServer: Record<
		string,
		{ values: Record<string, unknown>; team: RowType[]; stops: RowType[] }
	> = {};
	// The row ids of the Team Assigned, by project and Team record (look.mapper.ts).
	teamRowIds = new Map<string, string>();
	// The J count the server last gave each project (look.mapper.ts, #217): how a new one from the server is told from
	// one someone typed while a save was on its way.
	serverJobs = new Map<string, number>();

	/**
	 * The sync loop of this copy, and what the header's cloud shows (`state`, `reason`, `retry`). The piece that keeps
	 * the app going tells it of each change (`notice`) and takes a project's rows in through it (`merge`).
	 */
	readonly sync: SyncLoop;

	#options: RowsOptionsType;

	constructor(options: RowsOptionsType = {}) {
		this.#options = options;
		this.sync = new SyncLoop({
			read: () => toLookRows(this),
			take: (rows) => this.#take(rows),
			takeReads: (reads) => takeReads(this, reads),
			send: options.send ?? sendNowhere,
			fetch: options.fetch ?? fetchNothing,
			delay: options.delay
		});
	}

	/**
	 * Starts the copy from the server: who is signed in first, so their own Team record is known as the lists are taken
	 * in, then the lists. What the screens then show is what the server has, so nothing waits to be sent.
	 */
	start(lists: SavedRowType[], self: RowsSelfType) {
		this.userId = self.userId;
		this.role = self.role ?? '';
		this.isSuperAdmin = self.isSuperAdmin;
		this.sync.load(lists);
	}

	// The mapper writes the server's lists into the copy; the screen is told of the projects that left with them.
	#take(rows: SavedRowType[]) {
		const lost = takeRows(this, rows);
		if (lost.length) this.#options.onlose?.(lost);
	}

	#say(message: string) {
		this.#options.say?.(message);
	}

	// Whether a project's panels have loaded (shell-app.svelte loads them as it opens).
	isLoaded(id: string) {
		return Boolean(this.workspaces[id]);
	}

	// Who may delete a project (the server refuses the rest): an Admin any, anyone else their own Draft.
	canDelete(project: ProjectType) {
		return this.isAdmin || (project.status === 'Draft' && project.createdBy === this.userId);
	}

	// A project's percent is always worked out from its panels as they are now (run 18: a new project used to show
	// 0% in the lists until it had been opened and left).
	progressOf(project: ProjectType) {
		const panels = this.workspaces[project.id];
		return panels ? percentOf(panels, this) : project.progress;
	}

	// The saved place a location's words name, whatever their capitals.
	placeOf(name: string) {
		const text = name.trim().toLowerCase();
		return text ? this.places.find((place) => place.name.toLowerCase() === text) : undefined;
	}

	/** The Help text of the input `key` names (`project.title`), or nothing, which shows no ?. */
	helpOf(key: string) {
		return this.help[key] ?? '';
	}

	// A suggestion picked in a location field joins the saved places, once, for every member (#184). Its id is worked
	// out from its name, so two members picking the same new place save one row.
	keepPlace(place: MapPlaceType) {
		if (this.placeOf(place.name)) return;
		const id = toStableId(this.organization.id ?? '', 'place', place.name.trim().toLowerCase());
		this.places.push({ ...place, id, created: nowIso() });
		knowPlaces([place]);
	}

	// The organization's new name follows it into every project's Organization drop-down.
	nameOrganization(name: string) {
		const before = this.organization.name;
		this.organization.name = name;
		for (const panels of Object.values(this.workspaces))
			for (const panel of panels)
				for (const field of panel.fields)
					if (field.label === 'Organization') {
						if (field.value === before) field.value = name;
						field.options = field.options?.map((option) => (option === before ? name : option));
					}
	}

	/**
	 * A new project, from the Project panel the + sheet filled in: that panel becomes the project's own. Gives the new
	 * project's id; the screen opens it (`LookState.create`).
	 */
	createProject(draft: PanelType) {
		const id = crypto.randomUUID();
		const now = nowIso();
		const value = (label: string) =>
			draft.fields.find((field) => field.label === label)?.value ?? '';
		this.projects.unshift({
			id,
			title: value('Title').trim() || 'Untitled project',
			subtitle: value('Subtitle'),
			type: value('Project Type'),
			client: value('Customer'),
			stops: [],
			location: value('Location'),
			created: now,
			updated: now,
			status: 'Draft',
			team: [draft.owner, ...draft.assigned].filter(Boolean),
			progress: 0,
			day: draft.day || now.slice(0, 10),
			job: draft.job,
			customerReference: draft.customerReference?.trim() ?? '',
			createdBy: this.userId || undefined
		});
		this.workspaces[id] = createPanels(this.projects[0]).map((panel) =>
			panel.kind === 'project'
				? { ...($state.snapshot(draft) as PanelType), id: panel.id, key: 'project' }
				: panel
		);
		return id;
	}

	/**
	 * Deleting a project sends it and everything in it to the Trash (#186). Only an Admin deletes a project that is
	 * not their own Draft; the server refuses it too. Says whether it went.
	 */
	removeProject(id: string) {
		const index = this.projects.findIndex((project) => project.id === id);
		if (index < 0) return false;
		if (!this.canDelete(this.projects[index])) {
			this.#say('Only an Admin can delete a project that is not your own Draft');
			return false;
		}
		const [removed] = this.projects.splice(index, 1);
		delete this.workspaces[id];
		this.#say(`"${removed.title}" moved to Trash`);
		return true;
	}

	// Mark sent remembers the state before, and Unsend goes back to it.
	markSent(project: ProjectType) {
		if (project.status === 'Archived' && !this.isAdmin)
			return this.#say('Only an Admin can archive a project or bring it back');
		if (project.status !== 'Sent') project.before = project.status;
		project.status = 'Sent';
		project.updated = nowIso();
		this.#say(`"${project.title}" marked sent. It can't be edited now.`);
	}

	unsend(project: ProjectType) {
		project.status = project.before && project.before !== 'Sent' ? project.before : 'Review';
		project.before = undefined;
		project.updated = nowIso();
		this.#say(`"${project.title}" is back to ${project.status}`);
	}

	// Any status, picked by hand in the Change Status sheet or a ⋮ shortcut. Sent keeps what it was before, so
	// Unsend can go back.
	setStatus(project: ProjectType, status: StatusType) {
		if (project.status === status) return;
		if ((status === 'Archived' || project.status === 'Archived') && !this.isAdmin)
			return this.#say('Only an Admin can archive a project or bring it back');
		if (status === 'Sent') return this.markSent(project);
		project.before = undefined;
		project.status = status;
		project.updated = nowIso();
		this.#say(`"${project.title}" is now ${status}`);
	}

	// Moves a project's status on as far as its work has got (`toFollowing`): In Progress once its Project panel is
	// complete, Ready once every input of its switched-on panels is filled in. The look state does this for the open
	// project as its work moves on (`follow`); a project just made does it at once.
	advance(id: string) {
		const panels = this.workspaces[id];
		if (panels) this.follow(id, workOf(panels, this));
	}

	/** Moves a project's status on to where `work` has got, and says so; nothing moves back. */
	follow(id: string, work: WorkType) {
		const project = this.projects.find((item) => item.id === id);
		if (!project) return;
		const status = toFollowing(project.status, work);
		if (status === project.status) return;
		project.status = status;
		this.#say(`"${project.title}" is now ${status}`);
	}

	// Is that name taken on its page? Records are known by their name.
	has(page: PageType, name: string) {
		return this.#namesOf(page).includes(name);
	}

	// Is that name taken on its page by another record, whatever its capitals? Two records on a page never share a
	// name (spec #179 story 47); the server refuses it too.
	isTaken(page: PageType, name: string, except = '') {
		const text = name.trim().toLowerCase();
		return this.#namesOf(page).some(
			(each) => each !== except && each.trim().toLowerCase() === text
		);
	}

	#namesOf(page: PageType) {
		return page === 'customers'
			? this.customers
			: page === 'team'
				? this.members.map((member) => member.name)
				: page === 'transport'
					? this.transports.map((transport) => transport.name)
					: this.facilities.map((facility) => facility.name);
	}

	// One way in for a new customer, team, transport mode or facility (run 16): the + sheet and the panels' "Add new"
	// both hand over a filled-in draft (look.data.ts draftOf). It is stamped with now and joins its page's list.
	add(page: PageType, draft: RecordDraftType) {
		const name = draft.name.trim();
		if (!name) return false;
		if (this.isTaken(page, name)) {
			this.#say(`${name} is already there`);
			return false;
		}
		const now = nowIso();
		const item = { ...$state.snapshot(draft), name, created: now, updated: now };
		if (page === 'customers') {
			const customer = item as ClientType;
			this.added.push(
				registerCustomer({
					...customer,
					id: customer.id ?? crypto.randomUUID(),
					code: customer.code || clientOfName(name).code
				})
			);
			this.customers.push(name);
		} else if (page === 'team') {
			const member = { ...(item as TeamMemberType) };
			member.id ??= crypto.randomUUID();
			delete member.userId;
			this.members.push(member);
			registerPerson(member);
		} else if (page === 'transport') {
			const transport = item as TransportType;
			this.transports.push({ ...transport, id: transport.id ?? crypto.randomUUID() });
		} else {
			const facility = item as FacilityType;
			this.facilities.push({ ...facility, id: facility.id ?? crypto.randomUUID() });
		}
		this.#say(`${name} added to ${DATASETS[page].label}`);
		return true;
	}

	// One way to change a record from its Edit tab: the change is kept, stamped, and shows wherever the record does.
	patch(page: PageType, key: string, change: Record<string, unknown>) {
		const stamped = { ...change, updated: nowIso() };
		if (page === 'customers') return this.setCustomer(key, stamped as Partial<ClientType>);
		const item =
			page === 'team'
				? this.members.find((member) => member.name === key)
				: page === 'transport'
					? this.transports.find((transport) => transport.name === key)
					: this.facilities.find((facility) => facility.name === key);
		if (!item) return;
		Object.assign(item, stamped);
		if (page === 'team') registerPerson(item as TeamMemberType);
	}

	// A customer's types or city, edited on its page: kept here with the rest of its card.
	setCustomer(name: string, patch: Partial<ClientType>) {
		const index = this.added.findIndex((customer) => customer.name === name);
		const before = this.added[index] ?? clientOfName(name);
		const after = registerCustomer({ id: crypto.randomUUID(), ...before, ...patch });
		if (index < 0) this.added.push(after);
		else this.added[index] = after;
	}

	/**
	 * A new name follows the record into every project, panel and drop-down that uses it. Says whether it was renamed;
	 * the screen showing that record follows (`LookState.rename`).
	 */
	rename(page: PageType, from: string, to: string) {
		const name = to.trim();
		if (!name || name === from) return false;
		if (this.isTaken(page, name, from)) {
			this.#say(`${name} is already there`);
			return false;
		}
		const swap = (value: string) => (value === from ? name : value);
		if (page === 'customers') {
			this.customers = this.customers.map(swap);
			this.setCustomer(from, { name });
			forgetCustomer(from);
			this.added = this.added.filter((customer) => customer.name !== from);
			for (const project of this.projects) project.client = swap(project.client);
		}
		if (page === 'team') {
			const member = this.members.find((item) => item.name === from);
			if (member) {
				member.name = name;
				registerPerson(member);
			}
			for (const project of this.projects) project.team = project.team.map(swap);
		}
		for (const project of this.projects)
			project.stops = project.stops.map((stop) => ({
				...stop,
				transport: page === 'transport' ? swap(stop.transport) : stop.transport,
				facility: page === 'facilities' ? swap(stop.facility) : stop.facility
			}));
		if (page === 'transport') {
			const transport = this.transports.find((item) => item.name === from);
			if (transport) transport.name = name;
		}
		if (page === 'facilities') {
			const facility = this.facilities.find((item) => item.name === from);
			if (facility) facility.name = name;
		}
		for (const panels of Object.values(this.workspaces))
			for (const panel of panels) {
				if (page === 'team') {
					panel.owner = swap(panel.owner);
					panel.assigned = panel.assigned.map(swap);
				}
				if (page === 'customers')
					for (const field of panel.fields)
						if (field.label === 'Customer') {
							field.value = swap(field.value);
							field.options = field.options?.map(swap);
						}
				for (const stop of panel.stops) {
					if (page === 'transport') stop.name = swap(stop.name);
					if (page === 'facilities') stop.facility = swap(stop.facility);
				}
			}
		this.patch(page, name, {});
		return true;
	}

	// Deleting a record asks first (the caller's confirm); its projects keep the name they had.
	removeRecord(page: PageType, key: string) {
		if (page === 'customers') {
			const gone = this.added.find((customer) => customer.name === key);
			this.customers = this.customers.filter((name) => name !== key);
			this.added = this.added.filter((customer) => customer.name !== key);
			if (gone) this.trashed.customers.push(gone);
			forgetCustomer(key);
		}
		if (page === 'team') {
			const gone = this.members.find((member) => member.name === key);
			this.members = this.members.filter((member) => member.name !== key);
			if (gone) this.trashed.team.push(gone);
		}
		if (page === 'transport') {
			const gone = this.transports.find((transport) => transport.name === key);
			this.transports = this.transports.filter((transport) => transport.name !== key);
			if (gone) this.trashed.transports.push(gone);
		}
		if (page === 'facilities') {
			const gone = this.facilities.find((facility) => facility.name === key);
			this.facilities = this.facilities.filter((facility) => facility.name !== key);
			if (gone) this.trashed.facilities.push(gone);
		}
		this.#say(`${key} moved to Trash`);
	}
}

/**
 * The one rows state of the signed-in app (#497): `routes/(app)/+layout.svelte` makes it and sets it, and every piece
 * inside reads it with `getRows()`; none is handed it. A piece drawn outside that layout has none, and says so.
 */
export const [getRows, setRows] = createContext<RowsState>();

/**
 * A piece with a rows state set around it, as the app's layout sets it: what a test draws (Svelte docs, "Mounting
 * components with context"). A piece that reads the look state too is wrapped twice:
 * `withRows(withLook(Piece, () => look), () => rows)`.
 */
export function withRows<Props extends Record<string, unknown>>(
	piece: Component<Props>,
	make: () => RowsState
): Component<Props> {
	return function Wrapper(internals, props) {
		setRows(make());
		return piece(internals, props);
	};
}
