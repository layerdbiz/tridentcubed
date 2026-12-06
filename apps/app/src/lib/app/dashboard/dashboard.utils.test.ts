// The Dashboard's lists (#498): which names in an address are a list, so `/customers` opens Customers and
// `/custmers` opens nothing.
import { describe, expect, it } from 'vite-plus/test';
import { DASHBOARD_LISTS, toDashboardList } from './dashboard.utils';

describe('a Dashboard list in an address', () => {
	it('is one of the five lists, in the menu’s order', () => {
		expect(DASHBOARD_LISTS).toEqual(['projects', 'customers', 'team', 'transport', 'facilities']);
	});

	it('is read from its name in the address', () => {
		for (const name of ['projects', 'customers', 'team', 'transport', 'facilities'])
			expect(toDashboardList(name)).toBe(name);
	});

	it('is no list for any other name, a mistyped or differently written one too', () => {
		for (const name of ['', 'custmers', 'Customers', 'admin', 'settings', 'projects ', 'clients'])
			expect(toDashboardList(name)).toBeUndefined();
	});
});
