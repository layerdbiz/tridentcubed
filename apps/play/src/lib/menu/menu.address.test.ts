import { describe, expect, test } from 'vite-plus/test';
import {
	isOutside,
	toAddress,
	toAddressEntry,
	toAddressLabel,
	toOpenHref,
	toRecent
} from './menu.address';

const PLAY = 'https://play.example.com';

describe('toAddress', () => {
	test('a bare name is a site reached safely, and a full address is kept', () => {
		expect(toAddress('app.example.com/projects', PLAY)).toBe('https://app.example.com/projects');
		expect(toAddress('  http://app.example.com  ', PLAY)).toBe('http://app.example.com/');
	});

	test("the viewer's own computer is reached plainly", () => {
		expect(toAddress('localhost:5173', PLAY)).toBe('http://localhost:5173/');
		expect(toAddress('127.0.0.1:4173/jobs', PLAY)).toBe('http://127.0.0.1:4173/jobs');
	});

	test('a path, or a full address of play itself, is one of its own pages', () => {
		expect(toAddress('/docs/colors', PLAY)).toBe('/docs/colors');
		expect(toAddress('play.example.com/workflow?x=1#top', PLAY)).toBe('/workflow?x=1#top');
	});

	test('what is not an address a page loads from is refused', () => {
		expect(toAddress('', PLAY)).toBeNull();
		expect(toAddress('two words', PLAY)).toBeNull();
		expect(toAddress('javascript://alert(1)', PLAY)).toBeNull();
		expect(toAddress('ftp://files.example.com', PLAY)).toBeNull();
		expect(toAddress('//other.example.com', PLAY)).toBeNull();
		expect(toAddress('nodots', PLAY)).toBeNull();
	});
});

describe('an address as a page of play', () => {
	test('it is one entry with one page, opened at /open', () => {
		const entry = toAddressEntry('https://app.example.com/projects');
		expect(entry).toMatchObject({
			kind: 'address',
			label: 'app.example.com/projects',
			href: '/open?u=https%3A%2F%2Fapp.example.com%2Fprojects'
		});
		expect(entry.options).toEqual([
			{
				slug: 'main',
				label: 'Main',
				url: 'https://app.example.com/projects',
				page: 'https://app.example.com/projects'
			}
		]);
		expect(toOpenHref('/docs/colors')).toBe('/open?u=%2Fdocs%2Fcolors');
	});

	test('only an address on another site is outside', () => {
		expect(isOutside('https://app.example.com/')).toBe(true);
		expect(isOutside('/docs/colors')).toBe(false);
		expect(toAddressLabel('https://app.example.com/')).toBe('app.example.com');
	});
});

describe('toRecent', () => {
	test('the one just opened goes first, once, and only the newest few are kept', () => {
		expect(toRecent(['a', 'b', 'c'], 'b')).toEqual(['b', 'a', 'c']);
		expect(toRecent(['a', 'b', 'c'], 'd', 3)).toEqual(['d', 'a', 'b']);
	});
});
