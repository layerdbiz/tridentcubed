import { describe, expect, test } from 'vite-plus/test';
import {
	fromThrough,
	isMedia,
	isPublicHost,
	toThrough,
	toImportMap,
	toThroughCss,
	toThroughFallback,
	toThroughHtml,
	toThroughLink
} from './site.through';

describe('toThrough', () => {
	test('a public site on https is passed through play, with its path, search and place', () => {
		expect(toThrough('https://www.example.com/')).toBe('/through/www.example.com/');
		expect(toThrough('https://example.com/about?x=1#team')).toBe(
			'/through/example.com/about?x=1#team'
		);
	});

	test("the viewer's own computer, a number address, plain http and odd ports are not", () => {
		expect(toThrough('http://localhost:5173/')).toBeNull();
		expect(toThrough('https://127.0.0.1/')).toBeNull();
		expect(toThrough('http://example.com/')).toBeNull();
		expect(toThrough('https://example.com:8443/')).toBeNull();
		expect(toThrough('https://printer.local/')).toBeNull();
		expect(toThrough('/docs/colors')).toBeNull();
	});
});

describe('fromThrough', () => {
	test('a pass-through path is its site again', () => {
		expect(fromThrough('/through/example.com/privacy')?.href).toBe('https://example.com/privacy');
		expect(fromThrough('/through/example.com')?.href).toBe('https://example.com/');
	});

	test('anything else is not', () => {
		expect(fromThrough('/through/localhost/x')).toBeNull();
		expect(fromThrough('/through/10.0.0.1/x')).toBeNull();
		expect(fromThrough('/prototype/kit')).toBeNull();
	});
});

test('only a name with a dot on the internet is a public host', () => {
	expect(isPublicHost('www.example.com')).toBe(true);
	expect(isPublicHost('localhost')).toBe(false);
	expect(isPublicHost('192.168.1.4')).toBe(false);
	expect(isPublicHost('box.internal')).toBe(false);
	expect(isPublicHost('evil.com@x')).toBe(false);
});

test('pictures, video and documents come straight from their site', () => {
	expect(isMedia('/photos/night.webp')).toBe(true);
	expect(isMedia('/files/menu.PDF')).toBe(true);
	expect(isMedia('/_app/immutable/start.js')).toBe(false);
	expect(isMedia('/fonts/inter.woff2')).toBe(false);
});

describe('rewriting a page', () => {
	test("addresses from the site's root start at its place on play; others are left", () => {
		const html =
			'<a href="/privacy">P</a><img src=\'/a.webp\'><a href="//cdn.x.com/y">C</a>' +
			'<a href="https://example.com/z">Z</a><link href="./_app/a.css"><a href="#top">T</a>';
		expect(toThroughHtml(html, 'example.com')).toBe(
			toImportMap('example.com') +
				'<a href="/through/example.com/privacy">P</a><img src=\'/through/example.com/a.webp\'>' +
				'<a href="//cdn.x.com/y">C</a><a href="https://example.com/z">Z</a>' +
				'<link href="./_app/a.css"><a href="#top">T</a>'
		);
	});

	test('every picture of a srcset, and styles in the page', () => {
		expect(
			toThroughHtml(
				'<img srcset="/a.webp 1x, /b.webp 2x"><div style="background:url(/c.png)">',
				'x.com'
			)
		).toBe(
			toImportMap('x.com') +
				'<img srcset="/through/x.com/a.webp 1x, /through/x.com/b.webp 2x">' +
				'<div style="background:url(/through/x.com/c.png)">'
		);
	});

	test("a script's imports from the site's root load through play; play's own stay", () => {
		expect(toImportMap('x.com')).toBe(
			'<script type="importmap">{"imports":{"/":"/through/x.com/","/through/":"/through/"}}</script>'
		);
		expect(toThroughHtml('<html><head lang="en"><title>T</title></head></html>', 'x.com')).toBe(
			`<html><head lang="en">${toImportMap('x.com')}<title>T</title></head></html>`
		);
	});

	test('a style sheet', () => {
		expect(toThroughCss('@import "/base.css"; a{background:url( \'/i.svg\')}', 'x.com')).toBe(
			'@import "/through/x.com/base.css"; a{background:url( \'/through/x.com/i.svg\')}'
		);
	});
});

describe('toThroughFallback', () => {
	const origin = 'https://play.example.com';

	test("what a passed-through page asks of play's root goes to its site's place on play", () => {
		expect(
			toThroughFallback('/_app/pages/a.js?v=1', `${origin}/through/site.com/contact`, origin)
		).toBe('/through/site.com/_app/pages/a.js?v=1');
		expect(toThroughFallback('/icons/x.svg', `${origin}/through/site.com/_app/a.css`, origin)).toBe(
			'/through/site.com/icons/x.svg'
		);
	});

	test("play's own pages, other addresses and no asker are left", () => {
		expect(toThroughFallback('/nope', `${origin}/prototype/kit`, origin)).toBeNull();
		expect(toThroughFallback('/nope', 'https://evil.com/through/site.com/', origin)).toBeNull();
		expect(toThroughFallback('/nope', null, origin)).toBeNull();
		expect(toThroughFallback('/through/x.com/a', `${origin}/through/site.com/`, origin)).toBeNull();
	});
});

describe('toThroughLink', () => {
	const here = 'https://play.example.com/through/www.site.com/';

	test('a link on the same site loads through play', () => {
		expect(toThroughLink('/privacy', here)).toEqual({
			href: '/through/www.site.com/privacy',
			isAway: false
		});
		expect(toThroughLink('/through/www.site.com/terms', here)).toEqual({
			href: '/through/www.site.com/terms',
			isAway: false
		});
		expect(toThroughLink('https://site.com/about', here)).toEqual({
			href: '/through/site.com/about',
			isAway: false
		});
	});

	test('a link to another site opens in a new tab', () => {
		expect(toThroughLink('https://www.linkedin.com/in/x', here)).toEqual({
			href: 'https://www.linkedin.com/in/x',
			isAway: true
		});
	});

	test('a place on the same page, a phone number or an email is left to the page', () => {
		expect(toThroughLink('#About', here)).toBeNull();
		expect(toThroughLink('tel:+15550100', here)).toBeNull();
		expect(toThroughLink('mailto:a@site.com', here)).toBeNull();
	});
});
