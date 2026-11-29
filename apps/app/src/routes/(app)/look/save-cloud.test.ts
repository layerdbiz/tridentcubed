// The header's cloud reads the look state the app's layout makes once (#460): no piece is handed it any more, so
// this draws the cloud with a look state set around it, as the layout does, and checks that it follows that one.
import { fireEvent, render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vite-plus/test';
import { LookState, withLook } from './look.state.svelte';
import SaveCloud from './save-cloud.svelte';

function show(change: (look: LookState) => void = () => {}) {
	let look!: LookState;
	render(
		withLook(SaveCloud, () => {
			look = new LookState();
			change(look);
			return look;
		})
	);
	return look;
}

describe('the save cloud', () => {
	it('says Saved for a look state with nothing waiting', () => {
		show();
		expect(screen.getByRole('status', { name: 'Saved' })).toBeTruthy();
	});

	it("shows the look state's own save state", () => {
		show((look) => {
			look.sync = { state: 'saving', reason: '', retry() {} };
		});
		expect(screen.getByRole('status', { name: 'Saving' })).toBeTruthy();
	});

	it('opens the Not saved sheet of that same look state', async () => {
		const look = show((made) => {
			made.sync = { state: 'failed', reason: 'The server could not save it.', retry() {} };
		});
		expect(look.isSaveSheetOpen).toBe(false);
		await fireEvent.click(screen.getByRole('button', { name: 'Not saved. Show why' }));
		expect(look.isSaveSheetOpen).toBe(true);
	});

	it('cannot be drawn outside the layout that makes the look state', () => {
		expect(() => render(SaveCloud)).toThrow(/context/i);
	});
});
