// PROTOTYPE (#161) run 12: what the dashboard's pages list, built one way for all five (Justin's run 12 notes 6, 7,
// 10 and 11, from the Trident team's meeting). Projects are projects; customers, team members, transports and
// facilities are records. Every page sorts by one set of labels, in a fixed order: a project's state, a customer's
// types, a team member's labels, a transport's type and a facility's kind. Those labels are the board's columns, the
// filter's options and the pie's slices, in the same colours, and every one shows even when nothing has it yet. A
// record with no label sits under Other. Every count (the cards, the chart, the list) comes from `countOf`, so the
// numbers agree everywhere (note 13).
import {
	agoOf,
	clientOf,
	facilitiesOf,
	lookPersonOf,
	FACILITY_ICONS,
	MODE_ICONS,
	PAGE_ICONS,
	STATUS,
	transportsOf,
	type ClientType,
	type DatasetType,
	type ProjectType,
	type RecentType,
	type StatusType
} from './look.data';
import { whereOf } from './look.location';
import type { LookState } from './look.state.svelte';
import type { RowsState } from '#lib/app/rows/rows.state.svelte.js';
import { labelsOf as labelsOfMember, SEEDED, type TeamMemberType } from './look.team';

export type PageType = Exclude<DatasetType, 'projects'>;

// Full class strings so Tailwind finds them; `text` colours gradient stops through currentColor.
export type ToneType = { stroke: string; fill: string; text: string; bg: string };

const TONES: Record<string, ToneType> = {
	slate: {
		stroke: 'stroke-base-400',
		fill: 'fill-base-400',
		text: 'text-base-400',
		bg: 'bg-base-400'
	},
	muted: {
		stroke: 'stroke-neutral-500',
		fill: 'fill-neutral-500',
		text: 'text-neutral-500',
		bg: 'bg-neutral-500'
	},
	primary: {
		stroke: 'stroke-primary',
		fill: 'fill-primary',
		text: 'text-primary',
		bg: 'bg-primary'
	},
	warning: {
		stroke: 'stroke-warning',
		fill: 'fill-warning',
		text: 'text-warning',
		bg: 'bg-warning'
	},
	violet: {
		stroke: 'stroke-label-violet',
		fill: 'fill-label-violet',
		text: 'text-label-violet',
		bg: 'bg-label-violet'
	},
	danger: { stroke: 'stroke-danger', fill: 'fill-danger', text: 'text-danger', bg: 'bg-danger' },
	success: {
		stroke: 'stroke-success',
		fill: 'fill-success',
		text: 'text-success',
		bg: 'bg-success'
	},
	sky: {
		stroke: 'stroke-label-sky',
		fill: 'fill-label-sky',
		text: 'text-label-sky',
		bg: 'bg-label-sky'
	},
	teal: {
		stroke: 'stroke-label-teal',
		fill: 'fill-label-teal',
		text: 'text-label-teal',
		bg: 'bg-label-teal'
	},
	indigo: {
		stroke: 'stroke-label-indigo',
		fill: 'fill-label-indigo',
		text: 'text-label-indigo',
		bg: 'bg-label-indigo'
	},
	amber: {
		stroke: 'stroke-label-amber',
		fill: 'fill-label-amber',
		text: 'text-label-amber',
		bg: 'bg-label-amber'
	},
	green: {
		stroke: 'stroke-label-green-600',
		fill: 'fill-label-green-600',
		text: 'text-label-green-600',
		bg: 'bg-label-green-600'
	},
	rose: {
		stroke: 'stroke-label-rose',
		fill: 'fill-label-rose',
		text: 'text-label-rose',
		bg: 'bg-label-rose'
	},
	pink: {
		stroke: 'stroke-label-pink',
		fill: 'fill-label-pink',
		text: 'text-label-pink',
		bg: 'bg-label-pink'
	},
	cyan: {
		stroke: 'stroke-label-cyan-600',
		fill: 'fill-label-cyan-600',
		text: 'text-label-cyan-600',
		bg: 'bg-label-cyan-600'
	},
	lime: {
		stroke: 'stroke-label-lime-600',
		fill: 'fill-label-lime-600',
		text: 'text-label-lime-600',
		bg: 'bg-label-lime-600'
	},
	orange: {
		stroke: 'stroke-label-orange',
		fill: 'fill-label-orange',
		text: 'text-label-orange',
		bg: 'bg-label-orange'
	},
	// Run 18 (Justin, 2026-11-10): the colours of how things travel. The deep blue of the sea, the blue of the sky,
	// the brick red of a rail car and the grey of a road. A facility takes the colour of what calls there.
	sea: {
		stroke: 'stroke-label-blue-900',
		fill: 'fill-label-blue-900',
		text: 'text-label-blue-900',
		bg: 'bg-label-blue-900'
	},
	air: {
		stroke: 'stroke-label-sky-400',
		fill: 'fill-label-sky-400',
		text: 'text-label-sky-400',
		bg: 'bg-label-sky-400'
	},
	rail: {
		stroke: 'stroke-label-red-900',
		fill: 'fill-label-red-900',
		text: 'text-label-red-900',
		bg: 'bg-label-red-900'
	},
	road: {
		stroke: 'stroke-label-gray',
		fill: 'fill-label-gray',
		text: 'text-label-gray',
		bg: 'bg-label-gray'
	}
};

// The states in the order a project moves through them (note 11).
export const STATES: StatusType[] = [
	'Draft',
	'In Progress',
	'Review',
	'Ready',
	'Sent',
	'Revision',
	'Complete',
	'Archived'
];

export const OTHER = 'Other';

// Each page's labels in order. The team's start with the partners and follow the order Justin gave (note 7); the
// rest of the sheet's labels come after.
const LABELS: Record<DatasetType, string[]> = {
	projects: STATES,
	customers: [
		'Carrier',
		'Freight Forwarder',
		'Agent',
		'Insurer',
		'Marine Surveyor',
		'Logistics Provider',
		'Contractor',
		'Manufacturer',
		'Terminal',
		'Stevedore',
		'Shipper',
		'Consultant'
	],
	team: [
		'Partner',
		'Finance',
		'Engineering',
		'Business',
		'Projects',
		'Manager',
		'Marine Surveyor',
		'Field Specialist',
		'Port Captain',
		'Developer',
		'Operations',
		'Field Engineer',
		'Project Engineer',
		'Surveyor',
		'Junior Surveyor',
		'Planner'
	],
	transport: ['Sea', 'Air', 'Rail', 'Road'],
	facilities: ['Port', 'Airport', 'Rail yard', 'Depot']
};

const STATE_TONES: Record<StatusType, string> = {
	Draft: 'slate',
	'In Progress': 'primary',
	Review: 'warning',
	Ready: 'teal',
	Sent: 'violet',
	Revision: 'danger',
	Complete: 'success',
	Archived: 'muted'
};
const KIND_TONES: Record<string, string> = {
	Sea: 'sea',
	Air: 'air',
	Rail: 'rail',
	Road: 'road',
	Port: 'sea',
	Airport: 'air',
	'Rail yard': 'rail',
	Depot: 'road'
};
const PALETTE = [
	'primary',
	'sky',
	'violet',
	'amber',
	'teal',
	'rose',
	'indigo',
	'green',
	'orange',
	'cyan',
	'pink',
	'lime',
	'warning',
	'success',
	'danger',
	'slate'
];

// The customer types a customer's page offers, and the team labels a team member's page offers.
export const CUSTOMER_TYPES = LABELS.customers;
export const TEAM_LABELS = LABELS.team;

export type RecordType = {
	page: PageType;
	key: string;
	labels: string[];
	// A second word beside the labels: a transport's transport mode.
	sub: string;
	location: string;
	// Its projects, and how many of them are still open (the count badge on its icon, note 9).
	count: number;
	open: number;
	// The customers whose projects it is on, or for a customer the team on its projects.
	logos: string[];
	people: string[];
	icon: string;
	projects: ProjectType[];
	member?: TeamMemberType;
	// Its first label's colour, which its small icons take in a list, a card or the board (run 13).
	tone: ToneType;
	// Its own uploaded picture (run 15), shown behind its Page before any stock picture.
	photo?: string;
	// When it was added and last changed (run 16); a record that came with the prototype says the day that was made.
	created: string;
	updated: string;
};

export function isOpen(project: ProjectType) {
	return !['Complete', 'Archived'].includes(project.status);
}

// A customer as this browser knows it: edited or added here, else from the customer pack.
export function customerOf(rows: RowsState, name: string): ClientType {
	return rows.added.find((customer) => customer.name === name) ?? clientOf(name);
}

// Where a customer is, for the pin beside its name on the report (#238): its own location, as its city and state
// (#320). Never the project's location, which is where the work is done.
export function locationOf(customer: ClientType) {
	return whereOf(customer.city);
}

/** The contacts the Project panel's Contact field offers: the picked customer's that have a name. */
export function contactsOf(rows: RowsState, customer: string) {
	return customer ? (customerOf(rows, customer).contacts ?? []).filter((item) => item.name) : [];
}

// "Stevedore, Terminal" is two types.
export function typesOf(kind: string) {
	return kind
		.split(/,\s*|\s+and\s+/i)
		.map((word) => word.trim())
		.filter(Boolean)
		.map((word) => word[0].toUpperCase() + word.slice(1));
}

function cityOf(rows: RowsState, facility: string) {
	return rows.facilities.find((item) => item.name === facility)?.city ?? '';
}

// Where a transport was last: the city of the newest project's last stop on it.
function lastSeenOf(rows: RowsState, name: string) {
	for (const project of rows.projects) {
		const stop = project.stops.findLast((item) => item.transport === name);
		if (stop?.facility) return cityOf(rows, stop.facility);
	}
	return '';
}

function stamps(item: { created?: string; updated?: string }) {
	const created = item.created ?? SEEDED;
	return { created, updated: item.updated ?? created };
}

function counts(theirs: ProjectType[]) {
	return {
		count: theirs.length,
		open: theirs.filter(isOpen).length,
		projects: theirs,
		logos: [...new Set(theirs.map((project) => project.client))]
	};
}

// Each record's projects, found in one pass over the projects rather than one pass a record (#561): a swipe to
// Customers or Team worked every record out again for each label the filter counts, and each of those looked through
// every project, while the list stood still under the finger. A project counts once for a record however often it
// names it.
function projectsBy(projects: ProjectType[], keysOf: (project: ProjectType) => string[]) {
	const by = new Map<string, ProjectType[]>();
	for (const project of projects)
		for (const key of new Set(keysOf(project))) {
			const theirs = by.get(key);
			if (theirs) theirs.push(project);
			else by.set(key, [project]);
		}
	return (key: string) => by.get(key) ?? [];
}

function baseRecordsOf(rows: RowsState, page: PageType): Omit<RecordType, 'tone'>[] {
	if (page === 'customers') {
		// `customerOf` for every name at once: the first one added under a name, else the customer pack's.
		const added = new Map<string, ClientType>();
		if (rows.customers.length)
			for (const customer of rows.added)
				if (!added.has(customer.name)) added.set(customer.name, customer);
		const theirsOf = projectsBy(rows.projects, (project) => [project.client]);
		return rows.customers.map((name) => {
			const info = added.get(name) ?? clientOf(name);
			const theirs = theirsOf(name);
			return {
				page,
				key: name,
				labels: typesOf(info.kind),
				sub: '',
				location: info.city,
				icon: '',
				photo: info.photo,
				...stamps(info),
				...counts(theirs),
				logos: [],
				people: [...new Set(theirs.flatMap((project) => project.team))]
			};
		});
	}
	if (page === 'team') {
		const theirsOf = projectsBy(rows.projects, (project) => project.team);
		return rows.members.map((member) => ({
			page,
			key: member.name,
			labels: labelsOfMember(member),
			sub: '',
			location: member.location,
			icon: '',
			...stamps(member),
			...counts(theirsOf(member.name)),
			people: [],
			member
		}));
	}
	if (page === 'transport') {
		const theirsOf = projectsBy(rows.projects, transportsOf);
		return rows.transports.map((transport) => ({
			page,
			key: transport.name,
			labels: [transport.type],
			sub: transport.mode,
			location: lastSeenOf(rows, transport.name),
			icon: MODE_ICONS[transport.mode] ?? PAGE_ICONS.transport,
			photo: transport.photo,
			...stamps(transport),
			...counts(theirsOf(transport.name)),
			people: []
		}));
	}
	const theirsOf = projectsBy(rows.projects, facilitiesOf);
	return rows.facilities.map((facility) => ({
		page,
		key: facility.name,
		labels: [facility.kind],
		sub: '',
		location: facility.city,
		icon: FACILITY_ICONS[facility.kind],
		photo: facility.photo,
		...stamps(facility),
		...counts(theirsOf(facility.name)),
		people: []
	}));
}

export function recordsOf(rows: RowsState, page: PageType): RecordType[] {
	const records = baseRecordsOf(rows, page);
	const columns = toColumns(page, labelsIn(page, records));
	return records.map((record) => ({
		...record,
		tone: (columns.find((column) => column.label === (record.labels[0] ?? OTHER)) ?? columns[0])
			.tone
	}));
}

export function recordOf(rows: RowsState, page: PageType, key: string) {
	return recordsOf(rows, page).find((record) => record.key === key);
}

// A page's labels in order: the fixed ones, then any typed in here, then Other when something has none.
export function labelsFor(rows: RowsState, page: DatasetType): string[] {
	return page === 'projects' ? STATES : labelsIn(page, baseRecordsOf(rows, page));
}

function labelsIn(page: PageType, records: Pick<RecordType, 'labels'>[]): string[] {
	const extra = [...new Set(records.flatMap((record) => record.labels))]
		.filter((label) => !LABELS[page].includes(label))
		.sort();
	return [
		...LABELS[page],
		...extra,
		...(records.some((record) => !record.labels.length) ? [OTHER] : [])
	];
}

export type LookColumnType = { label: string; tone: ToneType };

// One colour per label, the same on the board, the filter and the pie.
export function lookColumnsOf(rows: RowsState, page: DatasetType): LookColumnType[] {
	return toColumns(page, labelsFor(rows, page));
}

function toColumns(page: DatasetType, labels: string[]): LookColumnType[] {
	return labels.map((label, index) => ({
		label,
		tone: TONES[
			page === 'projects'
				? STATE_TONES[label as StatusType]
				: label === OTHER
					? 'muted'
					: (KIND_TONES[label] ?? PALETTE[index % PALETTE.length])
		]
	}));
}

export type LookCountType = LookColumnType & { count: number };

// The filter's options, each with how many it holds, and how many there are in all: what `countOf` gives one label
// at a time, from one list (#561), so a swipe works the records out once, not once for each label.
export function lookCountsOf(
	rows: RowsState,
	page: DatasetType
): { total: number; columns: LookCountType[] } {
	if (page === 'projects')
		return {
			total: rows.projects.length,
			columns: toColumns(page, STATES).map((column) => ({
				...column,
				count: rows.projects.filter((project) => project.status === column.label).length
			}))
		};
	const records = baseRecordsOf(rows, page);
	return {
		total: records.length,
		columns: toColumns(page, labelsIn(page, records)).map((column) => ({
			...column,
			count: records.filter((record) => hasLabel(record, column.label)).length
		}))
	};
}

export function hasLabel(record: Pick<RecordType, 'labels'>, label: string) {
	return label === OTHER ? !record.labels.length : record.labels.includes(label);
}

export function shownProjects(rows: RowsState, filter: string) {
	return filter === 'All'
		? rows.projects
		: rows.projects.filter((project) => project.status === filter);
}

export function shownRecords(rows: RowsState, page: PageType, filter: string) {
	const records = recordsOf(rows, page);
	return filter === 'All' ? records : records.filter((record) => hasLabel(record, filter));
}

// How many a page has, or how many carry one label: the card, the chart and the list all use this.
export function countOf(rows: RowsState, page: DatasetType, filter = 'All') {
	if (page === 'projects') return shownProjects(rows, filter).length;
	// The count needs no colours, so the labels are not worked out for it.
	const records = baseRecordsOf(rows, page);
	return filter === 'All'
		? records.length
		: records.filter((record) => hasLabel(record, filter)).length;
}

// When each thing a page shows was made: what its chart counts back through time (run 16). No made-up history.
export function createdOf(rows: RowsState, page: DatasetType, filter = 'All') {
	return page === 'projects'
		? shownProjects(rows, filter).map((project) => project.created)
		: shownRecords(rows, page, filter).map((record) => record.created);
}

// Recent, for the bell and the menu: the eight things changed last, of any page, newest first, read from their own
// stamps. Something never changed since it was made says Added.
export function recentOf(rows: RowsState): RecentType[] {
	const records = (['customers', 'team', 'transport', 'facilities'] as const).flatMap((page) =>
		recordsOf(rows, page).map((record) => ({
			page,
			name: record.key,
			created: record.created,
			updated: record.updated
		}))
	);
	const projects = rows.projects.map((project) => ({
		page: 'projects' as const,
		name: project.title,
		id: project.id,
		created: project.created,
		updated: project.updated
	}));
	return [...projects, ...records]
		.toSorted((a, b) => b.updated.localeCompare(a.updated))
		.slice(0, 8)
		.map(({ created, updated, ...item }) => ({
			...item,
			note: `${created === updated ? 'Added' : 'Edited'} · ${agoOf(updated)}`
		}));
}

/** Opens what a Recents, Pinned or search row is about (#345, #346), or says it has gone. */
export function openItem(
	look: LookState,
	rows: RowsState,
	item: Pick<RecentType, 'page' | 'name' | 'id'>
) {
	if (item.page === 'projects') {
		if (rows.projects.some((project) => project.id === item.id)) look.open(item.id!);
	} else if (rows.has(item.page, item.name)) look.openRecord(item.page, item.name);
	else look.say(`${item.name} is no longer there`);
}

/** The colour of a row's icon: its project's state, or its record's first label, as in the lists (2026-11-10). */
export function toneOfItem(rows: RowsState, item: RecentType) {
	if (item.page === 'projects') {
		const project = rows.projects.find((one) => one.id === item.id);
		return project ? STATUS[project.status].tone : 'text-base-400';
	}
	return recordOf(rows, item.page, item.name)?.tone.text ?? 'text-base-400';
}

// The picture at the top of a record's Page (run 13): the Website's own service photos, picked by what the record
// is. A team member's own photo, blurred behind them. Trains, rail cars and rail yards have none yet, so their Page
// opens on the map.
const PHOTOS: Record<string, string> = {
	Vessel: 'port-captain-services.png',
	Barge: 'heavy-lift-support.png',
	Plane: 'cargo-surveys.webp',
	Truck: 'road-transport.webp',
	Trailer: 'project-cargo.webp',
	Port: 'terminal-surveys.webp',
	Airport: 'cargo-surveys.webp',
	Depot: 'warehouse-surveys.webp',
	Carrier: 'engineering-planning.png',
	'Freight Forwarder': 'compliance-solutions.png',
	Stevedore: 'project-cargo.webp',
	Terminal: 'terminal-surveys.webp',
	Insurer: 'marine-warranty.png'
};

// The big ones of those pictures (2 to 3 MB each) as lighter copies (#483): SvelteKit's image tool, enhanced-img, makes
// a WebP of each at its own size when the app is built, a tenth of the bytes or less. The files themselves stay as
// they are. The others are light already; a copy of them would weigh more, so they are shown as they are.
// Each copy's address by the file name PHOTOS gives.
const LIGHTER_COPIES = new Map(
	Object.entries(
		import.meta.glob<string>(
			'@layerd/ui/static/services/{port-captain-services.png,heavy-lift-support.png,engineering-planning.png,compliance-solutions.png,marine-warranty.png,project-cargo.webp}',
			{ eager: true, import: 'default', query: { format: 'webp' } }
		)
	).map(([path, address]) => [path.slice(path.lastIndexOf('/') + 1), address])
);

// A picture of PHOTOS as a Page shows it: its lighter copy when it has one, else the file the Website serves.
function toPhoto(file: string) {
	return LIGHTER_COPIES.get(file) ?? `/services/${file}`;
}

export function photosOf(record: RecordType) {
	if (record.member) return [lookPersonOf(record.key).photo];
	const keys = record.page === 'transport' ? [record.sub] : record.labels;
	const stock = [...new Set(keys.map((key) => PHOTOS[key]).filter(Boolean))].map(toPhoto);
	return record.photo ? [record.photo, ...stock] : stock;
}

// The photos of a project's switched-on photo panels, every one, in order: what the sliders on its page and its
// card show. How many of them are fetched at a time is the slider's business (photo.slides.svelte.ts), not a limit here.
export function projectPhotosOf(rows: RowsState, project: ProjectType) {
	return (rows.workspaces[project.id] ?? [])
		.filter((panel) => panel.kind === 'photos' && panel.isEnabled)
		.flatMap((panel) => panel.groups.flatMap((group) => group.photos));
}
