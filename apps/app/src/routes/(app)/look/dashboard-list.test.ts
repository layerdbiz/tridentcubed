// Each dashboard list builds one layout, for the screen in use (#479): the phone's rows on a phone, the desktop's
// table on a desktop, picked with the library's MQ. Before, both were built and CSS hid one, so 126 customers made
// 252 rows on every screen. What is counted is what a person reads: each customer's name, drawn once.
import { render, screen, within } from '@testing-library/svelte';
import { tick } from 'svelte';
import { afterAll, describe, expect, it, vi } from 'vite-plus/test';
import { toState } from '../../../test-state.svelte';
import DashboardList from './dashboard-list.svelte';
import type { LookState } from './look.state.svelte';

const CUSTOMERS = ['Gulf Freight', 'Harbor Lines', 'Port Star'];

const WIDTH = window.innerWidth;

// The app's state as far as the Customers list reads it, in its list view.
function createLook() {
	return toState({
		dataset: 'customers',
		filter: 'All',
		view: 'table',
		variant: () => 'A',
		projects: [],
		customers: CUSTOMERS,
		added: [],
		members: [],
		transports: [],
		facilities: [],
		workspaces: {},
		pins: [],
		open: vi.fn(),
		openRecord: vi.fn()
	}) as unknown as LookState;
}

// Resize the window as a person does, wait the one frame MQ waits before it reads the new width, then let the list
// draw again. The test setup's stand-in for matchMedia matches nothing, so MQ reads the window's width itself.
async function resizeTo(width: number) {
	Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
	window.dispatchEvent(new Event('resize'));
	await new Promise((done) => requestAnimationFrame(done));
	await tick();
}

afterAll(() => {
	Object.defineProperty(window, 'innerWidth', { configurable: true, value: WIDTH });
});

function expectEachNameOnce() {
	for (const name of CUSTOMERS) expect(screen.getAllByText(name)).toHaveLength(1);
}

function expectPhoneList() {
	expect(screen.queryByRole('table')).toBeNull();
	expectEachNameOnce();
}

function expectDesktopTable() {
	const table = screen.getByRole('table');
	for (const name of CUSTOMERS) expect(within(table).getAllByText(name)).toHaveLength(1);
	expectEachNameOnce();
}

describe('the dashboard list', () => {
	it('builds only the phone rows on a phone', async () => {
		await resizeTo(390);
		render(DashboardList, { props: { look: createLook() } });

		expectPhoneList();
	});

	it('builds only the table rows on a desktop', async () => {
		await resizeTo(1440);
		render(DashboardList, { props: { look: createLook() } });

		expectDesktopTable();
	});

	it('switches layout when a desktop window turns narrow and back, with no reload', async () => {
		await resizeTo(1440);
		render(DashboardList, { props: { look: createLook() } });
		expectDesktopTable();

		await resizeTo(767);
		expectPhoneList();

		await resizeTo(768);
		expectDesktopTable();
	});
});
