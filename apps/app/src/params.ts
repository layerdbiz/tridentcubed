// The names an address may give a route's parameter (Kit 3 `defineParams`). `list` is one of the Dashboard's lists
// (#498): `/customers` opens Customers, and a name no list has (`/custmers`) is no page at all. A link built with
// `resolve` takes only these names, so a mistyped list fails the type check.
import { defineParams } from '@sveltejs/kit/params';
import { toDashboardList } from '#lib/dashboard/dashboard.utils.ts';

export const params = defineParams({ list: toDashboardList });
