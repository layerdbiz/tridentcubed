// @vitest-environment jsdom
import { describe, expect, test } from 'vite-plus/test';
import { fromPlace, toMarkedSelector, toPlace, toPressable, toShare } from './frame.sync';

describe('an element is found again by its place in the page', () => {
	test('which child of which child, down from the body', () => {
		document.body.innerHTML = '<header></header><main><p>one</p><button>two</button></main>';
		const button = document.querySelector('button');

		expect(toPlace(button)).toEqual([1, 1]);
		expect(fromPlace(document, [1, 1])).toBe(button);
	});

	test('the page itself has no place: the document, its html and its body', () => {
		expect(toPlace(document)).toEqual([]);
		expect(toPlace(document.documentElement)).toEqual([]);
		expect(toPlace(document.body)).toEqual([]);
	});

	test('a place another page does not have finds nothing', () => {
		document.body.innerHTML = '<main><p>one</p></main>';

		expect(fromPlace(document, [0, 3])).toBeNull();
	});

	test('the words inside an element stand for the element', () => {
		document.body.innerHTML = '<main><p>one</p></main>';
		const words = document.querySelector('p')?.firstChild ?? null;

		expect(toPlace(words)).toEqual([0, 0]);
	});
});

describe('how far along a scroll is', () => {
	test('a share of the whole way, whatever the page is tall', () => {
		expect(toShare(0, 2000, 500)).toBe(0);
		expect(toShare(750, 2000, 500)).toBe(0.5);
		expect(toShare(1500, 2000, 500)).toBe(1);
	});

	test('a page with nowhere to scroll stays at the start', () => {
		expect(toShare(0, 500, 500)).toBe(0);
	});
});

describe('a look only the browser can set also answers to a mark', () => {
	test('hover and the three kinds of focus each answer to their mark', () => {
		expect(toMarkedSelector('.a:hover')).toBe('.a:is(:hover, [data-play-hover])');
		expect(toMarkedSelector('.a:focus-visible, .a:focus')).toBe(
			'.a:is(:focus-visible, [data-play-seen]), .a:is(:focus, [data-play-focus])'
		);
		expect(toMarkedSelector('.field:focus-within .label')).toBe(
			'.field:is(:focus-within, [data-play-within]) .label'
		);
	});

	test('a rule for "while not in use" stays away from the frame in use and from a marked one', () => {
		expect(toMarkedSelector('.field.empty:not(:focus-within, .bare) legend')).toBe(
			'.field.empty:not(:is(:focus-within, [data-play-within]), .bare) legend'
		);
	});

	test('a class that only has the word in its name is left alone, and so is a rule with neither', () => {
		expect(toMarkedSelector('.hover\\:x:hover')).toBe('.hover\\:x:is(:hover, [data-play-hover])');
		expect(toMarkedSelector('.md\\:hover\\:x')).toBeNull();
		expect(toMarkedSelector('.a')).toBeNull();
	});

	test('a rule done once is not done again', () => {
		expect(toMarkedSelector('.a:is(:hover, [data-play-hover])')).toBeNull();
	});
});

describe('a press is passed on to what can be pressed', () => {
	test('a press on an icon drawn in SVG goes to its button', () => {
		document.body.innerHTML =
			'<button id="b"><svg viewBox="0 0 24 24"><path d="M0 0h1"/></svg></button>';
		const path = document.querySelector('path');
		expect(toPressable(path)?.id).toBe('b');
	});

	test('a button is its own', () => {
		document.body.innerHTML = '<button id="b">Go</button>';
		expect(toPressable(document.getElementById('b'))?.id).toBe('b');
	});

	test('nothing found is nothing', () => {
		expect(toPressable(null)).toBeNull();
	});
});
