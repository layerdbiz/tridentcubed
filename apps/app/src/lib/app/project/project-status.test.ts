// The status pill on a project's Page (#376): it shows the project's status, and a tap opens the library's menu of
// every status in the order a project moves through them, each with its dot and a tick by the one it is now.
// Picking one hands it to the app's own status change, which saves it and says so.
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vite-plus/test';
import { type BatchType, draftPanel, type ProjectType, RowsState, withRows } from '#lib/app';
import StatusPill from './project-status.svelte';

function show(status: ProjectType['status'] = 'Draft') {
	const project = { id: 'p1', title: 'Barge loadout survey', status } as ProjectType;
	const setStatus = vi.fn();
	const rows = { setStatus } as unknown as RowsState;
	render(
		withRows(StatusPill, () => rows),
		{ props: { project } }
	);
	return { project, setStatus };
}

async function open() {
	await fireEvent.click(screen.getByRole('button', { name: 'Change Status' }));
	return screen.getByRole('listbox', { name: 'Change Status' });
}

describe('the status pill', () => {
	it("shows the project's status", () => {
		show('Review');
		expect(screen.getByRole('button', { name: 'Change Status' }).textContent).toContain('Review');
	});

	it('opens every status in order, with the one it is now ticked', async () => {
		show('Review');
		const list = await open();
		const options = within(list).getAllByRole('option');
		expect(options.map((option) => option.textContent?.trim())).toEqual([
			'Draft',
			'In Progress',
			'Review',
			'Ready',
			'Sent',
			'Revision',
			'Complete',
			'Archived'
		]);
		expect(options.filter((option) => option.getAttribute('aria-selected') === 'true')).toEqual([
			within(list).getByRole('option', { name: 'Review' })
		]);
	});

	it('gives each status its dot', async () => {
		show();
		const list = await open();
		const dot = within(list).getByRole('option', { name: 'Ready' }).querySelector('.rounded-full');
		expect(dot?.className).toContain('bg-label-teal');
	});

	it('changes the status to the one picked, and closes', async () => {
		const { project, setStatus } = show('Draft');
		await open();
		await fireEvent.click(screen.getByRole('option', { name: 'In Progress' }));
		expect(setStatus).toHaveBeenCalledWith(project, 'In Progress');
		expect(screen.queryByRole('listbox')).toBeNull();
	});
});

// The pill reads the rows state the app's layout makes once (#497): no piece is handed it, so this draws the pill
// with a real rows state set around it, as the layout does, and checks that a pick reaches that copy and is sent.
describe('the status pill and the rows state', () => {
	it('changes the project in the rows state set around it, which then sends it', async () => {
		const sent: BatchType[] = [];
		const rows = new RowsState({
			send: async (batch) => {
				sent.push(batch);
				return { isSaved: true };
			},
			delay: 1
		});
		const id = rows.createProject(draftPanel('Trident Cubed', 'Ana Ruiz'));
		render(
			withRows(StatusPill, () => rows),
			{ props: { project: rows.projects[0] } }
		);

		await open();
		await fireEvent.click(screen.getByRole('option', { name: 'Review' }));

		expect(rows.projects[0].status).toBe('Review');
		// What shell-app.svelte does on every change to what saves.
		rows.sync.notice();
		await vi.waitFor(() => expect(sent).toHaveLength(1));
		expect(sent[0].changes.find((change) => change.table === 'project')).toMatchObject({
			id,
			operation: 'put',
			values: { status: 'Review' }
		});
	});

	it('cannot be drawn outside the layout that makes the rows state', () => {
		const project = { id: 'p1', title: 'Barge loadout survey', status: 'Draft' } as ProjectType;
		expect(() => render(StatusPill, { props: { project } })).toThrow(/context/i);
	});
});
