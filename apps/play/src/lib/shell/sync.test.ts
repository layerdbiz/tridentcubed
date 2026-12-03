// @vitest-environment jsdom
import { describe, expect, test } from 'vite-plus/test';
import { fromPlace, toMarkedRule, toPlace, toShare } from './sync';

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

describe('a look only the browser can set is written again as a mark', () => {
	test('hover and the three kinds of focus each get their mark', () => {
		expect(toMarkedRule('.a:hover { color: red; }')).toBe('.a[data-play-hover] { color: red; }');
		expect(toMarkedRule('.a:focus-visible, .a:focus { outline: 0; }')).toBe(
			'.a[data-play-focus], .a[data-play-focus] { outline: 0; }'
		);
		expect(toMarkedRule('.field:focus-within .label { top: 0; }')).toBe(
			'.field[data-play-within] .label { top: 0; }'
		);
	});

	test('a rule inside another, and a group that hovers, are written the same way', () => {
		expect(toMarkedRule('.a { &:hover { @media (hover: hover) { color: red; } } }')).toBe(
			'.a { &[data-play-hover] { @media (hover: hover) { color: red; } } }'
		);
		expect(toMarkedRule('.group:hover .b { opacity: 1; }')).toBe(
			'.group[data-play-hover] .b { opacity: 1; }'
		);
	});

	test('a class that only has the word in its name is left alone, and so is a rule with neither', () => {
		expect(toMarkedRule('.hover\\:x:hover { color: red; }')).toBe(
			'.hover\\:x[data-play-hover] { color: red; }'
		);
		expect(toMarkedRule('.md\\:hover\\:x { color: red; }')).toBeNull();
		expect(toMarkedRule('.a { color: red; }')).toBeNull();
	});
});
