// The Dashboard's lists (#498): Projects, Customers, Team, Transport Mode and Facilities, by the names their addresses
// use (`/projects`, `/customers`, `/team`, `/transport`, `/facilities`, root CODING_STANDARDS.md "Every screen is its
// own route"). Kept apart and importing nothing, since the route's name check (src/params.ts) reads them before every
// page, the login page too, and so do the look data's `PAGES`.

/** The Dashboard's lists, in the menu's order, a sideways swipe apart. */
export const DASHBOARD_LISTS = [
	'projects',
	'customers',
	'team',
	'transport',
	'facilities'
] as const;

export type DashboardListType = (typeof DASHBOARD_LISTS)[number];

/** The list a name in an address is, or none when no list is called that. */
export function toDashboardList(name: string): DashboardListType | undefined {
	return DASHBOARD_LISTS.find((list) => list === name);
}
