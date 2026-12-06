// The address follows what is on screen (#161, kept in V1 by #180), so a reload, the back button or a shared link
// lands on the same place. Its path names the Dashboard's list (#498): `/projects`, `/customers`, `/team`,
// `/transport`, `/facilities`, and `/` while the Dashboard shows Projects where the app was opened; or the open project
// and its tab (#499): `/projects/<id>`, `/projects/<id>/edit`, `/projects/<id>/preview` (root CODING_STANDARDS.md
// "Every screen is its own route"). After a list's `?` come how the list is set, its view, range and chart, when they
// are not what a list starts on; after a project's, the open panel, the attachment open in the photo editor (Justin,
// 2026-11-28: "if I copy and paste a photo editor panel URL into another window, I want that to open up the photo
// editor panel") and the report page a link asked for. Until each gets a route of its own, the other screens open over
// the list from its `?`: the screen, its tab, the record and its panel. The app's layout reads it at start (#460);
// shell-app.svelte reads it on back or forward, and writes it.
import { resolve } from '$app/paths';
import { toPageNumber } from '#lib/app/report/report.utils.js';
import {
	DEFAULT_CHART,
	type ChartKindType,
	type RangeType
} from '#lib/app/dashboard/dashboard.chart.js';
import { toDashboardList } from '#lib/app/dashboard/dashboard.utils.js';
import { toProjectTab } from '#lib/app/project/project.utils.js';
import { PAGES, type DatasetType } from './look.data';
import type { LookState, ScreenType, TabType, ViewType } from './look.state.svelte';
import type { PageType } from './look.records';
import type { RowsState } from '#lib/app/rows/rows.state.svelte.js';

// An address's search, and the whole address, as the browser or Kit's read-only page.url hands them over.
type SearchType = Pick<URLSearchParams, 'get'>;
type AddressType = { pathname: string; searchParams: SearchType };
// The project a path names, and its tab.
type ProjectAddressType = { id: string; tab: TabType };

// What a list starts on, so its address says only what was changed (`/customers?view=board`).
const FIRST_VIEW: ViewType = 'table';
const FIRST_RANGE: RangeType = '7d';
const FIRST_CHART: ChartKindType = DEFAULT_CHART.projects;

// The screens a list's `?` may open over it; a project has its own path (#499), and an old `?screen=workspace` link
// opens the list.
const SCREENS: ScreenType[] = ['dashboard', 'record', 'settings', 'account'];

// Puts the address's place on screen. Anything it names that is not there (an old link, a deleted project or
// record) opens the list instead: Projects, for a project.
export function openAddress(look: LookState, rows: RowsState, address: AddressType) {
	const params = address.searchParams;
	const project = toProjectOf(address.pathname);
	if (project) return openProject(look, rows, project, params);
	look.tab = (params.get('tab') as TabType) ?? 'page';
	look.view = (params.get('view') as ViewType) ?? FIRST_VIEW;
	const screen = params.get('screen') as ScreenType;
	look.screen = SCREENS.includes(screen) ? screen : 'dashboard';
	// The Activity Log had a screen of its own until 2026-11-28: an old link to it opens Settings at it.
	if (params.get('screen') === 'activity') look.openAccount('activity');
	look.pageAsked = 0;
	// The list is the path's (#498); `/`, and anything else, is Projects. Old `?set=` links are not kept.
	const list = toDashboardList(address.pathname.split('/')[1] ?? '') ?? 'projects';
	if (list !== look.dataset) look.pick(list);
	// ?screen=record&record=customers:KOGA opens a record's own page.
	const [recordPage, ...recordKey] = (params.get('record') ?? '').split(':');
	if (look.screen === 'record') {
		const page = recordPage as PageType;
		const key = recordKey.join(':');
		if (PAGES.slice(1).includes(page) && rows.has(page, key)) look.openRecord(page, key, look.tab);
		else look.screen = 'dashboard';
	}
	// The attachment open in the photo editor: its group opens it again once it is drawn (photo-panel.svelte).
	look.editingId = params.get('photo') ?? '';
	look.range = (params.get('range') as RangeType) ?? FIRST_RANGE;
	look.chart = (params.get('chart') as ChartKindType) ?? FIRST_CHART;
}

// A project's address (#499): the project and its tab from the path, then its panel, the attachment in the photo
// editor and the report page a link asked for. The list under it stays as it was set, since the address does not name
// it; one that is not there opens Projects.
function openProject(
	look: LookState,
	rows: RowsState,
	project: ProjectAddressType,
	params: SearchType
) {
	if (!rows.projects.some((each) => each.id === project.id)) {
		look.screen = 'dashboard';
		look.pageAsked = 0;
		if (look.dataset !== 'projects') look.pick('projects');
		return;
	}
	look.open(project.id, project.tab);
	// A report link (the QR code on a report page, #216) names the page of the Preview to open at.
	look.pageAsked = toPageNumber(params.get('page'));
	const panel = params.get('panel');
	// A project's panels load after it opens (#186): the panel asked for is kept until they arrive.
	const isWaiting = !rows.isLoaded(project.id);
	if (panel && (isWaiting || look.panels.some((item) => item.id === panel))) look.panelId = panel;
	// The attachment open in the photo editor: its group opens it again once it is drawn (photo-panel.svelte).
	look.editingId = params.get('photo') ?? '';
}

// Which place is on screen: its screen, and the project or record that screen shows. Two moments of one place differ
// only in a tab, view, list or panel, which replace the history entry instead of adding one.
export function lookPlaceOf(look: LookState) {
	if (look.screen === 'workspace') return `${look.screen}:${look.projectId}`;
	if (look.screen === 'record') return `${look.screen}:${look.record?.page}:${look.record?.key}`;
	return look.screen;
}

// Which route draws an address (#499): a project's own, by its id, which opens the project; or the lists' one route,
// under which every other screen still opens from the `?`. Moving between two of them is a navigation of Kit's router;
// within one, the address changes alone.
export function lookRouteOf(pathname: string) {
	const project = toProjectOf(pathname);
	return project ? `project:${project.id}` : 'lists';
}

// The address for what is on screen now, from the address it replaces.
export function toAddress(look: LookState, from: URL) {
	const url = new URL(from.href);
	url.search = '';
	const search = url.searchParams;
	if (look.screen === 'workspace') {
		url.pathname = toProjectPath(look.projectId, look.tab);
		if (look.panelId) search.set('panel', look.panelId);
		if (look.editingId) search.set('photo', look.editingId);
		if (look.pageAsked) search.set('page', String(look.pageAsked));
		return url;
	}
	url.pathname = toListPath(look.dataset, from.pathname);
	if (look.screen !== 'dashboard') {
		search.set('screen', look.screen);
		search.set('tab', look.tab);
		search.set('panel', look.panelId);
		if (look.screen === 'record' && look.record)
			search.set('record', `${look.record.page}:${look.record.key}`);
		if (look.editingId) search.set('photo', look.editingId);
	}
	if (look.view !== FIRST_VIEW) search.set('view', look.view);
	if (look.range !== FIRST_RANGE) search.set('range', look.range);
	if (look.chart !== FIRST_CHART) search.set('chart', look.chart);
	return url;
}

// A list's path, built from its route so a mistyped list fails the type check. The Dashboard keeps `/` while it shows
// Projects where the app was opened; Projects picked from another list is `/projects`.
function toListPath(list: DatasetType, from: string) {
	const home = resolve('/(app)/[[list=list]]', {});
	if (list === 'projects' && from === home) return home;
	return resolve('/(app)/[[list=list]]', { list });
}

// A project's path at a tab, built from its route like a list's (#499); its Page, the first tab, has none.
function toProjectPath(project: string, tab: TabType) {
	const route = '/(app)/projects/[project]/[[tab=tab]]';
	return tab === 'page' ? resolve(route, { project }) : resolve(route, { project, tab });
}

// The project and tab a path names, `/projects/<id>` or `/projects/<id>/<tab>`, or none for any other path.
function toProjectOf(pathname: string): ProjectAddressType | undefined {
	const [list, id, tabName, ...rest] = pathname.split('/').slice(1);
	if (list !== 'projects' || !id || rest.length) return;
	const tab = tabName === undefined ? 'page' : toProjectTab(tabName);
	return tab ? { id, tab } : undefined;
}

/** A count and the word for what is counted, one or many: "1 entry", "3 entries". */
export function toCountLabel(count: number, one: string, many = `${one}s`) {
	return `${count} ${count === 1 ? one : many}`;
}
