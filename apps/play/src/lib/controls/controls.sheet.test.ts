import { describe, expect, test } from 'vite-plus/test';
import { fromKeptSheet, SHEET_LEAST, toLetGo, toSheetHeight } from './controls.sheet';

describe('toSheetHeight', () => {
	test('stays between the least height and the window less what stays clear', () => {
		expect(toSheetHeight(50, 900)).toBe(SHEET_LEAST);
		expect(toSheetHeight(500, 900)).toBe(500);
		expect(toSheetHeight(2000, 900)).toBe(760);
	});

	test('a window too short still gets the least height', () => {
		expect(toSheetHeight(400, 200)).toBe(SHEET_LEAST);
	});
});

describe('fromKeptSheet', () => {
	test('starts at most of the window, no more than 600', () => {
		expect(fromKeptSheet(null, 844)).toBe(591);
		expect(fromKeptSheet(null, 1200)).toBe(600);
	});

	test('a kept height comes back, held to this window', () => {
		expect(fromKeptSheet('420', 844)).toBe(420);
		expect(fromKeptSheet('9000', 844)).toBe(704);
		expect(fromKeptSheet('nope', 1200)).toBe(600);
	});
});

describe('toLetGo', () => {
	test('a tap closes the sheet', () => {
		expect(toLetGo(2, 500)).toBe('close');
	});

	test('a drag keeps it open at its new height, unless it went below the least', () => {
		expect(toLetGo(-120, 620)).toBe('stay');
		expect(toLetGo(200, 300)).toBe('stay');
		expect(toLetGo(400, 100)).toBe('close');
	});
});
