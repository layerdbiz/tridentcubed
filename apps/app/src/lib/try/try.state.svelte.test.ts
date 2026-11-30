// The versions Justin tries side by side on next (#554): each device keeps its picks, and anything it kept that is no
// longer a version falls back to the recommended one.
import { describe, expect, it } from 'vite-plus/test';
import { getTryChoices, pickTryChoice, readTryChoices } from './try.state.svelte';

// A device's storage.
function storeOf(kept?: string) {
	const items = new Map<string, string>(kept === undefined ? [] : [['trident.try', kept]]);
	return {
		getItem: (key: string) => items.get(key) ?? null,
		setItem: (key: string, value: string) => void items.set(key, value)
	};
}

describe('the versions being tried', () => {
	it('keeps a pick on this device', () => {
		const store = storeOf();
		pickTryChoice('uncover', 'stretch', store);
		expect(getTryChoices().uncover).toBe('stretch');
		expect(readTryChoices(store)).toEqual({ uncover: 'stretch', fade: getTryChoices().fade });
		pickTryChoice('uncover', 'follow', store);
	});

	it('starts on the recommended ones when nothing usable was kept', () => {
		expect(readTryChoices(storeOf())).toEqual({ uncover: 'follow', fade: 'plain' });
		expect(readTryChoices(storeOf('{"uncover":"gone","fade":3}'))).toEqual({
			uncover: 'follow',
			fade: 'plain'
		});
		expect(readTryChoices(storeOf('{not json'))).toEqual({ uncover: 'follow', fade: 'plain' });
	});
});
