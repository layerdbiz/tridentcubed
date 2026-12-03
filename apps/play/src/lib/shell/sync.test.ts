// @vitest-environment jsdom
import { describe, expect, test } from 'vite-plus/test';
import { fromPlace, toPlace, toShare } from './sync';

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
