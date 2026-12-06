// The Version (#566): the app's version as people read it, from the release tags the build reads. Every place that
// names the version shows this one piece (Justin, 2026-11-30), so none falls behind as the login page's typed-in
// v1.0.0 did.
import { render } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import { VERSION_LABEL } from '#lib/app/releases/releases.constants.js';
import Version from './version.svelte';

describe('Version', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it("shows the version this build was made as, the release tags' label", () => {
		const { container } = render(Version);

		const version = container.firstElementChild;
		expect(version?.tagName).toBe('SPAN');
		expect(version?.textContent?.trim()).toBe(VERSION_LABEL);
		expect(VERSION_LABEL).toMatch(/^v\d+\.\d+\.\d+(-next\.\d+)?$|^Not released yet$/);
	});

	it('takes its look and its element from outside, as every piece on the base component does', () => {
		const { container } = render(Version, {
			props: { tag: 'p', class: 'font-mono text-sm', size: 'lg' }
		});

		const version = container.firstElementChild;
		expect(version?.tagName).toBe('P');
		expect(version?.classList.contains('font-mono')).toBe(true);
		expect(version?.classList.contains('lg')).toBe(true);
		expect(version?.textContent?.trim()).toBe(VERSION_LABEL);
	});

	it('always says the version, whatever words a place hands it', () => {
		const { container } = render(Version, { props: { label: 'v1.0.0' } });

		expect(container.firstElementChild?.textContent?.trim()).toBe(VERSION_LABEL);
	});
});
