// What the app knows before anything is saved: the shapes of a project and its panels and records, the real
// starting data (the organization Trident Cubed here; its customers come from the database since #183, its team
// since #185), and the helpers every screen reads. Carried over from the look prototype (#161); since V1 (#180) no
// sample projects, transports or facilities ship (Justin's rule of 2026-11-10: every value on screen is real).
import type { CropType } from '#lib/app/photo/photo.types.js';
import { toAttachmentType } from '#lib/app/files/files.schema.js';
import { IDLE_MINUTES, ONLINE_MINUTES } from '#lib/app/presence/presence.constants.js';
import {
	DEFAULT_LAYOUT,
	type DirectionType,
	type FitType,
	type PageLayoutType,
	type RatioType
} from '#lib/app/report/report.constants.js';
import { toDuration } from '#lib/app/presence/presence.utils.js';
import { ORGANIZATION } from '#lib/app/start/organization.js';
import { type PageGridType } from '#lib/app/photo/photo.attachments.js';
import { type EditType } from '#lib/app/photo/photo.edit.js';
import { DASHBOARD_LISTS, type DashboardListType } from '#lib/app/dashboard/dashboard.utils.js';
import { whereOf } from './look.location';
import { seen, touch } from './look.registry.svelte';
import type { GridType } from '#lib/app/panel/panel.spreadsheet.js';
// Run 16 (Justin, 2026-11-10: "no dummy data left ... the next step is connecting a real database"): nothing shown
// is made up by code any more. A project and every record carry when they were made and last changed (`created`,
// `updated`), which the charts, Recent and "Updated" read; a project's number comes from its customer's code and its
// day; a customer has several contacts; the online dot comes from when someone was last in the app.
import { initialsOf, toCode, toInitialsPicture } from '@layerd/ui';
import { photoOfMember, type PresenceType, type TeamMemberType } from './look.team';

export type StatusType =
	| 'Draft'
	| 'In Progress'
	| 'Review'
	| 'Ready'
	| 'Sent'
	| 'Revision'
	| 'Complete'
	| 'Archived';

// `photo` is their own, or their initials on their role's colour when they have none (#355).
export type PersonType = { name: string; photo: string; seen?: string };

export type ProjectType = {
	id: string;
	title: string;
	subtitle: string;
	type: string;
	client: string;
	// The trip's stops in order: what happened there, on which transport, at which facility.
	stops: { point: PointType; transport: string; facility: string }[];
	location: string;
	// When it was made and last changed, as ISO date-times (run 16). Its number and the day it shows come from
	// `created`; "Updated 5 min ago" from `updated`.
	created: string;
	updated: string;
	status: StatusType;
	// The state a project was in before it was marked Sent, so Unsend can put it back (2026-10-26 19:22).
	before?: StatusType;
	team: string[];
	progress: number;
	// Its Project Creation Date, which its number shows (#186): the day it was made on the device that made it, until
	// someone types another (#217). And its Job Sequence Number, which of its customer's jobs that day it is: the J
	// count the server gives it (absent until the server has answered), or the one someone typed.
	day?: string;
	job?: number;
	// The customer's own number for the job (#217), printed after the customer's name: "SO025484".
	customerReference?: string;
	// The User who made it (the server sets it): a Manager or Team user may delete their own Draft.
	createdBy?: string;
};

export type FieldType = {
	id: string;
	label: string;
	type: 'text' | 'email' | 'tel' | 'url' | 'select' | 'textarea' | 'image' | 'file';
	value: string;
	options?: string[];
	isReadonly?: boolean;
	// B's Project panel: the drop-down also offers "Add new", a quick dialog that adds to `options`.
	isAddable?: boolean;
};

export type EntryType = { id: string; time: string; activity: string };
export type DayType = { id: string; date: string; entries: EntryType[] };
// Each photo has its own description, written from the photo's ⋮ or a tap, shown over it in the preview. #312: its
// `crop` is how it is framed in its spot in the report (glossary "Crop"); none shows the whole photo.
export type PhotoType = {
	id: string;
	/** The picture that shows: the photo itself, a PDF's first page, a video's thumbnail. */
	src: string;
	description: string;
	crop?: CropType;
	/** #327: a PDF or a video attached in the photo's place (glossary "Attachment"); none is a photo. */
	kind?: 'pdf' | 'video';
	/** #327: the PDF or the video itself, by its file address. */
	source?: string;
	/** #327: how many pages the PDF has. */
	pageCount?: number;
	/** #327: how long the video runs, in seconds. */
	duration?: number;
	/** #295: how it is edited for the report (glossary "Edit"); none prints it as it is. It replaces `crop`. */
	edit?: EditType;
	/** #295: a PDF whose pages were edited one by one: each page's own edit, by its number from 1. */
	pageEdits?: Record<string, EditType>;
	/** #295, #585: popped out onto pages after its stage's (1, or a 2 or 4 saved before); none stays in them. */
	ownLayout?: PageLayoutType;
	/**
	 * #593: where it was taken, set by hand on the Details map for one whose file says no place; none for the rest. A
	 * place the file gives is read from the file and never kept here.
	 */
	place?: { latitude: number; longitude: number };
};
// One row of the Items panel: how many and what (Justin's run 9 note 24), the way the sample reports list cargo
// ("2x transformers and 27x accessory crates"). A manifest's extra columns may come later.
export type ItemType = { id: string; quantity: string; description: string };
// Someone on the job who is not on the team (run 19, Justin 2026-11-10): typed into the Project panel's Team
// section and printed under the team on the report.
// Run 21: they are added by company, a company and then the people from it, each a name and a title. No photo:
// nobody has one to hand on a job. #326: and a phone and an email to reach them, printed like a team member's.
export type PersonnelType = {
	id: string;
	company: string;
	people: { id: string; name: string; title: string; phone: string; email: string }[];
};
// #360: the English of a text typed in Spanish, for the report: the text as typed (`source`, trimmed) and its English,
// one each per project. The typed text stays as it was; the report prints the English wherever that text is.
export type TranslationType = { id: string; source: string; english: string };
// Something attached to the Items panel in place of typed rows, or beside them: a photo of the item list, or the
// list itself as a file of any kind (#233). A photo prints on the report, whole; a file prints its name. #295: a PDF
// prints its pages, `layout` of them to a report page (1, 2, 4, 6 or 8), as a photo group's photos do.
export type AttachmentType = {
	id: string;
	name: string;
	src: string;
	kind: 'photo' | 'file';
	layout: PageLayoutType;
};

/** Whether an Items attachment is a PDF, which prints its pages (#295): known by its name, as it was picked. */
export function isPdfAttachment(file: Pick<AttachmentType, 'kind' | 'name'>) {
	return (
		file.kind === 'file' && toAttachmentType({ name: file.name, type: '' }) === 'application/pdf'
	);
}
// A photo panel's group; in the Operations panel a group is a stage (#215). Switched off, it keeps what it holds
// and leaves the report: its pages, its line in the contents and its count toward the percent.
export type GroupType = {
	id: string;
	title: string;
	description: string;
	layout: PageLayoutType;
	isEnabled: boolean;
	photos: PhotoType[];
	/** #295: a grid picked on its own in place of `layout`'s; All (`isAuto`); the shape under Fit; Fill or Fit; which
	 * way the spots run (photo.attachments.ts). */
	grid?: PageGridType;
	isAuto?: boolean;
	ratio?: RatioType;
	fit?: FitType;
	direction?: DirectionType;
};

// One stop of the Transport panel, added like a photo group: a place on the trip and what moved the items there.
export type StopType = {
	id: string;
	point: PointType | '';
	type: TransportTypeType | '';
	mode: string;
	name: string;
	facility: string;
	// A stop added beyond the trip's own Start, Stop and End: it has its own section in the panel (run 19).
	isExtra?: boolean;
	// The leg it belongs to (panel.legs.ts, run 26): one transport mode and the facilities it calls at.
	leg?: string;
};

export type PanelKindType = 'project' | 'transport' | 'items' | 'timelog' | 'photos';
export type PanelControlType = 'locked' | 'switch' | 'remove';

export type PanelType = {
	// Its row's id, made on the device (#186).
	id: string;
	// What a built-in panel is (project, transport, items, timelog, operations, damages, discharge); none for a panel
	// added on the project.
	key?: string;
	name: string;
	icon: string;
	kind: PanelKindType;
	control: PanelControlType;
	isEnabled: boolean;
	isDraggable: boolean;
	fields: FieldType[];
	owner: string;
	assigned: string[];
	// The Project panel: which of the customer's contacts the report is for (its id); none picks the first.
	contact?: string;
	// The Project panel (#217): the project's Project Creation Date (YYYY-MM-DD), its Job Sequence Number (none
	// asks the server for the next) and the customer's own number for the job.
	day?: string;
	job?: number;
	customerReference?: string;
	// The Project panel (#244): the report's opening sentence as someone typed it; none prints the one worked out
	// from the project's records (panel.introduction.ts).
	introduction?: string;
	// The Project panel: people on the job who are not on the team.
	personnel?: PersonnelType[];
	// The Project panel (#360): the English the report prints for texts typed in Spanish.
	translations?: TranslationType[];
	// The Items panel: photos of the item list, or the list itself as a file.
	attachments?: AttachmentType[];
	// The Operations panel (#233): the address of the project's folder elsewhere (a OneDrive folder), as typed.
	link?: string;
	// The Items panel (#242): the item list read from a spreadsheet, its cells as read. The report prints it as a
	// table (panel.spreadsheet.ts).
	grid?: GridType;
	days: DayType[];
	groups: GroupType[];
	stops: StopType[];
	items: ItemType[];
};

// Not planned is a panel switched off: it is left out of the report (Justin's word for it, 2026-11-18, #225).
export type PanelStatusType = 'To do' | 'In progress' | 'Complete' | 'Not planned';

// Full class strings so Tailwind's scanner finds every icon and colour.
export const STATUS: Record<
	StatusType,
	{ icon: string; tone: string; dot: string; bar: string; pill: string }
> = {
	Draft: {
		icon: 'icon-[mdi--file-outline]',
		tone: 'text-base-400',
		dot: 'bg-neutral-500',
		bar: 'bg-base-400',
		pill: 'bg-neutral-200 text-secondary-400'
	},
	'In Progress': {
		icon: 'icon-[mdi--progress-pencil]',
		tone: 'text-primary',
		dot: 'bg-primary',
		bar: 'bg-primary',
		pill: 'bg-primary/10 text-primary-700'
	},
	Review: {
		icon: 'icon-[mdi--eye-check-outline]',
		tone: 'text-warning',
		dot: 'bg-warning',
		bar: 'bg-warning',
		pill: 'bg-warning/15 text-warning-700'
	},
	Ready: {
		icon: 'icon-[mdi--check-circle-outline]',
		tone: 'text-label-teal',
		dot: 'bg-label-teal',
		bar: 'bg-label-teal',
		pill: 'bg-label-teal/10 text-label-teal-700'
	},
	Sent: {
		icon: 'icon-[mdi--send-check-outline]',
		tone: 'text-label-violet',
		dot: 'bg-label-violet',
		bar: 'bg-label-violet',
		pill: 'bg-label-violet/10 text-label-violet-700'
	},
	Revision: {
		icon: 'icon-[mdi--undo-variant]',
		tone: 'text-danger',
		dot: 'bg-danger',
		bar: 'bg-danger',
		pill: 'bg-danger/10 text-danger-700'
	},
	Complete: {
		icon: 'icon-[mdi--check-decagram-outline]',
		tone: 'text-success',
		dot: 'bg-success',
		bar: 'bg-success',
		pill: 'bg-success/15 text-success-700'
	},
	Archived: {
		icon: 'icon-[mdi--archive-outline]',
		tone: 'text-base-400',
		dot: 'bg-base-400',
		bar: 'bg-neutral-500',
		pill: 'bg-neutral-300 text-base-500'
	}
};

// Every Team record's face by name, for the screens that know a person by name only (avatars, the report). Filled by
// the mapper from the server's rows (#185), the Trash's too, so a project that named someone since deleted still shows
// their face.
export const PEOPLE: PersonType[] = [];

export function lookPersonOf(name: string): PersonType {
	seen();
	return (
		PEOPLE.find((person) => person.name === name) ?? {
			name,
			photo: toInitialsPicture(initialsOf(name), 'team')
		}
	);
}

// The dot on a face: green within five minutes of being in the app, amber within the hour, grey after. The server
// stamps when each person was last in the app (#185); the signed-in person is in it now. `now` is the time to read the
// dot at, so a list that keeps time (the menu's Online panel) reads every dot at one time.
export function presenceOf(name: string, now = Date.now()): PresenceType {
	if (name && name === selfName) return 'online';
	const last = lookPersonOf(name).seen;
	if (!last) return 'offline';
	const minutes = (now - new Date(last).getTime()) / 60000;
	return minutes < ONLINE_MINUTES ? 'online' : minutes < IDLE_MINUTES ? 'idle' : 'offline';
}

// The menu's Online panel (#212; #226, Justin, 2026-11-18; #331, 2026-11-25): the Team records of the people who have
// used the app, and nobody else. Green dots first, whoever came online last at the top; then the orange dots in that
// same order; then the grey ones, whoever was in the app last at the top. The signed-in person is ordered like
// everyone else.
export function onlineOf(members: TeamMemberType[], now = Date.now()) {
	const known = members.filter((member) => member.seen || member.name === selfName);
	return [
		...newestFirst(withPresence(known, 'online', now), toArrival),
		...newestFirst(withPresence(known, 'idle', now), toArrival),
		...newestFirst(withPresence(known, 'offline', now), toLastSeen)
	];
}

function withPresence(members: TeamMemberType[], presence: PresenceType, now: number) {
	return members.filter((member) => presenceOf(member.name, now) === presence);
}

function newestFirst(members: TeamMemberType[], toTime: (member: TeamMemberType) => number) {
	return members.toSorted((a, b) => toTime(b) - toTime(a));
}

// When someone came online, as the server stamped it; a record it has not stamped that way says when it was last
// seen.
function toArrival(member: TeamMemberType) {
	return new Date(member.since ?? member.seen ?? 0).getTime();
}

function toLastSeen(member: TeamMemberType) {
	return new Date(member.seen ?? 0).getTime();
}

const PRESENCE_WORDS: Record<PresenceType, string> = {
	online: 'Online',
	idle: 'Idle',
	offline: 'Offline'
};

// Under a name in the Online panel (#331): how long someone has been online, since their visit began, or idle or
// offline, since they were last in the app. Short, with no "for" (#337, Justin): "Online 30 min", "Offline 2 days".
// "Offline", not "Signed out": closing the app signs nobody out.
export function toPresenceText(member: TeamMemberType, now = Date.now()) {
	const presence = presenceOf(member.name, now);
	// The signed-in person before any stamp of theirs has arrived came online just now.
	const from = (presence === 'online' ? toArrival(member) : toLastSeen(member)) || now;
	return `${PRESENCE_WORDS[presence]} ${toDuration(now - from)}`;
}

// A team member renamed or added in the prototype keeps their photo under the new name; a photo uploaded on their
// page (run 15) takes over from the one they came with.
export function registerPerson(member: TeamMemberType) {
	const photo = photoOfMember(member);
	const person = PEOPLE.find((item) => item.name === member.name);
	if (person) Object.assign(person, { photo, seen: member.seen });
	else PEOPLE.push({ name: member.name, photo, seen: member.seen });
	touch();
}

// The signed-in person's name: they are using the app, so their dot is green for as long as it is open.
let selfName = '';

// The server's Team records replace the faces that were known (#185); `self` is the signed-in person's name.
export function resetPeople(members: TeamMemberType[], self = '') {
	selfName = self;
	PEOPLE.length = 0;
	for (const member of members) registerPerson(member);
}

// The transports and facilities a project's trip uses, once each.
export function transportsOf(project: ProjectType) {
	return [...new Set(project.stops.map((stop) => stop.transport).filter(Boolean))];
}

export function facilitiesOf(project: ProjectType) {
	return [...new Set(project.stops.map((stop) => stop.facility).filter(Boolean))];
}

// Where a project's trip starts and ends (its Start and End stops, 2026-10-26 19:22): each facility's city, or the
// facility's own name when both ends are in the same city. With fewer than two stops it is the project's location.
export function routeOf(project: ProjectType, facilities: { name: string; city: string }[]) {
	const start = project.stops.find((stop) => stop.point === 'Start') ?? project.stops[0];
	const end = project.stops.findLast((stop) => stop.point === 'End') ?? project.stops.at(-1);
	if (!start?.facility || !end?.facility || start === end)
		return { from: whereOf(project.location), to: '' };
	const cityOf = (name: string) =>
		whereOf(facilities.find((item) => item.name === name)?.city ?? '') || name;
	const [from, to] = [cityOf(start.facility), cityOf(end.facility)];
	return from === to ? { from: start.facility, to: end.facility } : { from, to };
}

export type ClientType = {
	// Its row's id, made on the device (#183). The screens name a customer by its name; the mapper uses this.
	id?: string;
	name: string;
	kind: string;
	icon: string;
	// The same artwork trimmed to its edges, for the report footer (Justin's run 9 note 6).
	logo: string;
	city: string;
	// The short code a document ID starts with. The starting customers' are placeholders until their own arrive.
	code: string;
	// Run 15, all typed in or uploaded on the customer's Edit tab. An uploaded logo fills `icon` and `logo`.
	email?: string;
	phone?: string;
	website?: string;
	// The picture behind its Page.
	photo?: string;
	// The people there (run 16: several). A project picks the one its report is for; the report page prints their
	// name, title and email.
	contacts?: ContactType[];
	created?: string;
	updated?: string;
};

export type ContactType = {
	id: string;
	name: string;
	title: string;
	email: string;
	phone: string;
	photo: string;
};

// The customers this organization has, by name (#183): empty until the server's rows arrive, then filled by the mapper
// (look.mapper.ts `takeRows`) and by every customer added or renamed here. A logo or a project number reads a customer by
// its name from here without knowing the page's state. The starting customers are the seed's (`db/seed.ts`).
export const CLIENT_INFO: Record<string, ClientType> = {};

export const CLIENTS: string[] = [];

// A customer added or edited here joins the list a new project's Customer drop-down offers. An added one has no icon
// or logo yet, so it shows its initial on a colour of its own.
export function registerCustomer(customer: ClientType): ClientType {
	if (!CLIENTS.includes(customer.name)) CLIENTS.push(customer.name);
	CLIENT_INFO[customer.name] = customer;
	touch();
	return customer;
}

// A customer renamed or moved to the Trash leaves the drop-down's list; its old name still reads it.
export function forgetCustomer(name: string) {
	const index = CLIENTS.indexOf(name);
	if (index >= 0) CLIENTS.splice(index, 1);
}

// The server's customers replace what was known: `live` are the lists', `trashed` are only read by name, so a project
// that used one still shows it.
export function resetCustomers(live: ClientType[], trashed: ClientType[]) {
	CLIENTS.length = 0;
	for (const name of Object.keys(CLIENT_INFO)) delete CLIENT_INFO[name];
	for (const customer of trashed) CLIENT_INFO[customer.name] = customer;
	for (const customer of live) registerCustomer(customer);
}

export function clientOf(name: string): ClientType {
	seen();
	return CLIENT_INFO[name] ?? { name, kind: '', icon: '', logo: '', city: '', code: toCode(name) };
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Now, as the stamp a record keeps: "2026-11-10T16:20".
export function nowIso() {
	const now = new Date();
	return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

// "2026-05-12T08:00" or "2026-05-12" as "Tue, 12 May 2026".
export function dayOf(iso: string) {
	if (!iso) return '';
	const date = new Date(`${iso.slice(0, 10)}T00:00`);
	return `${DAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

// How long ago a stamp was: "Just now", "12 min ago", "3 h ago", "Yesterday", "5 d ago", "2 mo ago", "1 y ago".
export function agoOf(iso: string) {
	if (!iso) return '';
	const minutes = Math.max(0, (Date.now() - new Date(iso).getTime()) / 60000);
	if (minutes < 1) return 'Just now';
	if (minutes < 60) return `${Math.floor(minutes)} min ago`;
	const hours = minutes / 60;
	if (hours < 24) return `${Math.floor(hours)} h ago`;
	const days = hours / 24;
	if (days < 2) return 'Yesterday';
	if (days < 30) return `${Math.floor(days)} d ago`;
	if (days < 365) return `${Math.floor(days / 30)} mo ago`;
	return `${Math.floor(days / 365)} y ago`;
}

/** A project's Project Creation Date (YYYY-MM-DD): the one saved with it, else the day it was made. */
export function createdDayOf(project: Pick<ProjectType, 'day' | 'created'>) {
	return project.day || project.created.slice(0, 10);
}

/** Today on this device, as a date field holds it: 2026-11-18. */
export function todayIso() {
	return nowIso().slice(0, 10);
}

/** The J count as the number prints it: J01. */
export function toJobCode(job: number) {
	return `J${String(job).padStart(2, '0')}`;
}

// The Job Sequence Number a customer's next job of a day would get (#217): one more than the highest of its others
// that day. The server decides (it also counts the Trash); this is what the screens show until it has answered.
export function nextJobOf(projects: ProjectType[], client: string, day: string, exceptId?: string) {
	const taken = projects
		.filter(
			(other) => other.id !== exceptId && other.client === client && createdDayOf(other) === day
		)
		.map((other) => other.job ?? 0);
	return Math.max(0, ...taken) + 1;
}

// The project number (the glossary's): the customer's short code, the Project Creation Date, and J with which of
// that customer's jobs that day it is. CVA-2026-05-12-J01. Nothing is stored: it follows the customer's code.
// Since #186 the day and J count are the project's own, so deleting another project never changes a number; since
// #217 both can be typed in the Project panel, and the server gives the next J count when none is typed. Until the
// server has answered for a new project, it is counted here.
export function numberOf(project: ProjectType, projects: ProjectType[], client = project.client) {
	const date = createdDayOf(project);
	const sameDay = projects.filter(
		(other) => other.client === project.client && createdDayOf(other) === date
	);
	const count = project.job ?? Math.max(1, sameDay.length - sameDay.indexOf(project));
	return projectNumberOf(client, date, count);
}

/** The project number made of its three parts: the customer (by name), the Created Date and the Job Number (#300). */
export function projectNumberOf(client: string, day: string, job: number) {
	return `${clientOf(client).code}-${day}-${toJobCode(job)}`;
}

// The customer's own number for the job as the report prints it (#217): "#SO025484", whether or not it was typed
// with its "#"; nothing for none.
export function toReference(value: string | undefined) {
	const text = (value ?? '').trim().replace(/^#+\s*/, '');
	return text ? `#${text}` : '';
}

// The document ID the client picked (format 3, 2026-10-25): the project number, FR = final report, R = revision.
// SGL-2026-02-03-J01-FR01-R01.
export function documentIdOf(
	project: ProjectType,
	projects: ProjectType[],
	client = project.client
) {
	// A revision adds -R01 after this; a first issue has none (Justin, 2026-11-12).
	return `${numberOf(project, projects, client)}-FR01`;
}

export type TransportTypeType = 'Sea' | 'Air' | 'Rail' | 'Road';
// Where a stop sits on the trip: Start, a Stop on the way, or End. Words everyone reads the same way (Justin's run 8
// note 18), each with its own colour: Start blue, Stop amber, End green.
export type PointType = 'Start' | 'Stop' | 'End';
export type FacilityKindType = 'Port' | 'Airport' | 'Rail yard' | 'Depot';

// Each transport type, its transport modes and the kind of facility it uses. `icon-barge` is drawn in shell-app.svelte: no icon set
// has a barge.
export const TRANSPORT_TYPES: Record<
	TransportTypeType,
	{ icon: string; modes: string[]; facility: FacilityKindType }
> = {
	Sea: { icon: 'icon-[mdi--waves]', modes: ['Vessel', 'Barge'], facility: 'Port' },
	Air: { icon: 'icon-[mdi--airplane-takeoff]', modes: ['Plane'], facility: 'Airport' },
	Rail: { icon: 'icon-[mdi--train-variant]', modes: ['Train', 'Railcar'], facility: 'Rail yard' },
	Road: { icon: 'icon-[mdi--road-variant]', modes: ['Truck', 'Trailer'], facility: 'Depot' }
};

// Every transport mode there is. Run 29 (Justin, 2026-11-12): the mode is what is picked, everywhere; its type is
// read from it, since "a vessel means sea, a plane means air".
export const MODES = Object.values(TRANSPORT_TYPES).flatMap((item) => item.modes);

export function typeOfMode(mode: string) {
	return (Object.keys(TRANSPORT_TYPES) as TransportTypeType[]).find((type) =>
		TRANSPORT_TYPES[type].modes.includes(mode)
	);
}

export const MODE_ICONS: Record<string, string> = {
	Vessel: 'icon-[mdi--ferry]',
	Barge: 'icon-barge',
	Plane: 'icon-[mdi--airplane]',
	Train: 'icon-[mdi--train]',
	Railcar: 'icon-[mdi--train-car-box]',
	Truck: 'icon-[mdi--truck]',
	Trailer: 'icon-[mdi--truck-trailer]'
};

// Start, Stop and End each keep a colour of their own, the same in every state: blue, amber and green. They are
// told apart by it, so Start is the blue itself and not the app's blue, which an open panel turns to its state's
// colour (panel-item.svelte; Justin, 2026-11-16).
export const POINTS: Record<
	PointType,
	{ icon: string; hint: string; text: string; chip: string; dot: string; solid: string }
> = {
	Start: {
		icon: 'icon-[mdi--ray-start-arrow]',
		hint: 'where the trip starts',
		text: 'text-primary',
		chip: 'bg-primary/10 text-primary',
		dot: 'bg-primary',
		solid: 'bg-primary text-on-shade'
	},
	Stop: {
		icon: 'icon-[mdi--ray-vertex]',
		hint: 'on the way',
		text: 'text-warning-600',
		chip: 'bg-warning/15 text-warning-700',
		dot: 'bg-warning',
		solid: 'bg-warning text-on-shade'
	},
	End: {
		icon: 'icon-[mdi--ray-end]',
		hint: 'where the trip ends',
		text: 'text-success',
		chip: 'bg-success/15 text-success-700',
		dot: 'bg-success',
		solid: 'bg-success text-on-shade'
	}
};

export const FACILITY_ICONS: Record<FacilityKindType, string> = {
	Port: 'icon-[mdi--anchor]',
	Airport: 'icon-[mdi--airport]',
	'Rail yard': 'icon-[mdi--train-car-container]',
	Depot: 'icon-[mdi--warehouse]'
};

// The organization's Transport list. Every one is typed in by hand in V1; `source` is where a tracking service's
// ships and planes merge in later.
export type TransportType = {
	// Its saved row's id (#184), made on the device when it is added.
	id?: string;
	name: string;
	type: TransportTypeType;
	mode: string;
	source: 'manual' | 'api';
	// Its particulars (PARTICULARS), typed in on its own page (run 12); the report's stop page prints them (run 15).
	details?: Record<string, string>;
	// Its own picture, uploaded on its page (run 15); without one its transport mode's stock picture shows.
	photo?: string;
	created?: string;
	updated?: string;
};

// What a transport's own page lists, by transport mode (the Ships Particulars page of the sample reports). Empty in
// V1; a tracking service fills them in later.
export const PARTICULARS: Record<string, string[]> = {
	Vessel: ['IMO number', 'Flag', 'Year built', 'Gross tonnage', 'Length overall'],
	Barge: ['Registration', 'Flag', 'Deck size', 'Deadweight'],
	Plane: ['Registration', 'Flight number', 'Aircraft type', 'Airline'],
	Train: ['Train number', 'Railroad', 'Cars'],
	Railcar: ['Car number', 'Railroad', 'Car type'],
	Truck: ['Plate number', 'Haulier', 'Axles'],
	Trailer: ['Plate number', 'Haulier', 'Trailer type', 'Deck length']
};

export type FacilityType = {
	// Its saved row's id (#184), made on the device when it is added.
	id?: string;
	name: string;
	kind: FacilityKindType;
	// Its location (#320): the place as picked, street and all, which its stop page prints whole.
	city: string;
	// Run 15: a picture, and who to call there.
	photo?: string;
	contact?: string;
	phone?: string;
	email?: string;
	created?: string;
	updated?: string;
};

// What the count tiles count, and what the chart and list then show: one of the Dashboard's lists, named as its
// address names it (#498).
export type DatasetType = DashboardListType;

// The dashboard's pages in order: the floating bar, the count cards and a sideways swipe all go through them.
export const PAGES: DatasetType[] = [...DASHBOARD_LISTS];

// One icon per page, the same everywhere (Justin, 2026-10-26 19:22): a folder for projects, a smile for customers,
// the building (once the clients' icon) for facilities, and a box on the move for transport by sea, air, rail or road.
// Each page's icon, filled wherever it shows: no outline versions (run 13, 2026-11-07).
export const PAGE_ICONS: Record<DatasetType, string> = {
	projects: 'icon-[mdi--folder]',
	customers: 'icon-[mdi--emoticon]',
	team: 'icon-[mdi--account-group]',
	transport: 'icon-[mdi--cube-send]',
	facilities: 'icon-[mdi--domain]'
};

// Each page's name, and what one of its records is called. Run 16 (Justin, 2026-11-10): one of the Team is a "Team",
// one of Transport Mode a "Transport Mode", always with both words capitalised. Transport is "Transport Mode" since run 12 (the Trident team's word, 2026-11-07; capital M from
// run 13; Justin may want one word later). What a page sorts by (its labels) is in look.records.ts.
export const DATASETS: Record<DatasetType, { label: string; one: string; icon: string }> = {
	projects: { label: 'Projects', one: 'Project', icon: PAGE_ICONS.projects },
	customers: { label: 'Customers', one: 'Customer', icon: PAGE_ICONS.customers },
	team: { label: 'Team', one: 'Team', icon: PAGE_ICONS.team },
	transport: { label: 'Transport Mode', one: 'Transport Mode', icon: PAGE_ICONS.transport },
	facilities: { label: 'Facilities', one: 'Facility', icon: PAGE_ICONS.facilities }
};

let nextId = 0;
// The page load's own mark, so an id made now never repeats one kept from an earlier visit (LookState keeps the
// projects in the browser).
const LOAD = Math.random().toString(36).slice(2, 7);
export function createId(prefix: string) {
	nextId += 1;
	return `${prefix}-${LOAD}${nextId}`;
}

export function itemOf(quantity = '', description = ''): ItemType {
	return { id: crypto.randomUUID(), quantity, description };
}

/**
 * Once the Items panel holds its item list whole (a spreadsheet's rows, #242, or a PDF, #290), a row to type into
 * that was never typed in goes, so the panel does not count an empty input beside a full list.
 */
export function dropUntyped(items: ItemType[]) {
	const typed = items.filter((item) => item.quantity.trim() || item.description.trim());
	items.splice(0, items.length, ...typed);
}

/** A file joins the Items panel's attachments; a PDF is the item list itself (#290). */
export function attach(panel: PanelType, file: AttachmentType) {
	panel.attachments = [...(panel.attachments ?? []), file];
	if (isPdfAttachment(file)) dropUntyped(panel.items);
}

/** A new, empty photo group, four photos to a page. */
export function groupOf(title = '', isEnabled = true): GroupType {
	return {
		id: crypto.randomUUID(),
		title,
		description: '',
		layout: DEFAULT_LAYOUT,
		isEnabled,
		photos: []
	};
}

// The stages an Operations panel starts with (Justin, 2026-11-18). Each is a photo group like any other: it can be
// renamed, switched off, removed or added to.
export const STAGES = ['Preloading', 'Loading Operations', 'Securing', 'Lifting Gear'];

// What each built-in photo panel is called until someone gives it a title of their own, and what an added one is.
export const PANEL_NAMES: Record<string, string> = {
	operations: 'Operations',
	damages: 'Damages',
	discharge: 'Discharge'
};
export const CUSTOM_NAME = 'Custom';

/** A photo panel's title when it is left empty: its own starting name, or an added panel's. */
export function panelNameOf(panel: Pick<PanelType, 'key'>) {
	return PANEL_NAMES[panel.key ?? ''] ?? CUSTOM_NAME;
}

/** What a photo panel calls one of its groups: a stage in the Operations panel, a group in any other. */
export function groupWordOf(panel: Pick<PanelType, 'key'>) {
	return panel.key === 'operations' ? 'stage' : 'group';
}

function field(
	label: string,
	value: string,
	type: FieldType['type'] = 'text',
	extra: Partial<FieldType> = {}
): FieldType {
	return { id: createId('field'), label, type, value, ...extra };
}

export const PROJECT_TYPES = ['Cargo', 'Vessel Condition', 'Warehousing', 'Draft Survey', 'Bunker'];

export function stopOf(
	{ point, transport: name, facility }: ProjectType['stops'][number] = {
		point: 'Start',
		transport: '',
		facility: ''
	},
	transports: TransportType[] = []
): StopType {
	const transport = transports.find((item) => item.name === name);
	return {
		id: crypto.randomUUID(),
		point: name || facility ? point : '',
		type: transport?.type ?? '',
		mode: transport?.mode ?? '',
		name,
		facility
	};
}

// A project's panels: its own Project panel first, then Transport Mode, Items, Time Log and the photo panels, all
// empty (the prototype filled them with a sample report; V1 starts every project blank) but for the Operations
// panel's stages (#215).
export function createPanels(project: ProjectType): PanelType[] {
	return [
		projectPanel(project, createBase()),
		{
			...createBase(),
			id: crypto.randomUUID(),
			key: 'transport',
			name: 'Transport Mode',
			icon: 'icon-[mdi--ferry]',
			kind: 'transport',
			control: 'locked',
			stops: project.stops.length ? project.stops.map((stop) => stopOf(stop)) : [stopOf()]
		},
		{
			...createBase(),
			id: crypto.randomUUID(),
			key: 'items',
			name: 'Items',
			icon: 'icon-[mdi--package-variant-closed]',
			kind: 'items',
			control: 'locked',
			items: [itemOf()]
		},
		{
			...createBase(),
			id: crypto.randomUUID(),
			key: 'timelog',
			name: 'Time Log',
			icon: 'icon-[mdi--clock-outline]',
			kind: 'timelog',
			control: 'locked'
		},
		{
			...createBase(),
			id: crypto.randomUUID(),
			key: 'operations',
			name: PANEL_NAMES.operations,
			icon: 'icon-[mdi--camera-outline]',
			kind: 'photos',
			control: 'switch',
			isDraggable: true,
			groups: STAGES.map((title) => groupOf(title))
		},
		{
			...createBase(),
			id: crypto.randomUUID(),
			key: 'damages',
			name: PANEL_NAMES.damages,
			icon: 'icon-[mdi--alert-outline]',
			kind: 'photos',
			control: 'switch',
			isDraggable: true,
			isEnabled: false
		},
		{
			...createBase(),
			id: crypto.randomUUID(),
			key: 'discharge',
			name: PANEL_NAMES.discharge,
			icon: 'icon-[mdi--crane]',
			kind: 'photos',
			control: 'switch',
			isDraggable: true
		}
	];
}

// The Project panel: the project's own fields, with organization and client picked from lists, each with "Add new",
// and its team. The trip has its own Transport panel, right after it.
function projectPanel(
	project: ProjectType,
	base: Omit<PanelType, 'id' | 'name' | 'icon' | 'kind' | 'control'>
) {
	return {
		...base,
		id: crypto.randomUUID(),
		key: 'project',
		name: 'Project',
		icon: 'icon-[mdi--clipboard-text-outline]',
		kind: 'project',
		control: 'locked',
		owner: project.team[0] ?? '',
		assigned: project.team.slice(1),
		day: project.day,
		job: project.job,
		customerReference: project.customerReference ?? '',
		// Run 16 order (Justin, 2026-11-10): Title, Subtitle, Project Type, then who it is for. Run 19: no Location
		// here; where a project is comes from the facility of its first stop (Transport Mode panel). The
		// Organization and Customer lists are read live from the organization and the Customers page
		// (panel-body.svelte), so `options` here is only what they held when the project was made.
		fields: [
			field('Title', project.title),
			field('Subtitle', project.subtitle),
			field('Project Type', project.type, 'select', { options: PROJECT_TYPES }),
			field('Organization', ORGANIZATION.name, 'select', { options: [ORGANIZATION.name] }),
			field('Customer', project.client, 'select', { options: [...CLIENTS], isAddable: true })
		]
	} satisfies PanelType;
}

// What every panel starts from, its lists its own: two panels never share one.
function createBase() {
	return {
		isEnabled: true,
		isDraggable: false,
		fields: [],
		owner: '',
		assigned: [],
		days: [],
		groups: [],
		stops: [],
		items: []
	};
}

// What a panel row names (#186).
export type LookPanelRowType = Pick<
	PanelType,
	'id' | 'key' | 'name' | 'icon' | 'kind' | 'control' | 'isEnabled' | 'link' | 'grid'
>;

// A saved panel as the screens hold it, empty: the Project panel with its fields, the Transport Mode panel with one
// stop and the Items panel with one row to type into, as a new project's are. What the panels hold fills them after.
export function panelOf(row: LookPanelRowType): PanelType {
	const fields =
		row.kind === 'project'
			? projectPanel(
					{ title: '', subtitle: '', type: '', client: '', team: [] } as unknown as ProjectType,
					createBase()
				).fields
			: [];
	return {
		...row,
		isDraggable: row.control !== 'locked',
		fields,
		owner: '',
		assigned: [],
		days: [],
		groups: [],
		stops: row.kind === 'transport' ? [stopOf()] : [],
		items: row.kind === 'items' ? [itemOf()] : []
	};
}

// A new project before it is made: the same Project panel a project has, empty, with the signed-in person as its
// owner. The + sheet fills this in and `LookState.create` makes the project from it (run 16).
export function draftPanel(organization: string, owner: string): PanelType {
	const panel = projectPanel(
		{
			title: '',
			subtitle: '',
			type: '',
			client: '',
			location: '',
			team: [owner],
			day: todayIso()
		} as ProjectType,
		createBase()
	);
	for (const item of panel.fields)
		if (item.label === 'Organization')
			Object.assign(item, { value: organization, options: [organization] });
	return panel;
}

// An empty record for a page, with every field its form asks for.
export function draftOf(page: Exclude<DatasetType, 'projects'>) {
	if (page === 'customers')
		return {
			name: '',
			kind: '',
			icon: '',
			logo: '',
			city: '',
			code: '',
			contacts: []
		} satisfies ClientType as ClientType;
	if (page === 'team')
		return {
			rank: 9,
			name: '',
			title: '',
			label: '',
			role: 'team',
			phone: '',
			email: '',
			location: '',
			href: ''
		} satisfies TeamMemberType as TeamMemberType;
	if (page === 'transport')
		return {
			name: '',
			type: 'Sea',
			mode: 'Vessel',
			source: 'manual'
		} satisfies TransportType as TransportType;
	return { name: '', kind: 'Port', city: '' } satisfies FacilityType as FacilityType;
}

export function newPerson(): PersonnelType['people'][number] {
	return { id: crypto.randomUUID(), name: '', title: '', phone: '', email: '' };
}

// A company's people on the job, starting with one empty line to type into.
export function newPersonnel(): PersonnelType {
	return { id: crypto.randomUUID(), company: '', people: [newPerson()] };
}

export function newContact(): ContactType {
	return { id: crypto.randomUUID(), name: '', title: '', email: '', phone: '', photo: '' };
}

export function newPanel(count: number): PanelType {
	return {
		id: crypto.randomUUID(),
		// Run 19: there is no fixed Custom panel any more; Add panel makes one, and it can be removed. Its title is
		// typed at the top of the panel (#215).
		name: count > 1 ? `${CUSTOM_NAME} ${count}` : CUSTOM_NAME,
		icon: 'icon-[mdi--puzzle-outline]',
		kind: 'photos',
		control: 'remove',
		isEnabled: true,
		isDraggable: true,
		fields: [],
		owner: '',
		assigned: [],
		days: [],
		groups: [],
		stops: [],
		items: []
	};
}

// The side menu: the five pages (no Home since 2026-10-26 19:22), then Admin.
export const NAV = [
	...PAGES.map((id) => ({ id, label: DATASETS[id].label, icon: PAGE_ICONS[id] })),
	{
		id: 'admin',
		label: 'Admin',
		icon: 'icon-[mdi--shield-account]',
		children: ['Users', 'Organization', 'Trash']
	}
];

// Recent activity, the same in the bell and the menu (run 12 note 14): anything new or changed, of any page. Since
// run 16 it is read from the projects' and records' own `updated` stamps (look.records.ts `recentOf`).
export type RecentType = { page: DatasetType; name: string; note: string; id?: string };
