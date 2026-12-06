// The header's cloud reads the two states the app's layout makes once (#460, #497): how saving goes from the rows
// state, and the Not saved sheet from the look state. No piece is handed them, so this draws the cloud with both set
// around it, as the layout does, and checks that it follows those.
import { fireEvent, render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vite-plus/test';
import { LookState, RowsState, withLook, withRows } from '#lib/app';
import SaveCloud from './page-save-state.svelte';

function show(change: (rows: RowsState) => void = () => {}) {
	const rows = new RowsState();
	let look!: LookState;
	render(
		withRows(
			withLook(SaveCloud, () => (look = new LookState(rows))),
			() => {
				change(rows);
				return rows;
			}
		)
	);
	return look;
}

describe('the save cloud', () => {
	it('says Saved for a rows state with nothing waiting', () => {
		show();
		expect(screen.getByRole('status', { name: 'Saved' })).toBeTruthy();
	});

	it("shows the rows state's own save state", () => {
		show((rows) => {
			rows.sync.state = 'saving';
		});
		expect(screen.getByRole('status', { name: 'Saving' })).toBeTruthy();
	});

	it('opens the Not saved sheet of that same look state', async () => {
		const look = show((rows) => {
			rows.sync.state = 'failed';
			rows.sync.reason = 'The server could not save it.';
		});
		expect(look.isSaveSheetOpen).toBe(false);
		await fireEvent.click(screen.getByRole('button', { name: 'Not saved. Show why' }));
		expect(look.isSaveSheetOpen).toBe(true);
	});

	it('cannot be drawn outside the layout that makes the states', () => {
		expect(() => render(SaveCloud)).toThrow(/context/i);
	});
});
