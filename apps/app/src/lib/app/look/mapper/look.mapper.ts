// The mapper (glossary "How the app saves"; spec #179; #183): the screens' state (RowsState) as rows, and rows back
// into that state. It is the only code that knows both shapes. The screens keep naming records by name, as the look
// prototype does; rows hold ids, and this is where one becomes the other.
//
// `toLookRows` must give back exactly what `takeRows` took in (order included), so the sync loop's difference after a
// load is empty. A new table adds its part to both, and a round trip to `look.mapper.test.ts`.
import { toDeviceKind } from '#lib/app/presence/presence.utils.js';
import type { RowType, SavedRowType } from '#lib/app/rows/rows.schema.js';
import {
	type ClientType,
	type ContactType,
	createdDayOf,
	panelOf,
	type PanelType,
	type PersonnelType,
	type TranslationType,
	type ProjectType,
	resetCustomers,
	resetPeople,
	type StatusType
} from '../look.data';
import { FROZEN, percentOf } from '../look.state.svelte';
import type { RowsState } from '#lib/app/rows/rows.state.svelte.js';
import { takeListRows, toListRows } from './look.mapper.lists';
import { takePhotos, toPhotoRows } from './look.mapper.photos';
import { stopsByProject, takePanelRows, toPanelRows, toTrip } from './look.mapper.trip';
import { byPosition, text, toRecordId, toRecordName, toStamp } from './look.mapper.utils';
import { customerOf } from '../look.records';
import { fromSaved, toSaved } from '#lib/app/panel/panel.spreadsheet.js';
import { upgradeOperations } from './look.mapper.stages';
import type { TeamMemberType } from '../look.team';

/** The screens' state as rows: every table the state holds, parents before their children. */
export function toLookRows(state: RowsState): RowType[] {
	const rows: RowType[] = [];
	for (const name of state.customers) {
		const customer = customerOf(state, name);
		if (!customer.id) continue;
		rows.push({
			table: 'customer',
			id: customer.id,
			values: {
				name: customer.name,
				code: customer.code ?? '',
				types: customer.kind ?? '',
				icon: customer.icon ?? '',
				logo: customer.logo ?? '',
				picture: customer.photo ?? '',
				city: customer.city ?? '',
				email: customer.email ?? '',
				phone: customer.phone ?? '',
				website: customer.website ?? ''
			}
		});
		for (const [position, contact] of (customer.contacts ?? []).entries())
			rows.push({
				table: 'contact',
				id: contact.id,
				values: {
					customerId: customer.id,
					position,
					name: contact.name,
					title: contact.title,
					email: contact.email,
					phone: contact.phone,
					photo: contact.photo
				}
			});
	}
	rows.push(...toTeamRows(state));
	rows.push(...toListRows(state));
	rows.push(...toProjectRows(state));
	return rows;
}

// Team records (#185). The User a record is and when they were last seen are the server's to set, so they load
// (takeRows) but are never sent.
function toTeamRows(state: RowsState): RowType[] {
	return state.members
		.filter((member) => member.id)
		.map((member) => ({
			table: 'team',
			id: member.id!,
			values: {
				name: member.name,
				title: member.title,
				labels: member.label,
				role: member.role,
				phone: member.phone,
				email: member.email,
				location: member.location,
				photo: member.photo ?? '',
				link: member.href ?? '',
				rank: member.rank
			}
		}));
}

function toContact(row: SavedRowType): ContactType {
	const { values } = row;
	return {
		id: row.id,
		name: text(values, 'name'),
		title: text(values, 'title'),
		email: text(values, 'email'),
		phone: text(values, 'phone'),
		photo: text(values, 'photo')
	};
}

function toCustomer(row: SavedRowType, contacts: ContactType[]): ClientType {
	const { values } = row;
	return {
		id: row.id,
		name: text(values, 'name'),
		kind: text(values, 'types'),
		icon: text(values, 'icon'),
		logo: text(values, 'logo'),
		city: text(values, 'city'),
		code: text(values, 'code'),
		email: text(values, 'email'),
		phone: text(values, 'phone'),
		website: text(values, 'website'),
		photo: text(values, 'picture'),
		contacts,
		created: toStamp(row.createdAt),
		updated: toStamp(row.updatedAt)
	};
}

function toMember(row: SavedRowType): TeamMemberType {
	const { values } = row;
	return {
		id: row.id,
		userId: values.userId ? String(values.userId) : undefined,
		rank: Number(values.rank ?? 3),
		name: text(values, 'name'),
		title: text(values, 'title'),
		label: text(values, 'labels'),
		role: (text(values, 'role') || 'team') as TeamMemberType['role'],
		phone: text(values, 'phone'),
		email: text(values, 'email'),
		location: text(values, 'location'),
		href: text(values, 'link'),
		photo: text(values, 'photo'),
		created: toStamp(row.createdAt),
		updated: toStamp(row.updatedAt),
		seen: values.lastSeen ? String(values.lastSeen) : undefined,
		since: values.onlineSince ? String(values.onlineSince) : undefined,
		device: toDeviceKind(values.device),
		deviceName: values.deviceName ? String(values.deviceName) : undefined
	};
}

// The server's Team records into the state. The signed-in person is in the app now, so their dot is green whatever
// the server last stamped.
function takeTeam(state: RowsState, rows: SavedRowType[]) {
	const members = rows.filter((row) => row.table === 'team');
	const live = members.filter((row) => !row.deletedAt).map(toMember);
	const trashed = members.filter((row) => row.deletedAt).map(toMember);
	const self = live.find((member) => state.userId && member.userId === state.userId);
	if (self) self.seen = new Date().toISOString();
	resetPeople([...trashed, ...live], self?.name);
	state.members = live;
	state.trashed.team = trashed;
}

/** The server's rows into the screens' state, in place of what it held for those tables. Hands back the projects
 * that left the lists (someone moved them to the Trash). */
export function takeRows(state: RowsState, rows: SavedRowType[]) {
	const contacts = new Map<string, SavedRowType[]>();
	for (const row of rows)
		if (row.table === 'contact') {
			const customerId = text(row.values, 'customerId');
			contacts.set(customerId, [...(contacts.get(customerId) ?? []), row]);
		}
	const customers = rows
		.filter((row) => row.table === 'customer')
		.map((row) => ({
			isTrashed: Boolean(row.deletedAt),
			customer: toCustomer(
				row,
				(contacts.get(row.id) ?? [])
					.sort((a, b) => Number(a.values.position) - Number(b.values.position))
					.map(toContact)
			)
		}));
	const live = customers.filter((item) => !item.isTrashed).map((item) => item.customer);
	const trashed = customers.filter((item) => item.isTrashed).map((item) => item.customer);
	resetCustomers(live, trashed);
	state.added = live;
	state.customers = live.map((customer) => customer.name);
	state.trashed.customers = trashed;
	takeTeam(state, rows);
	takeListRows(state, rows);
	return takeProjects(state, rows);
}

/** A customer's id from the name the screens use, in the Trash or not (#186: a project's customer). */
export function toCustomerId(state: RowsState, name: string) {
	return toRecordId(state.added, state.trashed.customers, name);
}

/** The name the screens use for a customer's id, in the Trash or not. */
export function toCustomerName(state: RowsState, id: string) {
	return toRecordName(state.added, state.trashed.customers, id);
}

/** A Team record's id from the name the screens use, in the Trash or not (#186: a project's Team Lead and team). */
export function toTeamId(state: RowsState, name: string) {
	return toRecordId(state.members, state.trashed.team, name);
}

/** The name the screens use for a Team record's id, in the Trash or not. */
export function toTeamName(state: RowsState, id: string) {
	return toRecordName(state.members, state.trashed.team, id);
}

// Projects (#186). A project's row holds what its Project panel holds, with its customer, contact and Team Lead by
// id; its Team Assigned are rows of their own. The lists load every project and its Team Assigned; a project's
// personnel and panels load when it opens (`takeProject`), and only a project whose panels have loaded sends them.
// A project whose panels have not loaded saves as the server last gave it, but for its status and percent, the only
// things the lists change.

const PROJECT_COLUMNS = [
	'title',
	'subtitle',
	'projectType',
	'customerId',
	'contactId',
	'teamLeadId',
	'location',
	'status',
	'progress',
	'day',
	'job',
	'customerReference',
	'introduction'
];

function fieldOf(panel: PanelType, label: string) {
	return panel.fields.find((field) => field.label === label)?.value ?? '';
}

// What a project saves of its Project panel: as typed, its customer and Team Lead by id. No Job Sequence Number
// (a new project, or one cleared) asks the server for the next (#217).
function toPanelValues(state: RowsState, panel: PanelType, project: ProjectType) {
	return {
		title: fieldOf(panel, 'Title'),
		subtitle: fieldOf(panel, 'Subtitle'),
		projectType: fieldOf(panel, 'Project Type'),
		customerId: toCustomerId(state, fieldOf(panel, 'Customer')) ?? null,
		contactId: panel.contact ?? null,
		teamLeadId: toTeamId(state, panel.owner) ?? null,
		day: panel.day || createdDayOf(project),
		job: panel.job ?? null,
		customerReference: panel.customerReference?.trim() ?? '',
		introduction: panel.introduction?.trim() ?? ''
	};
}

function toProjectRows(state: RowsState): RowType[] {
	const rows: RowType[] = [];
	const teamRowIds = new Map<string, string>();
	// Oldest first, as they were made: a batch that makes several projects gives their J counts in that order.
	for (const project of [...state.projects].reverse()) {
		const panels = state.workspaces[project.id];
		const own = panels?.find((panel) => panel.kind === 'project');
		const saved = state.fromServer[project.id];
		const isFrozen = FROZEN.includes(project.status);
		// A frozen project keeps the percent it was frozen at: nothing in it may change.
		const progress = panels && !isFrozen ? percentOf(panels, state) : project.progress;
		const values = {
			...Object.fromEntries(PROJECT_COLUMNS.map((column) => [column, saved?.values[column]])),
			day: createdDayOf(project),
			...(own ? toPanelValues(state, own, project) : {}),
			location: own ? project.location : (saved?.values.location ?? project.location),
			status: project.status,
			progress
		};
		rows.push({ table: 'project', id: project.id, values });
		if (!own) {
			rows.push(...(saved?.team ?? []), ...(saved?.stops ?? []));
			continue;
		}
		// The Team Assigned: one row per Team record, in order. A record assigned again after being taken off is a
		// new row, so its old one stays in the Trash.
		const assigned = [...new Set(own.assigned)]
			.map((name) => toTeamId(state, name))
			.filter((id): id is string => Boolean(id));
		for (const [position, teamId] of assigned.entries()) {
			const key = `${project.id}/${teamId}`;
			const id = state.teamRowIds.get(key) ?? crypto.randomUUID();
			teamRowIds.set(key, id);
			rows.push({
				table: 'project_team',
				id,
				values: { projectId: project.id, teamId, position }
			});
		}
		rows.push(...toPersonnelRows(project.id, own.personnel ?? []));
		rows.push(...toTranslationRows(project.id, own.translations ?? []));
		for (const [position, panel] of panels.entries())
			rows.push({
				table: 'panel',
				id: panel.id,
				values: {
					projectId: project.id,
					kind: panel.kind,
					key: panel.key ?? '',
					name: panel.name,
					icon: panel.icon,
					control: panel.control,
					isEnabled: panel.isEnabled,
					position,
					link: panel.link?.trim() ?? '',
					grid: toSaved(panel.grid)
				}
			});
		// #189: a photo panel's groups and photos.
		for (const panel of panels)
			if (panel.kind === 'photos') rows.push(...toPhotoRows(project.id, panel));
		for (const panel of panels) rows.push(...toPanelRows(state, project.id, panel));
	}
	// Only the assignments on screen keep their ids; one taken off and put back gets a new one.
	for (const key of state.teamRowIds.keys()) {
		const projectId = key.split('/')[0];
		if (state.workspaces[projectId] && !teamRowIds.has(key)) state.teamRowIds.delete(key);
	}
	for (const [key, id] of teamRowIds) state.teamRowIds.set(key, id);
	return rows;
}

function toPersonnelRows(projectId: string, personnel: PersonnelType[]): RowType[] {
	const rows: RowType[] = [];
	for (const [position, company] of personnel.entries()) {
		rows.push({
			table: 'personnel_company',
			id: company.id,
			values: { projectId, position, company: company.company }
		});
		for (const [index, person] of company.people.entries())
			rows.push({
				table: 'personnel_person',
				id: person.id,
				values: {
					projectId,
					companyId: company.id,
					position: index,
					name: person.name,
					title: person.title,
					phone: person.phone,
					email: person.email
				}
			});
	}
	return rows;
}

function toRow(row: RowType): RowType {
	return { table: row.table, id: row.id, values: { ...row.values } };
}

function toAssigned(state: RowsState, team: RowType[]) {
	return [...team]
		.sort(byPosition)
		.map((row) => toTeamName(state, String(row.values.teamId)))
		.filter((name): name is string => Boolean(name));
}

// The Project panel as a project row and its Team Assigned rows say: what is typed, who the customer and the Team
// Lead are by name, and the Team Assigned in order.
function fillProjectPanel(
	state: RowsState,
	panel: PanelType,
	values: Record<string, unknown>,
	team: RowType[]
) {
	const set = (label: string, value: string) => {
		const field = panel.fields.find((item) => item.label === label);
		if (field && field.value !== value) field.value = value;
	};
	set('Title', text(values, 'title'));
	set('Subtitle', text(values, 'subtitle'));
	set('Project Type', text(values, 'projectType'));
	set('Organization', state.organization.name);
	set(
		'Customer',
		values.customerId ? (toCustomerName(state, String(values.customerId)) ?? '') : ''
	);
	panel.contact = values.contactId ? String(values.contactId) : undefined;
	panel.day = text(values, 'day') || undefined;
	panel.job = values.job ? Number(values.job) : undefined;
	panel.customerReference = text(values, 'customerReference');
	panel.introduction = text(values, 'introduction');
	panel.owner = values.teamLeadId ? (toTeamName(state, String(values.teamLeadId)) ?? '') : '';
	panel.assigned = toAssigned(state, team);
}

// One project's row as the lists show it.
function toProject(
	state: RowsState,
	row: SavedRowType,
	team: RowType[],
	stops: RowType[]
): ProjectType {
	const { values } = row;
	const lead = values.teamLeadId ? toTeamName(state, String(values.teamLeadId)) : undefined;
	const status = (text(values, 'status') || 'Draft') as StatusType;
	const statusBeforeSent = text(values, 'statusBeforeSent') as StatusType | '';
	return {
		id: row.id,
		title: text(values, 'title').trim() || 'Untitled project',
		subtitle: text(values, 'subtitle'),
		type: text(values, 'projectType'),
		client: values.customerId ? (toCustomerName(state, String(values.customerId)) ?? '') : '',
		stops: toTrip(state, stops),
		location: text(values, 'location'),
		created: toStamp(row.createdAt),
		updated: toStamp(row.updatedAt),
		status,
		before: status === 'Sent' && statusBeforeSent ? statusBeforeSent : undefined,
		team: [lead, ...toAssigned(state, team)].filter((name): name is string => Boolean(name)),
		progress: Number(values.progress ?? 0),
		day: text(values, 'day') || undefined,
		job: values.job ? Number(values.job) : undefined,
		customerReference: text(values, 'customerReference'),
		createdBy: values.createdBy ? String(values.createdBy) : undefined
	};
}

function teamOf(rows: SavedRowType[]) {
	const team = new Map<string, RowType[]>();
	for (const row of rows)
		if (row.table === 'project_team' && !row.deletedAt) {
			const projectId = text(row.values, 'projectId');
			team.set(projectId, [...(team.get(projectId) ?? []), toRow(row)]);
		}
	return team;
}

// Takes one project's row, its Team Assigned rows and its trip's stops (#188) into the lists, and into its Project
// panel when it has loaded.
function takeProjectRow(state: RowsState, row: SavedRowType, team: RowType[], stops: RowType[]) {
	state.fromServer[row.id] = { values: { ...row.values }, team, stops: stops.map(toRow) };
	if (row.values.job) state.serverJobs.set(row.id, Number(row.values.job));
	for (const key of state.teamRowIds.keys())
		if (key.startsWith(`${row.id}/`)) state.teamRowIds.delete(key);
	for (const item of team) state.teamRowIds.set(`${row.id}/${String(item.values.teamId)}`, item.id);
	const own = state.workspaces[row.id]?.find((panel) => panel.kind === 'project');
	if (own) fillProjectPanel(state, own, row.values, team);
	return toProject(state, row, team, stops);
}

// The server's projects into the lists, newest first. A project gone from the server (someone moved it to the
// Trash) leaves the lists; the ones that left are handed back, so the screen showing one can say so (#497).
function takeProjects(state: RowsState, rows: SavedRowType[]) {
	const team = teamOf(rows);
	const stops = stopsByProject(rows);
	const projects = rows
		.filter((row) => row.table === 'project' && !row.deletedAt)
		.map((row) => takeProjectRow(state, row, team.get(row.id) ?? [], stops.get(row.id) ?? []))
		.reverse();
	const ids = new Set(projects.map((project) => project.id));
	for (const id of Object.keys(state.workspaces)) if (!ids.has(id)) delete state.workspaces[id];
	for (const id of Object.keys(state.fromServer)) if (!ids.has(id)) delete state.fromServer[id];
	const lost = state.projects.filter((project) => !ids.has(project.id));
	state.projects = projects;
	return lost;
}

/**
 * One project's rows (`fetchProject`) into the screens: its row and Team Assigned when they come along, its
 * personnel, and its panels in order, in place of what the screens held of it.
 */
export function takeProject(state: RowsState, projectId: string, rows: SavedRowType[]) {
	const row = rows.find((item) => item.table === 'project' && item.id === projectId);
	if (row) {
		const project = takeProjectRow(
			state,
			row,
			teamOf(rows).get(projectId) ?? [],
			stopsByProject(rows).get(projectId) ?? []
		);
		const index = state.projects.findIndex((item) => item.id === projectId);
		if (index < 0) state.projects.unshift(project);
		else state.projects[index] = project;
	}
	const panels = rows
		.filter((item) => item.table === 'panel')
		.sort(byPosition)
		.map((item) =>
			panelOf({
				id: item.id,
				key: text(item.values, 'key') || undefined,
				name: text(item.values, 'name'),
				icon: text(item.values, 'icon'),
				kind: text(item.values, 'kind') as PanelType['kind'],
				control: text(item.values, 'control') as PanelType['control'],
				isEnabled: Boolean(item.values.isEnabled),
				link: text(item.values, 'link'),
				grid: fromSaved(text(item.values, 'grid'))
			})
		);
	const own = panels.find((panel) => panel.kind === 'project');
	const saved = state.fromServer[projectId];
	if (own && saved) fillProjectPanel(state, own, saved.values, saved.team);
	if (own) {
		own.personnel = toPersonnel(rows);
		own.translations = toTranslations(rows);
	}
	// #189: a photo panel's groups and photos.
	for (const panel of panels) if (panel.kind === 'photos') takePhotos(panel, rows);
	// #215: a project from before stages gets its Operations panel as it opens; the sync loop then saves that. A
	// Sent, Complete or Archived project takes no change, so it stays as it was.
	const status = saved ? text(saved.values, 'status') : '';
	if (status && !FROZEN.includes(status as StatusType))
		for (const panel of panels) upgradeOperations(panel);
	// What the panels hold (#188). The stops come with the project's row; while a change waits to be sent only the
	// rows inside it come, and the stops stay as the lists last gave them.
	const inside = row ? rows : [...rows, ...(saved?.stops ?? [])];
	for (const panel of panels) takePanelRows(state, panel, inside);
	state.workspaces[projectId] = panels;
}

// #360: the English the report prints for texts typed in Spanish, one row per text, in order.
function toTranslationRows(projectId: string, translations: TranslationType[]): RowType[] {
	return translations.map((translation, position) => ({
		table: 'translation',
		id: translation.id,
		values: { projectId, position, source: translation.source, english: translation.english }
	}));
}

function toTranslations(rows: SavedRowType[]): TranslationType[] {
	return rows
		.filter((row) => row.table === 'translation')
		.sort(byPosition)
		.map((row) => ({
			id: row.id,
			source: text(row.values, 'source'),
			english: text(row.values, 'english')
		}));
}

function toPersonnel(rows: SavedRowType[]): PersonnelType[] {
	const people = rows.filter((row) => row.table === 'personnel_person').sort(byPosition);
	return rows
		.filter((row) => row.table === 'personnel_company')
		.sort(byPosition)
		.map((company) => ({
			id: company.id,
			company: text(company.values, 'company'),
			people: people
				.filter((person) => person.values.companyId === company.id)
				.map((person) => ({
					id: person.id,
					name: text(person.values, 'name'),
					title: text(person.values, 'title'),
					phone: text(person.values, 'phone'),
					email: text(person.values, 'email')
				}))
		}));
}

/**
 * The columns the server sets, from an applied batch (a new project's J count, or the next one after its customer
 * or Project Creation Date changed), into the screens. The Project panel takes the J count too, unless someone
 * typed another while the batch was on its way (#217).
 */
export function takeReads(state: RowsState, reads: RowType[]) {
	for (const read of reads) {
		if (read.table !== 'project') continue;
		const project = state.projects.find((item) => item.id === read.id);
		const saved = state.fromServer[read.id];
		if (read.values.job) {
			const job = Number(read.values.job);
			const own = state.workspaces[read.id]?.find((panel) => panel.kind === 'project');
			const before = state.serverJobs.get(read.id);
			if (own && (own.job === undefined || own.job === before)) own.job = job;
			if (project && (!own || own.job === job)) project.job = job;
			state.serverJobs.set(read.id, job);
		}
		if (project && read.values.createdBy) project.createdBy = String(read.values.createdBy);
		if (saved) Object.assign(saved.values, read.values);
	}
}

/** Whether a row is one of a project's (the project itself, or any row inside it): what opening it reloads. */
export function isOfProject(projectId: string) {
	return (row: RowType) =>
		(row.table === 'project' && row.id === projectId) || row.values.projectId === projectId;
}
