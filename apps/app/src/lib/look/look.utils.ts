// The address follows what is on screen (#161, kept in V1 by #180), so a reload, the back button or a shared link
// lands on the same place. Its path names the Dashboard's list (#498): `/projects`, `/customers`, `/team`,
// `/transport`, `/facilities`, and `/` while the Dashboard shows Projects where the app was opened (root
// CODING_STANDARDS.md "Every screen is its own route"). After its `?` come how the list is set, its view, range and
// chart, when they are not what a list starts on; and, until each gets a route of its own, the screen over the list:
// its tab, the open project, panel or record, the attachment open in the photo editor (Justin, 2026-11-28: "if I copy
// and paste a photo editor panel URL into another window, I want that to open up the photo editor panel") and the
// report page a link asked for. The app's layout reads it at start (#460); shell-app.svelte reads it on back or
// forward, and writes it.
import { resolve } from '$app/paths';
import { toPageNumber } from '#lib/report/report.utils.js';
import {
	DEFAULT_CHART,
	type ChartKindType,
	type RangeType
} from '#lib/dashboard/dashboard.chart.js';
import { toDashboardList } from '#lib/dashboard/dashboard.utils.js';
import { PAGES, type DatasetType } from './look.data';
import type { LookState, ScreenType, TabType, ViewType } from './look.state.svelte';
import type { PageType } from './look.records';
import type { RowsState } from '#lib/rows/rows.state.svelte.js';

// An address's search, and the whole address, as the browser or Kit's read-only page.url hands them over.
type SearchType = Pick<URLSearchParams, 'get'>;
type AddressType = { pathname: string; searchParams: SearchType };

// What a list starts on, so its address says only what was changed (`/customers?view=board`).
const FIRST_VIEW: ViewType = 'table';
const FIRST_RANGE: RangeType = '7d';
const FIRST_CHART: ChartKindType = DEFAULT_CHART.projects;

const SCREENS: ScreenType[] = ['dashboard', 'workspace', 'record', 'settings', 'account'];

// Puts the address's place on screen. Anything it names that is not there (an old link, a deleted project or
// record) opens the dashboard instead.
export function openAddress(look: LookState, rows: RowsState, address: AddressType) {
	const params = address.searchParams;
	look.tab = (params.get('tab') as TabType) ?? 'page';
	look.view = (params.get('view') as ViewType) ?? FIRST_VIEW;
	const asked = params.get('project');
	const hasProject = rows.projects.some((project) => project.id === asked);
	if (asked && hasProject) look.open(asked, look.tab);
	const screen = params.get('screen') as ScreenType;
	look.screen = SCREENS.includes(screen) ? screen : 'dashboard';
	// The Activity Log had a screen of its own until 2026-11-28: an old link to it opens Settings at it.
	if (params.get('screen') === 'activity') look.openAccount('activity');
	if (look.screen === 'workspace' && !hasProject) look.screen = 'dashboard';
	// A report link (the QR code on a report page, #216) names the page of the Preview to open at.
	look.pageAsked = look.screen === 'workspace' ? toPageNumber(params.get('page')) : 0;
	const panel = params.get('panel');
	// A project's panels load after it opens (#186): the panel asked for is kept until they arrive.
	const isWaiting = Boolean(asked && hasProject && !rows.isLoaded(asked));
	if (panel && (isWaiting || look.panels.some((item) => item.id === panel))) look.panelId = panel;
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

// Which place an address is: its screen, and the project or record that screen shows. Two addresses of one place
// differ only in a tab, view, panel or the dashboard's page, which replace the history entry instead of adding one.
export function lookPlaceOf(params: SearchType) {
	const screen = params.get('screen') ?? 'dashboard';
	if (screen === 'workspace') return `${screen}:${params.get('project') ?? ''}`;
	if (screen === 'record') return `${screen}:${params.get('record') ?? ''}`;
	return screen;
}

// The address for what is on screen now, from the address it replaces.
export function toAddress(look: LookState, from: URL) {
	const url = new URL(from.href);
	url.pathname = toListPath(look.dataset, from.pathname);
	url.search = '';
	const search = url.searchParams;
	if (look.screen !== 'dashboard') {
		search.set('screen', look.screen);
		search.set('tab', look.tab);
		search.set('project', look.projectId);
		search.set('panel', look.panelId);
		if (look.screen === 'record' && look.record)
			search.set('record', `${look.record.page}:${look.record.key}`);
		if (look.editingId) search.set('photo', look.editingId);
		if (look.screen === 'workspace' && look.pageAsked) search.set('page', String(look.pageAsked));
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

/** A count and the word for what is counted, one or many: "1 entry", "3 entries". */
export function toCountLabel(count: number, one: string, many = `${one}s`) {
	return `${count} ${count === 1 ? one : many}`;
}
