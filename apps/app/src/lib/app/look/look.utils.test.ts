import { resolve } from '$app/paths';
import { describe, expect, it } from 'vite-plus/test';
import { toReportAddress } from '#lib/app';
import { draftOf, draftPanel } from './look.data';
import { LookState } from './look.state.svelte';
import { RowsState } from '#lib/app/rows/rows.state.svelte.js';
import { openAddress, lookPlaceOf, lookRouteOf, toAddress } from './look.utils';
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
		const address = toAddress(look, new URL(HOME));
		expect(address.pathname).toBe(`/projects/${look.projectId}/preview`);
		expect(Object.fromEntries(address.searchParams)).toEqual({ panel: timelog });
		const next = reload(rows, address);
		expect(next.screen).toBe('workspace');
		expect(next.projectId).toBe(look.projectId);
		expect(next.project?.title).toBe('Hatch survey');
		expect(next.tab).toBe('preview');
		expect(next.panelId).toBe(timelog);
	});

	// Each project tab has its own address (#499, root CODING_STANDARDS.md "Every screen is its own route").
	it('names a project’s Page, Edit and Preview in its path, and a reload lands on that tab', () => {
		const { rows, look } = withProject();
		for (const [tab, path] of [
			['page', `/projects/${look.projectId}`],
			['edit', `/projects/${look.projectId}/edit`],
			['preview', `/projects/${look.projectId}/preview`]
		] as const) {
			look.tab = tab;
			const address = toAddress(look, at('/customers', 'view=board'));
			expect(address.href).toBe(at(path).href);
			const next = reload(rows, address);
			expect([next.screen, next.projectId, next.tab]).toEqual(['workspace', look.projectId, tab]);
		}
	});

	it('opens Projects for a project that is not there, whatever its tab', () => {
		for (const path of ['/projects/gone', '/projects/gone/edit', '/projects/gone/preview']) {
			const rows = new RowsState();
			const look = new LookState(rows);
			openAddress(look, rows, at(path, 'panel=items&page=5'));
			expect([look.screen, look.dataset, look.pageAsked]).toEqual(['dashboard', 'projects', 0]);
			expect(toAddress(look, at(path, 'panel=items&page=5')).href).toBe(at('/projects').href);
		}
	});

	it('leaves the list under a project as it was set, since a project’s address does not name it', () => {
		const { rows, look } = withProject();
		look.pick('customers');
		look.view = 'board';
		openAddress(look, rows, at(`/projects/${look.projectId}/edit`));
		expect([look.screen, look.view]).toEqual(['workspace', 'board']);
	});

	it('builds a project’s address from its route, so a tab it has no address for fails the type check', () => {
		expect(resolve('/(app)/projects/[project]/[[tab=tab]]', { project: 'p1', tab: 'edit' })).toBe(
			'/projects/p1/edit'
		);
		expect(resolve('/(app)/projects/[project]/[[tab=tab]]', { project: 'p1' })).toBe(
			'/projects/p1'
		);
		// @ts-expect-error: the Page has no tab in its address, so this link does not type-check.
		resolve('/(app)/projects/[project]/[[tab=tab]]', { project: 'p1', tab: 'page' });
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

	it('names a new place for another screen, project or record, and the same place for a tab, panel or list', () => {
		const { rows, look } = withProject();
		const first = look.projectId;
		const project = lookPlaceOf(look);
		look.tab = 'preview';
		look.panelId = look.panels[0]?.id ?? '';
		expect(lookPlaceOf(look)).toBe(project);
		// A second project, which opens as it is made.
		look.create(draftPanel(rows.organization.name, 'Tom Reyes'));
		expect(look.projectId).not.toBe(first);
		expect(lookPlaceOf(look)).not.toBe(project);
		look.home();
		const dashboard = lookPlaceOf(look);
		expect(dashboard).not.toBe(project);
		look.pick('team');
		look.view = 'board';
		expect(lookPlaceOf(look)).toBe(dashboard);
		look.openSettings();
		expect(lookPlaceOf(look)).not.toBe(dashboard);
		rows.customers = ['KOGA'];
		look.openRecord('customers', 'KOGA');
		const koga = lookPlaceOf(look);
		look.tab = 'edit';
		expect(lookPlaceOf(look)).toBe(koga);
		rows.customers = ['KOGA', 'Fairway'];
		look.openRecord('customers', 'Fairway');
		expect(lookPlaceOf(look)).not.toBe(koga);
	});

	// Which route draws an address: the lists' one route, or a project's own, which opens that project (#499).
	it('names one route for every list, and each project its own whatever its tab', () => {
		const lists = lookRouteOf('/');
		for (const path of ['/projects', '/customers', '/team', '/transport', '/facilities'])
			expect(lookRouteOf(path)).toBe(lists);
		const p1 = lookRouteOf('/projects/p1');
		expect(p1).not.toBe(lists);
		expect(lookRouteOf('/projects/p1/edit')).toBe(p1);
		expect(lookRouteOf('/projects/p1/preview')).toBe(p1);
		expect(lookRouteOf('/projects/p2/edit')).not.toBe(p1);
	});

	it('carries no prototype selector picks', () => {
		const rows = new RowsState();
		const look = new LookState(rows);
		const address = toAddress(look, new URL(`${HOME}?v=cover:B,sidebar:A&variant=b`));
		expect(address.searchParams.has('v')).toBe(false);
		expect(address.searchParams.has('variant')).toBe(false);
	});
});
