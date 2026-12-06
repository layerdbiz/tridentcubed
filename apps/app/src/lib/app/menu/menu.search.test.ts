// The menu's search (#345): what the search pop-up lists. Before anything is typed, the things changed last; once
// something is, what it finds, in one group per page with names first. A place shows as its city and state only.
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import {
	type ClientType,
	draftOf,
	draftPanel,
	type FacilityType,
	type TransportType,
	LookState,
	RowsState
} from '#lib/app';
import { searchOf } from './menu.search';

function addCustomer(state: RowsState, name: string, city = '', kind = '') {
	const draft = draftOf('customers') as ClientType;
	draft.name = name;
	draft.city = city;
	draft.kind = kind;
	expect(state.add('customers', draft)).toBe(true);
}

function addTransport(state: RowsState, name: string, mode = 'Vessel') {
	const draft = draftOf('transport') as TransportType;
	draft.name = name;
	draft.mode = mode;
	expect(state.add('transport', draft)).toBe(true);
}

function addFacility(state: RowsState, name: string, city = 'Houston, TX') {
	const draft = draftOf('facilities') as FacilityType;
	draft.name = name;
	draft.kind = 'Port';
	draft.city = city;
	expect(state.add('facilities', draft)).toBe(true);
}

function addProject(look: LookState, state: RowsState, title: string, customer = '') {
	const draft = draftPanel(state.organization.name, '');
	draft.fields.find((field) => field.label === 'Title')!.value = title;
	draft.fields.find((field) => field.label === 'Customer')!.value = customer;
	look.create(draft);
}

// Each group as its title and the names in it, in order.
function groups(state: RowsState, query: string) {
	return searchOf(state, query).map((group) => [group.title, ...group.rows.map((row) => row.name)]);
}

function rowOf(state: RowsState, query: string, name: string) {
	const row = searchOf(state, query)
		.flatMap((group) => group.rows)
		.find((one) => one.name === name);
	return row && { line: row.line, side: row.side };
}

describe('the menu’s search, once something is typed', () => {
	it('finds a customer by part of its name, whatever its capitals', () => {
		const state = new RowsState();
		addCustomer(state, 'Oslo Caribbean Carrier');
		addCustomer(state, 'KOGA');

		expect(groups(state, 'carib')).toEqual([['Customers', 'Oslo Caribbean Carrier']]);
	});

	it('puts what it finds in one group per page, names that start with it first, and leaves out a page with none', () => {
		const state = new RowsState();
		const look = new LookState(state);
		addCustomer(state, 'Gulf Lines', 'Houston, TX');
		addTransport(state, 'Houston Express', 'Truck');
		addFacility(state, 'Barbours Cut', 'Houston, TX');
		addFacility(state, 'Port of Houston', 'Houston, TX');
		addProject(look, state, 'Houston discharge');

		expect(groups(state, 'houston')).toEqual([
			['Projects', 'Houston discharge'],
			['Customers', 'Gulf Lines'],
			['Transport Mode', 'Houston Express'],
			['Facilities', 'Port of Houston', 'Barbours Cut']
		]);
	});

	it('shows a company’s place as its city and state, never its street', () => {
		const state = new RowsState();
		addCustomer(
			state,
			'Gulfway Freight',
			'14035 Industrial Road, Houston, TX 77015, United States of America',
			'Freight Forwarder'
		);

		expect(rowOf(state, 'gulf', 'Gulfway Freight')?.line).toBe(
			'Freight Forwarder · Houston, TX, USA'
		);
	});

	it('says on the right a project’s status and how many projects a record is on', () => {
		const state = new RowsState();
		const look = new LookState(state);
		addCustomer(state, 'KOGA', 'Houston, TX');
		addCustomer(state, 'Bluefin Logistics', 'Galveston, TX');
		addProject(look, state, 'Turbine rotor heavy lift', 'KOGA');

		expect(rowOf(state, 'turbine', 'Turbine rotor heavy lift')).toEqual({
			line: 'KOGA',
			side: 'Draft'
		});
		expect(rowOf(state, 'koga', 'KOGA')?.side).toBe('1 project');
		expect(rowOf(state, 'bluefin', 'Bluefin Logistics')?.side).toBe('');
	});

	it('needs every word typed and never minds accents', () => {
		const state = new RowsState();
		addCustomer(state, 'São Paulo Shipping', 'Santos');
		addCustomer(state, 'Paulo Freight', 'Lisbon');
		addTransport(state, 'Paulo Star', 'Barge');

		expect(groups(state, 'sao paulo')).toEqual([['Customers', 'São Paulo Shipping']]);
		expect(rowOf(state, 'star', 'Paulo Star')?.line).toBe('Sea · Barge');
	});

	it('finds nothing for a word nothing holds', () => {
		const state = new RowsState();
		addCustomer(state, 'KOGA');

		expect(searchOf(state, 'zebra')).toEqual([]);
	});
});

describe('the menu’s search, before anything is typed', () => {
	afterEach(() => vi.useRealTimers());

	it('lists the ten things changed last, then each page’s ten changed last, newest first, and leaves out an empty page', () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		const state = new RowsState();
		for (const number of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
			vi.setSystemTime(new Date(Date.UTC(2026, 10, number)));
			addCustomer(state, `Customer ${number}`);
		}
		vi.setSystemTime(new Date(Date.UTC(2026, 10, 20)));
		addFacility(state, 'Barbours Cut');

		expect(groups(state, '  ')).toEqual([
			['Recents', 'Barbours Cut', ...[12, 11, 10, 9, 8, 7, 6, 5, 4].map((n) => `Customer ${n}`)],
			['Customers', ...[12, 11, 10, 9, 8, 7, 6, 5, 4, 3].map((n) => `Customer ${n}`)],
			['Facilities', 'Barbours Cut']
		]);
	});
});
