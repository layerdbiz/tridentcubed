import { resolve } from '$app/paths';
import { describe, expect, it } from 'vite-plus/test';
import { toReportAddress } from '#lib';
import { draftOf, draftPanel } from './look.data';
import { LookState } from './look.state.svelte';
import { RowsState } from '#lib/rows/rows.state.svelte.js';
import { openAddress, lookPlaceOf, toAddress } from './look.utils';
import type { TeamMemberType } from './look.team';

const HOME = 'https://dev.app.tridentcubed.com/';

// An address of the app: a path and what follows its `?`.
function at(path: string, search = '') {
	return new URL(`${path}${search ? `?${search}` : ''}`, HOME);
}

// What a reload does: a new rows state (with what the server sends again) and a new LookState, which reads the
// address the last one wrote.
function reload(rows: RowsState, address: URL) {
	const nextRows = new RowsState();
	const next = new LookState(nextRows);
	nextRows.projects = rows.projects;
	nextRows.workspaces = rows.workspaces;
	nextRows.customers = rows.customers;
	nextRows.added = rows.added;
	openAddress(next, nextRows, address);
	return next;
}

function withProject() {
	const rows = new RowsState();
	const look = new LookState(rows);
	const panel = draftPanel(rows.organization.name, 'Capt. Cezary Poninski');
	panel.fields[0].value = 'Hatch survey';
	look.create(panel);
	return { rows, look };
}

describe('the address', () => {
	it('lands a reload on the same project, tab and panel', () => {
		const { rows, look } = withProject();
		look.tab = 'preview';
		const timelog = look.panels.find((panel) => panel.kind === 'timelog')?.id ?? '';
		look.panelId = timelog;
		const next = reload(rows, toAddress(look, new URL(HOME)));
		expect(next.screen).toBe('workspace');
		expect(next.projectId).toBe(look.projectId);
		expect(next.project?.title).toBe('Hatch survey');
		expect(next.tab).toBe('preview');
		expect(next.panelId).toBe(timelog);
	});

	it('reopens the photo editor on the same attachment, and forgets it once the editor shuts', () => {
		const { rows, look } = withProject();
		look.editingId = 'photo-7';
		const address = toAddress(look, new URL(HOME));
		expect(address.searchParams.get('photo')).toBe('photo-7');
		expect(reload(rows, address).editingId).toBe('photo-7');
		look.editingId = '';
		const shut = toAddress(look, address);
		expect(shut.searchParams.has('photo')).toBe(false);
		expect(reload(rows, shut).editingId).toBe('');
	});

	it('lands a reload on the same record and tab', () => {
		const rows = new RowsState();
		const look = new LookState(rows);
		rows.customers = ['KOGA'];
		look.openRecord('customers', 'KOGA', 'edit');
		const address = toAddress(look, new URL(HOME));
		expect(address.searchParams.get('record')).toBe('customers:KOGA');
		const next = reload(rows, address);
		expect(next.screen).toBe('record');
		expect(next.record).toEqual({ page: 'customers', key: 'KOGA' });
		expect(next.tab).toBe('edit');
	});

	it('lands a reload on the same dashboard page, view, range and chart', () => {
		const rows = new RowsState();
		const look = new LookState(rows);
		look.pick('team');
		look.view = 'board';
		look.range = '1y';
		look.chart = 'bar';
		const next = reload(rows, toAddress(look, new URL(HOME)));
		expect(next.screen).toBe('dashboard');
		expect(next.dataset).toBe('team');
		expect(next.navSection).toBe('team');
		expect(next.view).toBe('board');
		expect(next.range).toBe('1y');
		expect(next.chart).toBe('bar');
	});

	it('opens a project’s Preview at the page a report link asks for (#216)', () => {
		const { rows, look } = withProject();
		const nextRows = new RowsState();
		const next = new LookState(nextRows);
		nextRows.projects = rows.projects;
		nextRows.workspaces = rows.workspaces;
		// The address the report link's route sends the browser on to.
		openAddress(next, nextRows, new URL(toReportAddress(look.projectId, '5'), HOME));
		expect(next.screen).toBe('workspace');
		expect(next.tab).toBe('preview');
		expect(next.pageAsked).toBe(5);
		// A reload lands on the same page; opening another project forgets it.
		const address = toAddress(next, new URL(HOME));
		expect(address.searchParams.get('page')).toBe('5');
		expect(reload(nextRows, address).pageAsked).toBe(5);
		next.open(look.projectId, 'edit');
		expect(next.pageAsked).toBe(0);
		expect(toAddress(next, new URL(`${HOME}?page=5`)).searchParams.has('page')).toBe(false);
	});

	it('asks for no page outside a project', () => {
		const rows = new RowsState();
		const look = new LookState(rows);
		openAddress(look, rows, at('/', 'screen=workspace&tab=preview&project=gone&page=5'));
		expect(look.screen).toBe('dashboard');
		expect(look.pageAsked).toBe(0);
		openAddress(look, rows, at('/', 'screen=dashboard&page=5'));
		expect(look.pageAsked).toBe(0);
	});

	it('lands a reload on Settings', () => {
		const rows = new RowsState();
		const look = new LookState(rows);
		look.openSettings();
		expect(reload(rows, toAddress(look, new URL(HOME))).screen).toBe('settings');
	});

	// Two Team members: the signed-in person, a Member, and someone else.
	function team(role: RowsState['role']) {
		const rows = new RowsState();
		const look = new LookState(rows);
		rows.role = role;
		rows.userId = 'user-rosa';
		rows.members = [
			{ ...(draftOf('team') as TeamMemberType), id: crypto.randomUUID(), name: 'Rosa M. Vega' },
			{ ...(draftOf('team') as TeamMemberType), id: crypto.randomUUID(), name: 'Tom Reyes' }
		];
		rows.members[0].userId = 'user-rosa';
		return { rows, look };
	}

	it('opens one’s own Email Signature at the Preview of one’s Team page, and a reload stays there (#354)', () => {
		const { look } = team('team');
		look.openSignature();
		expect(look.screen).toBe('record');
		expect(look.record).toEqual({ page: 'team', key: 'Rosa M. Vega' });
		expect(look.tab).toBe('preview');
		expect(look.tabProgress).toBe(2);

		const again = team('team');
		const next = again.look;
		openAddress(next, again.rows, toAddress(look, new URL(HOME)));
		expect(next.record).toEqual({ page: 'team', key: 'Rosa M. Vega' });
		expect(next.tab).toBe('preview');
	});

	it('gives another Team member’s page a Preview for an Admin only (#354)', () => {
		const admin = team('admin').look;
		admin.openRecord('team', 'Tom Reyes', 'preview');
		expect(admin.recordTabs).toEqual(['page', 'edit', 'preview']);
		expect(admin.tab).toBe('preview');

		const member = team('team').look;
		member.openRecord('team', 'Tom Reyes', 'preview');
		expect(member.recordTabs).toEqual(['page', 'edit']);
		expect(member.tab).toBe('page');
	});

	it('lands a reload on Settings, for anyone (#403)', () => {
		const rows = new RowsState();
		const look = new LookState(rows);
		rows.role = 'team';
		look.openAccount();
		expect(reload(rows, toAddress(look, new URL(HOME))).screen).toBe('account');
	});

	// Everyone has an Activity Log since #403 (Justin, 2026-11-28), in Settings, which every link to it opens.
	it('opens the Activity Log in Settings, for anyone, an old link to its own screen too (#306, #403)', () => {
		for (const role of ['admin', 'team'] as const) {
			const rows = new RowsState();
			const look = new LookState(rows);
			rows.role = role;
			look.openActivity();
			expect([look.screen, look.accountSection]).toEqual(['account', 'activity']);
			const oldRows = new RowsState();
			const old = new LookState(oldRows);
			oldRows.role = role;
			openAddress(old, oldRows, at('/', 'screen=activity'));
			expect([old.screen, old.accountSection]).toEqual(['account', 'activity']);
		}
	});

	it('opens the dashboard for a project or record that is not there', () => {
		const rows = new RowsState();
		const look = new LookState(rows);
		openAddress(look, rows, at('/', 'screen=workspace&project=p1&tab=edit'));
		expect(look.screen).toBe('dashboard');
		expect(look.project).toBeUndefined();
		openAddress(look, rows, at('/transport', 'screen=record&record=transport:MV%20Coral%20Dawn'));
		expect(look.screen).toBe('dashboard');
	});

	// Every list has its own address (#498, root CODING_STANDARDS.md "Every screen is its own route").
	it('lands a reload on the list its address names', () => {
		for (const list of ['projects', 'customers', 'team', 'transport', 'facilities'] as const) {
			const rows = new RowsState();
			const look = new LookState(rows);
			openAddress(look, rows, at(`/${list}`));
			expect([look.screen, look.dataset, look.navSection]).toEqual(['dashboard', list, list]);
		}
	});

	it('shows Projects at `/`, the Dashboard’s own address, and keeps it there', () => {
		const rows = new RowsState();
		const look = new LookState(rows);
		openAddress(look, rows, at('/'));
		expect([look.screen, look.dataset]).toEqual(['dashboard', 'projects']);
		expect(toAddress(look, at('/')).href).toBe(at('/').href);
	});

	it('gives each list picked its own address, Projects too once another list was shown', () => {
		const rows = new RowsState();
		const look = new LookState(rows);
		openAddress(look, rows, at('/'));
		look.pick('customers');
		const customers = toAddress(look, at('/'));
		expect(customers.href).toBe(at('/customers').href);
		look.pick('projects');
		expect(toAddress(look, customers).href).toBe(at('/projects').href);
	});

	it('keeps after the `?` only what was changed on a list: its view, range and chart', () => {
		const rows = new RowsState();
		const look = new LookState(rows);
		openAddress(look, rows, at('/customers', 'screen=dashboard&tab=edit&project=p1&panel=items'));
		expect(toAddress(look, at('/customers')).href).toBe(at('/customers').href);
		look.view = 'board';
		expect(toAddress(look, at('/customers')).href).toBe(at('/customers', 'view=board').href);
		look.range = '1y';
		look.chart = 'pie';
		expect(toAddress(look, at('/customers')).href).toBe(
			at('/customers', 'view=board&range=1y&chart=pie').href
		);
	});

	it('opens a record over the list its address names, and keeps that list’s address', () => {
		const rows = new RowsState();
		const look = new LookState(rows);
		rows.customers = ['KOGA'];
		openAddress(look, rows, at('/customers', 'screen=record&record=customers:KOGA&tab=edit'));
		expect([look.screen, look.dataset]).toEqual(['record', 'customers']);
		expect(look.record).toEqual({ page: 'customers', key: 'KOGA' });
		const address = toAddress(look, at('/customers'));
		expect(address.pathname).toBe('/customers');
		expect(reload(rows, address).record).toEqual({ page: 'customers', key: 'KOGA' });
	});

	it('leaves an old `?set=` link on Projects: old links are not kept', () => {
		const rows = new RowsState();
		const look = new LookState(rows);
		openAddress(look, rows, at('/', 'screen=dashboard&set=team'));
		expect(look.dataset).toBe('projects');
		expect(toAddress(look, at('/', 'screen=dashboard&set=team')).href).toBe(at('/').href);
	});

	it('builds a list’s address from its route, so a mistyped list fails the type check', () => {
		expect(resolve('/(app)/[[list=list]]', { list: 'team' })).toBe('/team');
		expect(resolve('/(app)/[[list=list]]', {})).toBe('/');
		// @ts-expect-error: no list is called that, so this link does not type-check.
		resolve('/(app)/[[list=list]]', { list: 'custmers' });
	});

	it('names a new place for another screen, project or record, and the same place for a tab or view', () => {
		const place = (search: string) => lookPlaceOf(new URLSearchParams(search));
		expect(place('')).toBe(place('screen=dashboard&set=team&view=board'));
		expect(place('screen=workspace&project=a&tab=page')).toBe(
			place('screen=workspace&project=a&tab=edit&panel=items')
		);
		expect(place('screen=workspace&project=a')).not.toBe(place('screen=workspace&project=b'));
		expect(place('screen=record&record=team:Ian%20Derda')).not.toBe(
			place('screen=record&record=customers:KOGA')
		);
		expect(place('screen=dashboard&project=a')).not.toBe(place('screen=workspace&project=a'));
		expect(place('screen=settings')).not.toBe(place('screen=dashboard'));
	});

	it('carries no prototype selector picks', () => {
		const rows = new RowsState();
		const look = new LookState(rows);
		const address = toAddress(look, new URL(`${HOME}?v=cover:B,sidebar:A&variant=b`));
		expect(address.searchParams.has('v')).toBe(false);
		expect(address.searchParams.has('variant')).toBe(false);
	});
});
