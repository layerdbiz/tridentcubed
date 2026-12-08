// When a base component can take the light path, and what its element is given there (Justin, 2026-11-26).
import { describe, expect, it } from 'vite-plus/test';
import { isLightRequest, toLightRootProps, toPlainProps } from './light.ts';

describe('isLightRequest', () => {
	it('is light with only styling props and attributes', () => {
		expect(
			isLightRequest({ tag: 'span', lite: true, class: 'x', title: 'y', top: undefined })
		).toBe(true);
	});

	// #563: a watched piece in a long list costs little more than a plain one.
	it('is light when watched with observe, and with its options', () => {
		expect(isLightRequest({ observe: true, label: 'x' })).toBe(true);
		expect(isLightRequest({ observe: { threshold: 0, rootMargin: '-20% 0px' } })).toBe(true);
	});

	it('is not light when watched with observe and asking for more', () => {
		for (const props of [
			{ observe: true, grid: 'rails' },
			{ observe: true, total: 3 },
			{ observe: true, scroll: true },
			{ observe: true, debug: true }
		]) {
			expect(isLightRequest(props)).toBe(false);
		}
	});

	// #707: a rail only places the piece, a class and a column Root would give it too.
	it('is light when only placed on a rail', () => {
		expect(isLightRequest({ rail: 'content', label: 'Words' })).toBe(true);
		expect(
			isLightRequest({ rail: 'gutter-lg', inset: 'md', primary: true, children: () => {} })
		).toBe(true);
	});

	it("is not light on a rail with nothing in it, so Root shows the rail's name", () => {
		expect(isLightRequest({ rail: 'content' })).toBe(false);
	});

	it('is not light with any layout, base prop or bound value', () => {
		for (const props of [
			{ grid: 'rails' },
			{ rails: 'content' },
			{ rail: 'content', gap: '1rem' },
			{ gap: '1rem' },
			{ left: () => {} },
			{ debug: true },
			{ scroll: true },
			{ persist: true },
			{ total: 3 },
			{ snippets: { a1: {} } },
			{ tag: 'input' },
			{ tag: 'select' }
		]) {
			expect(isLightRequest(props)).toBe(false);
		}
	});
});

// #681: every spelling of a position is layout, not only its plain name; one given nothing to draw is not.
describe('isLightRequest with layout snippets', () => {
	it('is not light with a placed, ranged or short spelling of a position', () => {
		for (const spelling of ['leftCC', 'a1c3', 'tl', 'row', 'b2LC', 'centerCC']) {
			expect(isLightRequest({ [spelling]: () => {} }), spelling).toBe(false);
		}
	});

	it('is light when a spelling of a position is given nothing', () => {
		expect(isLightRequest({ tl: undefined, leftCC: '', a1c3: false, label: 'x' })).toBe(true);
	});
});

describe('toLightRootProps', () => {
	it("turns the styling props into theme classes, the caller's class last, and keeps the attributes", () => {
		const props = toLightRootProps({
			lite: true,
			primary: true,
			sm: true,
			class: 'mine',
			title: 'Hi',
			label: 'x'
		});

		expect(props.class).toBe('theme-lite-primary sm mine');
		expect(props.title).toBe('Hi');
		expect('label' in props).toBe(false);
		expect('lite' in props).toBe(false);
	});
});

describe('toPlainProps', () => {
	it('reads every prop once into a plain object, attachments too', () => {
		const key = Symbol('attachment');
		const reads: PropertyKey[] = [];
		const props = new Proxy({ a: 1, b: 'x', [key]: 'y' } as Record<PropertyKey, unknown>, {
			get(target, name) {
				reads.push(name);
				return target[name];
			}
		});

		const plain = toPlainProps(props);

		expect(plain).toEqual({ a: 1, b: 'x', [key]: 'y' });
		expect(reads).toEqual(['a', 'b', key]);
	});
});
