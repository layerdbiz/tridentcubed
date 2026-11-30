// A project's tabs in its address (#499): `/projects/<id>/edit` opens its Edit and `/projects/<id>/preview` its
// Preview, its Page has no tab of its own (`/projects/<id>`), and any other name is no page at all.
import { describe, expect, it } from 'vite-plus/test';
import { PROJECT_TAB_PATHS, toProjectTab } from './project.utils';

describe('a project’s tab in an address', () => {
	it('is Edit or Preview, as their tabs are named on screen', () => {
		expect(PROJECT_TAB_PATHS).toEqual(['edit', 'preview']);
	});

	it('is read from its name in the address', () => {
		expect(toProjectTab('edit')).toBe('edit');
		expect(toProjectTab('preview')).toBe('preview');
	});

	it('is no tab for the Page, which has none in the address, nor for any other name', () => {
		for (const name of ['', 'page', 'Edit', 'previews', 'edit ', 'signature', 'settings'])
			expect(toProjectTab(name)).toBeUndefined();
	});
});
