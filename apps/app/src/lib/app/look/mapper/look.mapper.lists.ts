// The mapper's part for the organization's other lists (#184): Transport Modes, Facilities, saved places and the
// organization's own details (its name, letterhead, wording and disclaimer points), and the inputs' Help text (#299),
// which only comes in. `toListRows` and `takeListRows` are called by look.mapper.ts's `toRows` and `takeRows`; the same
// rule holds: what goes out comes back equal.
import type { RowType, SavedRowType } from '#lib/app/rows/rows.schema.js';
import type { AddressPartsType } from '@layerd/ui';
import {
	type DatasetType,
	type FacilityKindType,
	type FacilityType,
	PARTICULARS,
	type TransportType,
	typeOfMode
} from '../look.data';
import { ORGANIZATION, type OrganizationType } from '#lib/app/start/organization.js';
import { knowPlaces } from '../look.location';
import type { RowsState } from '#lib/app/rows/rows.state.svelte.js';
import type { MapPlaceType } from '#lib/app/map/map.data.js';
import type { MenuPinType } from '#lib/app/menu/menu.pins.js';
import type { SeenType } from '../look.seen';
import { text, toRecordId, toRecordName, toStamp } from './look.mapper.utils';

/**
 * A Transport Mode's particulars as saved: only the ones its mode has and that are filled in, in its mode's order.
 * The database keeps a map in its own key order, so the order is made here, both ways.
 */
export function toParticulars(mode: string, details: Record<string, string> | undefined) {
	const particulars: Record<string, string> = {};
	for (const label of PARTICULARS[mode] ?? []) {
		const value = details?.[label] ?? '';
		if (value) particulars[label] = value;
	}
	return particulars;
}

function toOrganizationRows(organization: OrganizationType): RowType[] {
	const rows: RowType[] = [];
	if (organization.id)
		rows.push({ table: 'organization', id: organization.id, values: { name: organization.name } });
	const { detailsId } = organization;
	if (!detailsId) return rows;
	rows.push({
		table: 'organization_details',
		id: detailsId,
		values: {
			logo: organization.logo,
			address: organization.address,
			phone: organization.phone,
			email: organization.email,
			groupEmail: organization.groupEmail,
			website: organization.website,
			disclaimerOpening: organization.disclaimer.opening,
			disclaimerNote: organization.disclaimer.note,
			closing: organization.closing,
			signoff: organization.signoff
		}
	});
	for (const [position, point] of organization.disclaimer.points.entries())
		rows.push({
			table: 'disclaimer_point',
			id: point.id,
			values: { detailsId, position, title: point.title, text: point.text }
		});
	return rows;
}

/** The lists' part of the screens' state as rows. A record with no id yet is not one the server knows. */
export function toListRows(state: RowsState): RowType[] {
	const rows: RowType[] = [];
	for (const transport of state.transports)
		if (transport.id)
			rows.push({
				table: 'transport',
				id: transport.id,
				values: {
					name: transport.name,
					mode: transport.mode,
					picture: transport.photo ?? '',
					source: transport.source,
					particulars: toParticulars(transport.mode, transport.details)
				}
			});
	for (const facility of state.facilities)
		if (facility.id)
			rows.push({
				table: 'facility',
				id: facility.id,
				values: {
					name: facility.name,
					kind: facility.kind,
					city: facility.city ?? '',
					picture: facility.photo ?? '',
					contactName: facility.contact ?? '',
					phone: facility.phone ?? '',
					email: facility.email ?? ''
				}
			});
	for (const place of state.places)
		if (place.id)
			rows.push({
				table: 'place',
				id: place.id,
				values: {
					name: place.name,
					latitude: place.lat,
					longitude: place.lng,
					detail: place.detail ?? '',
					parts: place.parts ?? null
				}
			});
	rows.push(...toOrganizationRows(state.organization));
	for (const pin of state.pins)
		rows.push({
			table: 'pinned',
			id: pin.id,
			values: { page: pin.page, recordId: pin.recordId, pinnedAt: pin.at }
		});
	for (const each of state.seen)
		rows.push({ table: 'seen', id: each.id, values: { line: each.line, seenAt: each.at } });
	return rows;
}

// What the signed-in person has seen (#403), oldest first; Row Level Security sends nobody else's.
function toSeen(rows: SavedRowType[]): SeenType[] {
	return rows
		.filter((row) => row.table === 'seen' && !row.deletedAt)
		.map((row) => ({
			id: row.id,
			line: text(row.values, 'line'),
			at: text(row.values, 'seenAt') || row.createdAt
		}));
}

// The signed-in person's pins (#346), newest first; Row Level Security sends nobody else's.
function toPins(rows: SavedRowType[]): MenuPinType[] {
	return rows
		.filter((row) => row.table === 'pinned' && !row.deletedAt)
		.map((row) => ({
			id: row.id,
			page: text(row.values, 'page') as DatasetType,
			recordId: text(row.values, 'recordId'),
			at: text(row.values, 'pinnedAt') || row.createdAt
		}))
		.toSorted((a, b) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id));
}

function toTransport(row: SavedRowType): TransportType {
	const { values } = row;
	const mode = text(values, 'mode');
	return {
		id: row.id,
		name: text(values, 'name'),
		type: typeOfMode(mode) ?? 'Sea',
		mode,
		source: text(values, 'source') === 'api' ? 'api' : 'manual',
		photo: text(values, 'picture'),
		details: toParticulars(mode, values.particulars as Record<string, string> | undefined),
		created: toStamp(row.createdAt),
		updated: toStamp(row.updatedAt)
	};
}

function toFacility(row: SavedRowType): FacilityType {
	const { values } = row;
	return {
		id: row.id,
		name: text(values, 'name'),
		kind: text(values, 'kind') as FacilityKindType,
		city: text(values, 'city'),
		photo: text(values, 'picture'),
		contact: text(values, 'contactName'),
		phone: text(values, 'phone'),
		email: text(values, 'email'),
		created: toStamp(row.createdAt),
		updated: toStamp(row.updatedAt)
	};
}

function toPlace(row: SavedRowType): MapPlaceType {
	const { values } = row;
	return {
		id: row.id,
		name: text(values, 'name'),
		lat: Number(values.latitude),
		lng: Number(values.longitude),
		detail: text(values, 'detail'),
		parts: (values.parts as AddressPartsType | null) ?? undefined,
		created: toStamp(row.createdAt)
	};
}

// The organization as the screens hold it. Before its rows load (or for a Guest) it is Trident Cubed's starting one.
function toOrganization(rows: SavedRowType[]): OrganizationType {
	const found = rows.find((row) => row.table === 'organization');
	const details = rows.find((row) => row.table === 'organization_details');
	if (!found) return structuredClone(ORGANIZATION);
	const name = text(found.values, 'name');
	if (!details) return { ...structuredClone(ORGANIZATION), id: found.id, name };
	const { values } = details;
	const points = rows
		.filter((row) => row.table === 'disclaimer_point' && row.values.detailsId === details.id)
		.sort((a, b) => Number(a.values.position) - Number(b.values.position))
		.map((row) => ({
			id: row.id,
			title: text(row.values, 'title'),
			text: text(row.values, 'text')
		}));
	return {
		id: found.id,
		detailsId: details.id,
		name,
		logo: text(values, 'logo'),
		address: text(values, 'address'),
		phone: text(values, 'phone'),
		email: text(values, 'email'),
		groupEmail: text(values, 'groupEmail'),
		website: text(values, 'website'),
		disclaimer: {
			opening: text(values, 'disclaimerOpening'),
			points,
			note: text(values, 'disclaimerNote')
		},
		closing: text(values, 'closing'),
		signoff: text(values, 'signoff')
	};
}

// The Help text of every input by its key (#299). The screens only read it: no row of it ever goes out.
function toHelp(rows: SavedRowType[]): Record<string, string> {
	const help: Record<string, string> = {};
	for (const row of rows)
		if (row.table === 'help_text' && !row.deletedAt) {
			const text = String(row.values.text ?? '').trim();
			if (text) help[String(row.values.key)] = text;
		}
	return help;
}

/** The server's rows of the lists into the screens' state, in place of what it held for them. */
export function takeListRows(state: RowsState, rows: SavedRowType[]) {
	const transports = rows.filter((row) => row.table === 'transport');
	const facilities = rows.filter((row) => row.table === 'facility');
	state.transports = transports.filter((row) => !row.deletedAt).map(toTransport);
	state.trashed.transports = transports.filter((row) => row.deletedAt).map(toTransport);
	state.facilities = facilities.filter((row) => !row.deletedAt).map(toFacility);
	state.trashed.facilities = facilities.filter((row) => row.deletedAt).map(toFacility);
	state.places = rows.filter((row) => row.table === 'place' && !row.deletedAt).map(toPlace);
	knowPlaces(state.places);
	state.organization = toOrganization(rows);
	state.help = toHelp(rows);
	state.pins = toPins(rows);
	state.seen = toSeen(rows);
}

/** A Transport Mode's id from the name the screens use, in the Trash or not (#188: a stop's transport). */
export function toTransportId(state: RowsState, name: string) {
	return toRecordId(state.transports, state.trashed.transports, name);
}

/** The name the screens use for a Transport Mode's id, in the Trash or not. */
export function toTransportName(state: RowsState, id: string) {
	return toRecordName(state.transports, state.trashed.transports, id);
}

/** A Facility's id from the name the screens use, in the Trash or not (#188: a stop's facility). */
export function toFacilityId(state: RowsState, name: string) {
	return toRecordId(state.facilities, state.trashed.facilities, name);
}

/** The name the screens use for a Facility's id, in the Trash or not. */
export function toFacilityName(state: RowsState, id: string) {
	return toRecordName(state.facilities, state.trashed.facilities, id);
}
