import { describe, expect, it } from 'vite-plus/test';
import { demos, docs } from './catalog.entries';

// The route folder `(app)` has brackets, which a glob reads as a group unless escaped: the dev server then found no
// docs or demos while the build still did.
describe('the docs and demos Play lists', () => {
	it('are found from their route files', () => {
		expect(docs.map((entry) => entry.label)).toContain('Colors');
		expect(demos.map((entry) => entry.href)).toContain('/demos/grid');
	});
});
