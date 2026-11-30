// The Spinner (#486): the one turning ring. It is one animated picture every place shares, so every spinner on the
// screen turns in step and keeps turning while the app is busy (Justin, 2026-11-29).
import { render } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import Spinner from './spinner.svelte';

describe('Spinner', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('draws the one spinner picture, the same file in every place', () => {
		const { container } = render(Spinner);
		render(Spinner, { props: { class: 'size-8' } });

		const sources = new Set(
			[...document.querySelectorAll('img')].map((each) => each.getAttribute('src'))
		);
		expect(document.querySelectorAll('img')).toHaveLength(2);
		expect(sources.size).toBe(1);
		expect([...sources][0]).toMatch(/spinner\.gif$/);
		// It says nothing of its own: the place it turns in says what is on its way.
		expect(container.querySelector('img')?.getAttribute('alt')).toBe('');
		expect(container.querySelector('img')?.getAttribute('aria-hidden')).toBe('true');
	});

	it('takes its look from outside, as every piece on the base component does', () => {
		const { container } = render(Spinner, { props: { class: 'size-[2em]', size: 'lg' } });

		const picture = container.querySelector('img');
		expect(picture?.classList.contains('size-[2em]')).toBe(true);
		expect(picture?.classList.contains('lg')).toBe(true);
	});
});
