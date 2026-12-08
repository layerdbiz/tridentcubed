// The base component's light path (Justin, 2026-11-26: every library component is on the base component, an avatar
// in every list row too). A component that asks for no layout and none of the base props is drawn without Root; these
// pin that it is drawn exactly as Root would draw it, and that anything else still goes through Root.
import { render } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { createAttachmentKey } from 'svelte/attachments';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import Component from './component.svelte';
import Rooted from './rooted.svelte';

const words = createRawSnippet(() => ({ render: () => '<b>Words</b>' }));
const own = createRawSnippet((args: () => { props: Record<string, unknown> }) => ({
	render: () =>
		`<span class="${String(args().props.class ?? '')}" style="${String(args().props.style ?? '')}">own</span>`
}));

// The elements alone: Svelte's markers between them differ, the page does not.
function drawn(props: Record<string, unknown>, which: typeof Component | typeof Rooted): string {
	const { container, unmount } = render(which, { props });
	const html = container.innerHTML
		.replace(/<!--[^]*?-->/g, '')
		.replace(/\s+/g, ' ')
		.trim();
	unmount();
	return html;
}

const CASES: Record<string, Record<string, unknown>> = {
	bare: {},
	label: { label: 'Hello' },
	children: { children: words },
	look: { tag: 'span', lite: true, primary: true, sm: true, class: 'gap-1', title: 'Look' },
	appearance: { color: 'accent', appearance: 'outline', invert: true },
	unstyled: { unstyled: true, class: 'plain' },
	style: { style: 'color: red', 'data-x': '1', role: 'note' },
	disabled: { tag: 'button', disabled: true, type: 'button', label: 'Go' },
	'unstyled disabled': {
		tag: 'button',
		unstyled: true,
		disabled: true,
		type: 'button',
		label: 'Go'
	},
	link: { tag: 'a', href: '/x', disabled: true, label: 'Link' },
	override: { component: own, class: 'mine', ghost: true },
	position: { position: 'center', size: 'lg', label: 'Middle' },
	'ghost invert': { ghost: true, invert: true, accent: true, xs: true },
	'glass gradient': { glass: true, gradient: true, class: 'x' },
	'size shorthand': { xxl: true, xxs: true, neutral: true },
	attributes: {
		tag: 'span',
		'aria-label': 'Count',
		title: '3 projects',
		style: 'min-width: 16px;',
		id: 'n'
	},
	// #563: watched, and still drawn as Root draws it.
	observe: { observe: true, label: 'Watched' },
	'observe options': {
		observe: { threshold: 0, rootMargin: '-20% 0px -79% 0px' },
		tag: 'li',
		primary: true,
		class: 'mine'
	},
	'observe override': { observe: true, component: own, class: 'mine', ghost: true },
	// #707: a child placed on a rail is drawn without Root, the rail its class and column.
	rail: { rail: 'lg', label: 'On a rail' },
	'rail alias': { rail: 'popout', class: 'mine', children: words },
	'rail gutter': { rail: 'gutter-lg', primary: true, label: 'Pulled in' },
	'rail inset': { rail: 'content', inset: 'md', label: 'Inset' },
	'rail full inset': { rail: 'full', inset: '3rem', style: 'color: red', label: 'Bleed' },
	'rail edge': { rail: 'left-xxl', tag: 'section', label: 'Edge' },
	'rail unknown': { rail: 'nowhere', label: 'Plain' },
	'rail empty': { rail: 'xl', class: 'mine' },
	'inset alone': { inset: 'lg', label: 'Nothing to pull in' }
};

// Every colour in every appearance, as props and as shorthands: the light path builds its classes in one pass now
// (#381), and must still give exactly what Root gives.
for (const color of ['base', 'neutral', 'primary', 'secondary', 'accent', 'danger']) {
	for (const appearance of ['heavy', 'lite', 'outline', 'ghost', 'glass', 'gradient']) {
		CASES[`${color} ${appearance}`] = { color, appearance, label: 'x' };
		CASES[`${color} ${appearance} shorthands`] = {
			[color]: true,
			[appearance]: true,
			class: 'mine',
			label: 'x'
		};
	}
}

describe('Component', () => {
	for (const [name, props] of Object.entries(CASES)) {
		it(`draws "${name}" exactly as Root does`, () => {
			expect(drawn(props, Component)).toBe(drawn(props, Rooted));
		});
	}

	it('hands an attachment on to the element', () => {
		let seen: Element | undefined;
		const key = createAttachmentKey();
		render(Component, {
			props: { [key]: (element: Element) => void (seen = element), tag: 'span' }
		});

		expect(seen?.tagName).toBe('SPAN');
	});

	// #402: an unstyled button told it is disabled is disabled, as a styled one is; it lost the attribute before.
	it('keeps a button disabled when it is unstyled', () => {
		const { container } = render(Component, {
			props: { tag: 'button', unstyled: true, disabled: true, type: 'button', label: 'Go' }
		});

		expect(container.querySelector('button')?.disabled).toBe(true);
	});

	describe('watched with observe (#563)', () => {
		// The browser's IntersectionObserver, played by hand: each element watched, and the call that answers for it.
		const watched: { element: Element; tell: IntersectionObserverCallback; by: object }[] = [];
		class Watch {
			constructor(private tell: IntersectionObserverCallback) {}
			observe(element: Element) {
				watched.push({ element, tell: this.tell, by: this });
			}
			unobserve() {}
			disconnect() {}
			takeRecords() {
				return [];
			}
		}

		function tellInView(element: Element, isIntersecting: boolean) {
			for (const each of watched.filter((one) => one.element === element))
				each.tell(
					[{ isIntersecting, intersectionRatio: isIntersecting ? 1 : 0, target: element } as never],
					each.by as IntersectionObserver
				);
		}

		afterEach(() => {
			vi.unstubAllGlobals();
			watched.length = 0;
		});

		it('watches its element without Root, and marks it active while in view', async () => {
			vi.stubGlobal('IntersectionObserver', Watch);
			const { container } = render(Component, {
				props: { observe: true, tag: 'section', label: 'Watched' }
			});
			const section = container.querySelector('section')!;
			await vi.waitFor(() => expect(watched.some((one) => one.element === section)).toBe(true));

			tellInView(section, true);
			await vi.waitFor(() => expect(section.classList.contains('active')).toBe(true));
			tellInView(section, false);
			await vi.waitFor(() => expect(section.classList.contains('active')).toBe(false));
		});

		it('hands its watch to its component snippet, as the full path does', () => {
			vi.stubGlobal('IntersectionObserver', Watch);
			const drawnBy = createRawSnippet((args: () => { observe?: { isIntersecting: boolean } }) => ({
				render: () =>
					`<li>${args().observe ? `watched, in view: ${args().observe?.isIntersecting}` : 'not watched'}</li>`
			}));

			const { container } = render(Component, { props: { observe: true, component: drawnBy } });

			expect(container.querySelector('li')?.textContent).toBe('watched, in view: false');
		});
	});

	// #681: a position named with a place, a range or a short name is a layout snippet like `left`, and is drawn.
	it('draws a layout snippet given by any spelling of its position', () => {
		for (const spelling of ['leftCC', 'a1c3', 'tl', 'row', 'b2LC']) {
			const { container, unmount } = render(Component, { props: { [spelling]: words } });

			expect(container.querySelector('b')?.textContent, spelling).toBe('Words');
			unmount();
		}
	});

	it('still lays out through Root when asked for layout', () => {
		const { container } = render(Component, {
			props: { grid: 'rails', rails: 'content', children: words }
		});

		expect(container.innerHTML).toContain('is-rails');
	});
});

// A submit button's value tells the server which one was pressed (the app's sign-in: Google or Microsoft, #697). The
// base component binds `value` only on a field; on any other element it is an attribute, on every path.
describe('value on an element that is not a field', () => {
	it('reaches the element on the light, quick and full paths', () => {
		for (const props of [
			{ tag: 'button', value: 'google' },
			{ tag: 'button', value: 'google', center: words },
			{ tag: 'button', value: 'google', center: words, debug: true }
		]) {
			const { container, unmount } = render(Component, { props });
			expect(container.querySelector('button')?.getAttribute('value')).toBe('google');
			unmount();
		}
	});
});
