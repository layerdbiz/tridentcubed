// The save round trip for the organization's other lists (spec #179 Testing Decisions; #184): Transport Modes,
// Facilities, saved places and the organization's own details, through the mapper, the save command's work as an
// acting User, the in-process Postgres with the real schema and policies, and back. The helpers are look.mapper.test.ts's.
import { cityStateOf } from '../look.location';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vite-plus/test';
import { type RowType, toChanges, HELP, FACILITIES, TRANSPORTS } from '#lib/app';
import type { ActorType } from '#lib/app/server/db/claims.js';
import * as schema from '#lib/app/server/db/schema.js';
import { readRows, saveBatch } from '#lib/app/server/rows.js';
import { createTestSignIn } from '#lib/app/server/testing.js';
import { draftOf, type FacilityType, type TransportType } from '../look.data';
import { LookState } from '../look.state.svelte';
import { RowsState } from '#lib/app/rows/rows.state.svelte.js';
import { takeRows, toLookRows } from './look.mapper';
import { toFacilityId, toFacilityName, toTransportId, toTransportName } from './look.mapper.lists';

type TestType = Awaited<ReturnType<typeof createTestSignIn>>;

let test: TestType;
let team: ActorType;

beforeEach(async () => {
	test = await createTestSignIn();
	team = (await test.signIn('tom@tridentcubed.com')).actor;
});

async function open(actor: ActorType) {
	const rows = new RowsState();
	const look = new LookState(rows);
	takeRows(rows, await readRows(test.claims, actor));
	return { look, rows, confirmed: toLookRows(rows) };
}

async function save(
	device: { look: LookState; rows: RowsState; confirmed: RowType[] },
	actor: ActorType
) {
	const changes = toChanges(device.confirmed, toLookRows(device.rows));
	const result = await saveBatch(test.claims, actor, { changes });
	if (result.isSaved) device.confirmed = toLookRows(device.rows);
	return { result, changes };
}

async function signInAs(email: string, role: 'admin' | 'manager') {
	await test.db
		.insert(schema.accessGrant)
		.values({ email, organizationId: team.organizationId!, role });
	return (await test.signIn(email)).actor;
}

function addTransport(rows: RowsState, name: string, mode = 'Vessel') {
	const draft = draftOf('transport') as TransportType;
	draft.name = name;
	draft.mode = mode;
	expect(rows.add('transport', draft)).toBe(true);
}

function addFacility(rows: RowsState, name: string) {
	const draft = draftOf('facilities') as FacilityType;
	draft.name = name;
	draft.kind = 'Port';
	draft.city = 'Houston, TX';
	expect(rows.add('facilities', draft)).toBe(true);
}

const LIST_TABLES = [
	'transport',
	'facility',
	'place',
	'organization',
	'organization_details',
	'disclaimer_point'
];

// The rows of the tables this file is about (a member's first sign-in adds their own Team row, #185).
function listRows(rows: RowsState) {
	return toLookRows(rows).filter((row) => LIST_TABLES.includes(row.table));
}

// What a screen shows of a record, without the times only the server knows.
function shown<T extends { created?: string; updated?: string }>(item: T | undefined) {
	const { created: _created, updated: _updated, ...rest } = item ?? ({} as T);
	return rest;
}

function transportOf(rows: RowsState, name: string) {
	return shown(rows.transports.find((transport) => transport.name === name));
}

function facilityOf(rows: RowsState, name: string) {
	return shown(rows.facilities.find((facility) => facility.name === name));
}

describe('Transport Modes', () => {
	it('starts with the real ones the seed gives, each with its picture and particulars', async () => {
		const { rows } = await open(team);

		expect(rows.transports.map((each) => each.name).toSorted()).toEqual(
			TRANSPORTS.map((each) => each.name).toSorted()
		);
		expect(transportOf(rows, 'Jumbo Kinetic')).toMatchObject({
			type: 'Sea',
			mode: 'Vessel',
			photo: '/start/transport/jumbo-kinetic.jpg',
			details: { 'IMO number': '9634165', Flag: 'Netherlands' }
		});
	});

	it('saves a new one with its picture and particulars, and another member sees the same', async () => {
		const mine = await open(team);
		addTransport(mine.rows, 'MV Ocean Star');
		mine.rows.patch('transport', 'MV Ocean Star', {
			photo: '/files/6a1f3c2e-0b7d-4e5f-9a8b-1c2d3e4f5a6b',
			details: { 'IMO number': '9321483', Flag: 'Panama' }
		});

		const { result } = await save(mine, team);
		const theirs = await open((await test.signIn('mia@tridentcubed.com')).actor);

		expect(result).toEqual({ isSaved: true });
		expect(transportOf(theirs.rows, 'MV Ocean Star')).toEqual({
			id: expect.any(String),
			name: 'MV Ocean Star',
			type: 'Sea',
			mode: 'Vessel',
			source: 'manual',
			photo: '/files/6a1f3c2e-0b7d-4e5f-9a8b-1c2d3e4f5a6b',
			details: { 'IMO number': '9321483', Flag: 'Panama' }
		});
		expect(listRows(theirs.rows)).toEqual(listRows(mine.rows));
	});

	it('reads its type from its mode, and keeps only the particulars its mode has', async () => {
		const device = await open(team);
		addTransport(device.rows, 'Rig 7', 'Truck');
		device.rows.patch('transport', 'Rig 7', {
			details: { 'Plate number': 'TX 123', 'IMO number': 'not a truck’s' }
		});
		await save(device, team);
		device.rows.patch('transport', 'Rig 7', { mode: 'Plane', type: 'Air' });
		device.rows.patch('transport', 'Rig 7', {
			details: { 'Plate number': 'TX 123', Registration: 'N123TC' }
		});
		await save(device, team);

		const again = await open(team);

		expect(transportOf(again.rows, 'Rig 7')).toMatchObject({
			mode: 'Plane',
			type: 'Air',
			details: { Registration: 'N123TC' }
		});
	});

	it('keeps a renamed one as the same row, sends nothing more once saved, and moves a deleted one to the Trash', async () => {
		const device = await open(team);
		addTransport(device.rows, 'MV Ocean Star');
		await save(device, team);
		const id = toTransportId(device.rows, 'MV Ocean Star');

		device.rows.rename('transport', 'MV Ocean Star', 'MV Ocean Queen');
		await save(device, team);
		const renamed = await open(team);
		renamed.rows.removeRecord('transport', 'MV Ocean Queen');
		await save(renamed, team);
		const again = await open(team);
		const [row] = await test.db.select().from(schema.transport).where(eq(schema.transport.id, id!));

		expect(toTransportName(renamed.rows, id!)).toBe('MV Ocean Queen');
		expect(toChanges(renamed.confirmed, toLookRows(renamed.rows))).toEqual([]);
		expect(again.rows.transports.map((each) => each.name)).not.toContain('MV Ocean Queen');
		expect(toTransportName(again.rows, id!)).toBe('MV Ocean Queen');
		expect(row.deletedAt).toBeInstanceOf(Date);
	});

	it('refuses a second one with the same name whatever its capitals', async () => {
		const device = await open(team);
		const other = await open(team);
		addTransport(device.rows, 'MV Ocean Star');
		await save(device, team);
		addTransport(other.rows, 'mv ocean star');

		const { result } = await save(other, team);

		expect(result).toMatchObject({ isSaved: false, reason: 'mv ocean star is already there.' });
	});
});

describe('Facilities', () => {
	it('starts with the real ones the seed gives, each with its location and picture', async () => {
		const { rows } = await open(team);

		expect(rows.facilities.map((each) => each.name).toSorted()).toEqual(
			FACILITIES.map((each) => each.name).toSorted()
		);
		expect(facilityOf(rows, 'Port of Beaumont')).toMatchObject({
			kind: 'Port',
			city: '1225 Main St, Beaumont, TX 77701',
			photo: '/start/facility/port-of-beaumont.jpg'
		});
		// Every one's city is a saved place, so it shows on the map until its address is looked up (#320).
		for (const each of rows.facilities) expect(rows.placeOf(cityStateOf(each.city))).toBeDefined();
	});

	it('saves a new one with every field, an edit and a rename, and another member sees the same', async () => {
		const mine = await open(team);
		addFacility(mine.rows, 'Port of Houston');
		mine.rows.patch('facilities', 'Port of Houston', {
			city: '111 East Loop N, Houston, TX 77029',
			photo: '/files/7b2e4d3f-1c8e-4f6a-8b9c-2d3e4f5a6b7c',
			contact: 'Dana Wharf',
			phone: '+1 713 555 0100',
			email: 'dana@porthouston.example'
		});
		await save(mine, team);
		const id = toFacilityId(mine.rows, 'Port of Houston');
		mine.rows.rename('facilities', 'Port of Houston', 'Port Houston');
		mine.rows.patch('facilities', 'Port Houston', { kind: 'Depot' });

		const { changes } = await save(mine, team);
		const theirs = await open((await test.signIn('mia@tridentcubed.com')).actor);

		expect(changes.map(({ table, values }) => ({ table, values }))).toEqual([
			{ table: 'facility', values: { name: 'Port Houston', kind: 'Depot' } }
		]);
		expect(facilityOf(theirs.rows, 'Port Houston')).toEqual({
			id,
			name: 'Port Houston',
			kind: 'Depot',
			city: '111 East Loop N, Houston, TX 77029',
			photo: '/files/7b2e4d3f-1c8e-4f6a-8b9c-2d3e4f5a6b7c',
			contact: 'Dana Wharf',
			phone: '+1 713 555 0100',
			email: 'dana@porthouston.example'
		});
		expect(listRows(theirs.rows)).toEqual(listRows(mine.rows));
	});

	it('moves a deleted one to the Trash, where a project can still find its name, and frees the name', async () => {
		const device = await open(team);
		addFacility(device.rows, 'Port of Houston');
		await save(device, team);
		const id = toFacilityId(device.rows, 'Port of Houston');

		device.rows.removeRecord('facilities', 'Port of Houston');
		await save(device, team);
		const again = await open(team);
		addFacility(again.rows, 'Port of Houston');
		const { result } = await save(again, team);

		expect(toFacilityName(again.rows, id!)).toBe('Port of Houston');
		expect(result).toEqual({ isSaved: true });
		expect(
			again.rows.facilities
				.map((facility) => facility.name)
				.filter((name) => name === 'Port of Houston')
		).toEqual(['Port of Houston']);
	});
});

describe('places', () => {
	it('loads the starting places from the seed', async () => {
		const { rows } = await open(team);

		expect(rows.places).toHaveLength(30);
		expect(rows.placeOf('houston, tx')).toMatchObject({
			name: 'Houston, TX',
			lat: 29.7604,
			lng: -95.3698
		});
	});

	it('saves a picked place once, and offers it to every member', async () => {
		const mine = await open(team);
		const theirs = await open((await test.signIn('mia@tridentcubed.com')).actor);
		const paris = { name: 'Paris, France', lat: 48.8566, lng: 2.3522, detail: 'Paris, France' };

		mine.rows.keepPlace(paris);
		mine.rows.keepPlace({ ...paris, name: 'PARIS, FRANCE' });
		theirs.rows.keepPlace(paris);
		const first = await save(mine, team);
		const second = await save(theirs, team);
		const again = await open(team);

		expect(first.result).toEqual({ isSaved: true });
		expect(second.result).toEqual({ isSaved: true });
		expect(again.rows.places.filter((place) => place.name === 'Paris, France')).toEqual([
			{ ...paris, id: expect.any(String), created: expect.any(String) }
		]);
		expect(listRows(again.rows)).toEqual(listRows(mine.rows));
	});
});

describe('the organization', () => {
	it('loads its real details and disclaimer points from the seed', async () => {
		const { rows } = await open(team);

		expect(rows.organization).toMatchObject({
			name: 'Trident Cubed',
			address: '800 Town and Country, Ste 500, Houston, TX 77024',
			email: 'operations@tridentcubed.com',
			signoff: 'Best Regards,'
		});
		expect(rows.organization.disclaimer.points.map((point) => point.title)).toEqual([
			'Scope Limitation',
			'No Warranty',
			'Use Limitation',
			'Liability Limitation',
			'Accuracy of Information',
			'Right to Amend',
			'Legal Context',
			'No Endorsement'
		]);
	});

	it('saves an Admin’s changes to its name, details, points in order, closing line and sign-off', async () => {
		const admin = await signInAs('ada@tridentcubed.com', 'admin');
		const device = await open(admin);
		const { organization } = device.rows;
		const [first, second, third] = organization.disclaimer.points;

		device.rows.nameOrganization('Trident Cubed, LLC');
		organization.phone = '+1 409 000 0000';
		organization.disclaimer.points = [
			third,
			{ ...first, text: 'Seen, not taken apart.' },
			{ id: crypto.randomUUID(), title: 'Weather', text: 'Rain stops a survey.' }
		];
		organization.closing = 'Thank you.';
		organization.signoff = 'Kind regards,';
		const { result } = await save(device, admin);
		const again = await open(team);

		expect(result).toEqual({ isSaved: true });
		expect(again.rows.organization).toMatchObject({
			name: 'Trident Cubed, LLC',
			phone: '+1 409 000 0000',
			closing: 'Thank you.',
			signoff: 'Kind regards,'
		});
		expect(again.rows.organization.disclaimer.points).toEqual([
			third,
			{ ...first, text: 'Seen, not taken apart.' },
			{ id: expect.any(String), title: 'Weather', text: 'Rain stops a survey.' }
		]);
		expect(again.rows.organization.disclaimer.points).not.toContainEqual(second);
		expect(listRows(again.rows)).toEqual(listRows(device.rows));
	});

	it('saves a Manager’s changes to its disclaimer and sign-off (#303)', async () => {
		const manager = await signInAs('mia@tridentcubed.com', 'manager');
		const device = await open(manager);
		const { organization } = device.rows;
		const [first] = organization.disclaimer.points;

		organization.disclaimer.opening = 'Read this first.';
		organization.disclaimer.points[0].text = 'Seen, not taken apart.';
		organization.signoff = 'Oziel';
		const { result } = await save(device, manager);
		const again = await open(team);

		expect(result).toEqual({ isSaved: true });
		expect(again.rows.organization.disclaimer.opening).toBe('Read this first.');
		expect(again.rows.organization.disclaimer.points[0]).toEqual({
			...first,
			text: 'Seen, not taken apart.'
		});
		expect(again.rows.organization.signoff).toBe('Oziel');
	});

	it('refuses Team, on the server, and changes nothing', async () => {
		const changes = [
			(rows: RowsState) => rows.nameOrganization('Taken over'),
			(rows: RowsState) => (rows.organization.website = 'example.com'),
			(rows: RowsState) => rows.organization.disclaimer.points.pop(),
			(rows: RowsState) => (rows.organization.disclaimer.points[0].title = 'Changed')
		];

		for (const change of changes) {
			const device = await open(team);
			change(device.rows);

			const { result } = await save(device, team);

			expect(result).toMatchObject({
				isSaved: false,
				reason: 'Only an Admin or a Manager can change the organization.'
			});
		}
		const again = await open(team);

		expect(again.rows.organization.name).toBe('Trident Cubed');
		expect(again.rows.organization.website).toBe('tridentcubed.com');
		expect(again.rows.organization.disclaimer.points).toHaveLength(8);
		expect(again.rows.organization.disclaimer.points[0].title).toBe('Scope Limitation');
	});
});

describe('the Help text (#299)', () => {
	it('starts with one filled-in row per input, each key once', () => {
		expect(new Set(HELP.map((help) => help.key)).size).toBe(HELP.length);
		for (const help of HELP) expect(help.text.trim()).not.toBe('');
	});

	it('loads every input’s help from the seed by its key, and none for an input it has no row for', async () => {
		const { rows } = await open(team);

		expect(Object.keys(rows.help)).toHaveLength(HELP.length);
		expect(rows.helpOf('customer.code')).toBe(
			HELP.find((help) => help.key === 'customer.code')?.text
		);
		expect(rows.helpOf('no.such.input')).toBe('');
	});

	it('never goes out, and a row changed in the database shows on the next open', async () => {
		const device = await open(team);
		expect(toLookRows(device.rows).some((row) => row.table === 'help_text')).toBe(false);

		await test.db
			.update(schema.helpText)
			.set({ text: 'Changed in the database.' })
			.where(eq(schema.helpText.key, 'project.title'));

		expect(device.rows.helpOf('project.title')).not.toBe('Changed in the database.');
		expect((await open(team)).rows.helpOf('project.title')).toBe('Changed in the database.');
	});
});

describe('Row Level Security', () => {
	it('keeps another organization’s transports, facilities, places and details from it', async () => {
		const device = await open(team);
		addTransport(device.rows, 'MV Ocean Star');
		addFacility(device.rows, 'Port of Houston');
		await save(device, team);
		const elsewhere = { userId: team.userId, organizationId: crypto.randomUUID() };
		await test.db
			.insert(schema.organization)
			.values({ id: elsewhere.organizationId, name: 'Elsewhere', slug: 'elsewhere' });

		const seen = await test.claims.run(elsewhere, async (tx) => ({
			transports: await tx.select().from(schema.transport),
			facilities: await tx.select().from(schema.facility),
			places: await tx.select().from(schema.place),
			details: await tx.select().from(schema.organizationDetails),
			points: await tx.select().from(schema.disclaimerPoint)
		}));

		expect(seen).toEqual({ transports: [], facilities: [], places: [], details: [], points: [] });
	});
});
