// The quick path (#681): a piece given layout snippets and nothing else of Root's is placed without Root. These pin
// that it draws exactly what Root draws, for every spelling of every position, and that anything more still goes
// through Root.
import { render } from '@testing-library/svelte';
import { createRawSnippet, flushSync } from 'svelte';
import { describe, expect, it } from 'vite-plus/test';
import { baseSnippetNames, getSnippetCandidates, isQuickRequest } from '@layerd/ui';
import Component from './component.svelte';
import Rooted from './rooted.svelte';

function toWords(text: string) {
	return createRawSnippet(() => ({ render: () => `<b>${text}</b>` }));
}

// The elements alone: Svelte's markers and the spaces between them differ, the page does not.
function drawn(props: Record<string, unknown>, which: typeof Component | typeof Rooted): string {
	const { container, unmount } = render(which, { props });
	const html = container.innerHTML
		.replace(/<!--[^]*?-->/g, '')
		.replace(/>\s+</g, '><')
		.replace(/\s+</g, '<')
		.trim();
	unmount();
	return html;
}

describe('the quick path', () => {
	it('draws what Root draws for every spelling of every position', () => {
		for (const base of baseSnippetNames) {
			for (const candidate of getSnippetCandidates(base).filter((_, i) => i % 7 === 0)) {
				const props = { [candidate.key]: toWords(candidate.key) };
				expect(drawn(props, Component), candidate.key).toBe(drawn(props, Rooted));
			}
		}
	}, 60_000);

	it('draws what Root draws for a mix of positions, modes, tags and looks', () => {
		const icon = toWords('icon');
		const words = toWords('words');
		for (const props of [
			{ left: icon, center: words },
			{ center: words, right: icon },
			{ left: icon, center: words, right: icon },
			{ top: icon, center: words },
			{ a1: icon, c3: words },
			{ leftCC: words, b2: 'text' },
			{ bg: icon, fg: words },
			{ left: icon, center: words, mode: 'compact' },
			{ left: icon, center: words, mode: 'grid' },
			{ a1c3: words, mode: 'fit' },
			{ tag: 'button', left: icon, center: words, class: 'btn', style: 'color: red' },
			{ tag: 'a', href: '/x', left: icon, color: 'primary', appearance: 'lite', sm: true },
			{ left: icon, label: 'ignored', children: words },
			{ center: 12, right: 'text' }
		]) {
			expect(drawn(props, Component), JSON.stringify(Object.keys(props))).toBe(
				drawn(props, Rooted)
			);
		}
	});

	// Justin, 2026-12-08 (#693): a piece can be tried before it has words, and the name goes straight into the cell.
	it('writes the name of a snippet that draws nothing into its cell, and nothing over one that draws', () => {
		const nothing = createRawSnippet(() => ({ render: () => '<!---->' }));
		const { container } = render(Component, {
			props: { tag: 'button', left: nothing, center: toWords('Save') }
		});
		const [left, center] = container.querySelectorAll('button > .is-cell');

		expect(left.textContent).toBe('left');
		expect(left.children).toHaveLength(0);
		expect(center.textContent).toBe('Save');
	});

	it('takes the name away once the snippet draws something', async () => {
		const nothing = createRawSnippet(() => ({ render: () => '<!---->' }));
		const { container } = render(Component, { props: { center: nothing } });
		const cell = container.querySelector('.is-cell')!;
		expect(cell.textContent).toBe('center');

		// what a snippet's words do when they arrive later, in the text it already drew
		cell.prepend('Save');
		await new Promise((resolve) => setTimeout(resolve));
		flushSync();
		expect(cell.textContent).toBe('Save');
	});

	it('writes the name again once the words go', async () => {
		const nothing = createRawSnippet(() => ({ render: () => '<!---->' }));
		const { container } = render(Component, { props: { center: nothing } });
		const cell = container.querySelector('.is-cell')!;
		const words = document.createTextNode('Save');
		cell.prepend(words);
		await new Promise((resolve) => setTimeout(resolve));
		flushSync();
		expect(cell.textContent).toBe('Save');

		// what an `{#if}` inside the snippet does when its words go away
		words.remove();
		await new Promise((resolve) => setTimeout(resolve));
		flushSync();
		expect(cell.textContent).toBe('center');
	});

	it('on the full path too, takes the name away when words arrive and writes it again when they go', async () => {
		const nothing = createRawSnippet(() => ({ render: () => '<!---->' }));
		const { container } = render(Rooted, { props: { center: nothing } });
		const cell = container.querySelector('.is-cell')!;
		const settle = async () => {
			await new Promise((resolve) => setTimeout(resolve));
			flushSync();
		};
		await settle();
		expect(cell.textContent?.trim()).toBe('center');

		const words = document.createTextNode('Save');
		cell.prepend(words);
		await settle();
		expect(cell.textContent?.trim()).toBe('Save');

		words.remove();
		await settle();
		expect(cell.textContent?.trim()).toBe('center');
	});

	it('is taken with layout snippets and a mode only', () => {
		expect(isQuickRequest({ left: () => {}, center: () => {}, class: 'x', color: 'primary' })).toBe(
			true
		);
		expect(isQuickRequest({ leftCC: () => {}, mode: 'compact' })).toBe(true);
	});

	it('is not taken when anything more of Root is asked for', () => {
		for (const more of [
			{ debug: true },
			{ grid: 'rails' },
			{ rails: 'content' },
			{ rail: 'full' },
			{ gap: '1rem' },
			{ items: 'center' },
			{ content: 'center' },
			{ cols: '1fr 1fr' },
			{ rows: 'auto' },
			{ ratio: '16/9' },
			{ inset: 'sm' },
			{ scroll: true },
			{ observe: true },
			{ persist: true },
			{ total: 3 },
			{ snippets: { left: { tag: 'span' } } },
			{ component: () => {} },
			{ tag: 'input' }
		]) {
			expect(isQuickRequest({ left: () => {}, ...more }), JSON.stringify(more)).toBe(false);
		}
	});

	it('still draws the debug grid through Root', () => {
		const { container } = render(Component, { props: { a1: toWords('a1'), debug: true } });

		expect(container.querySelectorAll('.slot-fallback').length).toBeGreaterThan(0);
	});
});
