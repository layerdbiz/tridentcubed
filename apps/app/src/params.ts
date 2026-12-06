// The names an address may give a route's parameter (Kit 3 `defineParams`). `list` is one of the Dashboard's lists
// (#498): `/customers` opens Customers, and a name no list has (`/custmers`) is no page at all. `tab` is a project's
// Edit or Preview (#499): `/projects/<id>/edit`, while its Page has no tab in the address. A link built with
// `resolve` takes only these names, so a mistyped list or tab fails the type check.
import { defineParams } from '@sveltejs/kit/params';
import { toDashboardList } from '#lib/app/dashboard/dashboard.utils.ts';
import { toProjectTab } from '#lib/app/project/project.utils.ts';

export const params = defineParams({ list: toDashboardList, tab: toProjectTab });
