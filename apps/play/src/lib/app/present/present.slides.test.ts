import { describe, expect, test } from 'vite-plus/test';
import { toKeyTurn, toLetters, toSlide, turnOf } from './present.slides';

describe('toLetters', () => {
	test('a version is its first letter: Main M, Next N, an idea its own letter', () => {
		expect(toLetters(['Main', 'Next', 'A', 'B'])).toEqual(['M', 'N', 'A', 'B']);
	});

	test('two names with the same first letter take as many letters as tell them apart', () => {
		expect(toLetters(['Main', 'Color', 'Appearance', 'Animation', 'Size'])).toEqual([
			'M',
			'C',
			'Ap',
			'An',
			'S'
		]);
	});

	test('a name of one letter that another starts with keeps its one letter', () => {
		expect(toLetters(['A', 'Appearance'])).toEqual(['A', 'Ap']);
	});

	test('a version of an idea keeps its number: A1, A2', () => {
		expect(toLetters(['Main', 'A', 'A1', 'A2'])).toEqual(['M', 'A', 'A1', 'A2']);
	});
});

describe('turnOf', () => {
	test('a drag let go past a sixth of the room turns: to the left the next, to the right the one before', () => {
		expect(turnOf(-200, 0, 1000)).toBe(1);
		expect(turnOf(200, 0, 1000)).toBe(-1);
	});

	test('a short drag goes back into place', () => {
		expect(turnOf(-100, 0, 1000)).toBe(0);
	});

	test('a flick turns the way it was flicked, however short', () => {
		expect(turnOf(-20, -0.8, 1000)).toBe(1);
		expect(turnOf(20, 0.8, 1000)).toBe(-1);
	});
});

describe('toSlide', () => {
	test('moves by the turn and stops at the first and the last', () => {
		expect(toSlide(1, 1, 3)).toBe(2);
		expect(toSlide(2, 1, 3)).toBe(2);
		expect(toSlide(0, -1, 3)).toBe(0);
		expect(toSlide(0, 5, 0)).toBe(0);
	});
});

describe('toKeyTurn', () => {
	test('the right arrow shows the next, the left arrow the one before', () => {
		expect(toKeyTurn({ key: 'ArrowRight' })).toBe(1);
		expect(toKeyTurn({ key: 'ArrowLeft' })).toBe(-1);
	});

	test('other keys, and arrows held with Ctrl, Alt, Cmd or Shift, are left to the page', () => {
		expect(toKeyTurn({ key: 'ArrowDown' })).toBe(0);
		expect(toKeyTurn({ key: ' ' })).toBe(0);
		expect(toKeyTurn({ key: 'ArrowRight', altKey: true })).toBe(0);
		expect(toKeyTurn({ key: 'ArrowRight', shiftKey: true })).toBe(0);
		expect(toKeyTurn({ key: 'ArrowLeft', metaKey: true })).toBe(0);
		expect(toKeyTurn({ key: 'ArrowLeft', ctrlKey: true })).toBe(0);
	});
});
