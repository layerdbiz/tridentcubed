// What the frame that draws a library component is told, and what it draws from it (#584). The shell writes the
// component, its story, the props set in the Props panel and the background into the frame's address after the `#`,
// so a change in the panel reaches the frame without loading it again, and the same address is a link to send. A
// page that shows every component at once draws each in a small frame of its own, marked `card=1`.
import type { ComponentInfoType, PropType } from '@layerd/tools/files.component';

/** A component's small frame on a page that shows them all: its Main, on the background the Controls set. */
export function toCardUrl(
	slug: string,
	background: string,
	helpers: Record<string, unknown> = {}
): string {
	return `/render#c=${slug}&story=main&bg=${background}${toHelperExtra(helpers)}&card=1`;
}

/**
 * The helpers every library component is built with (Justin, 2026-12-02: "helper classes built into every
 * component", apart from a component's own props): what the base component takes from any of them. The Controls
 * set them for the whole page, so every drawing on it wears them, and they are handed over after a component's own
 * props.
 */
export type HelperType = {
	name: string;
	control: 'choice' | 'text' | 'switch';
	options?: string[];
	hint: string;
};

export const HELPERS: HelperType[] = [
	{
		name: 'debug',
		control: 'choice',
		options: ['auto', 'box', 'grid', 'rails', 'all'],
		hint: 'Outlines: the box and its size, the grid, the rails, or all of them'
	},
	{
		name: 'grid',
		control: 'choice',
		options: ['full', 'inline', 'rails'],
		hint: 'Lays the component out on the grid system'
	},
	{ name: 'rails', control: 'text', hint: 'Makes it a rails container: content, lg, xl, full…' },
	{
		name: 'rail',
		control: 'text',
		hint: 'Its place inside a rails container: content, full, left…'
	},
	{ name: 'inset', control: 'text', hint: 'How far in from the rail: sm, md, lg…' },
	{ name: 'cols', control: 'text', hint: 'Columns of its grid' },
	{ name: 'rows', control: 'text', hint: 'Rows of its grid' },
	{ name: 'gap', control: 'text', hint: 'Space between what it holds' },
	{ name: 'scroll', control: 'switch', hint: 'Watches its scroll' }
];

/** The helpers as the props a component is handed: Debug's choices are the base component's own forms of it. */
export function toHelperProps(helpers: Record<string, unknown>): Record<string, unknown> {
	const props: Record<string, unknown> = {};
	for (const helper of HELPERS) {
		const value = helpers[helper.name];
		if (value === undefined || value === '' || value === false) continue;
		if (helper.name !== 'debug') props[helper.name] = value;
		else if (value === 'auto') props.debug = true;
		else if (value === 'all') props.debug = { auto: true, box: true, grid: true, rails: true };
		else if (typeof value === 'string' && helper.options?.includes(value))
			props.debug = { [value]: true };
	}
	return props;
}

/** What the helpers add to a frame's address; nothing when none is set. */
export function toHelperExtra(helpers: Record<string, unknown>): string {
	const set = Object.fromEntries(
		Object.entries(helpers).filter(
			([, value]) => value !== undefined && value !== '' && value !== false
		)
	);
	return Object.keys(set).length ? `&h=${encodeURIComponent(JSON.stringify(set))}` : '';
}

export type RenderType = {
	/** The component, by its folders in the library: `atoms/button`. */
	slug: string;
	/** A first folder of the library (`atoms`) when every component in it is drawn at once; empty otherwise. */
	all: string;
	story: string;
	props: Record<string, unknown>;
	/** The helpers the Controls set for every drawing on the page (`HELPERS`). */
	helpers: Record<string, unknown>;
	background: string;
	/** True when the frame is one small card of a page that shows every component at once. */
	isCard: boolean;
};

/** One drawing of the component: the props it is given, and the words under it when a story shows several. */
export type DrawnType = { caption: string; props: Record<string, unknown> };

/** What the Props panel adds to a component's frame address. */
export function toRenderExtra(
	props: Record<string, unknown>,
	background: string,
	helpers: Record<string, unknown> = {}
): string {
	return `&p=${encodeURIComponent(JSON.stringify(props))}&bg=${background}${toHelperExtra(helpers)}`;
}

export function fromRenderHash(hash: string): RenderType {
	const params = new URLSearchParams(hash.replace(/^#/, ''));
	function read(key: string): Record<string, unknown> {
		try {
			const found: unknown = JSON.parse(params.get(key) ?? '{}');
			if (found && typeof found === 'object' && !Array.isArray(found))
				return found as Record<string, unknown>;
		} catch {
			// An address cut short: the component is drawn as it comes.
		}
		return {};
	}
	const props = read('p');
	return {
		slug: params.get('c') ?? '',
		all: params.get('all') ?? '',
		story: params.get('story') ?? 'main',
		props,
		helpers: read('h'),
		background: params.get('bg') ?? 'none',
		isCard: params.get('card') === '1'
	};
}

/** The props a component starts with: its own name as its words, so something shows. */
export function toStartProps(info: ComponentInfoType): Record<string, unknown> {
	return info.takes.label ? { label: info.name } : {};
}

/**
 * What a story draws. Main draws the component once with the panel's props. A story for a prop draws it once for
 * each value the prop may take; one his notes name draws each switch it lists, or everything it sets at once.
 */
export function toDrawn(
	info: ComponentInfoType,
	slug: string,
	props: Record<string, unknown>
): DrawnType[] {
	const story = info.stories.find((each) => each.slug === slug);
	if (!story) return [{ caption: '', props }];

	if (story.prop) {
		const name = story.prop;
		const options = info.props.find((prop) => prop.name === name)?.options ?? [];
		return options.map((value) => ({ caption: value, props: { ...props, [name]: value } }));
	}
	if (story.values)
		return story.values.map((value) => ({ caption: value, props: { ...props, [value]: true } }));
	return [{ caption: '', props: { ...props, ...story.props } }];
}

/** A prop's value after the panel changes it: emptied text and numbers fall back to the component's own. */
export function toPropValue(prop: PropType, value: unknown): unknown {
	if (prop.control === 'switch') return Boolean(value);
	if (value === '' || value === null || value === undefined) return undefined;
	if (prop.control === 'number') {
		const amount = Number(value);
		return Number.isFinite(amount) ? amount : undefined;
	}
	return String(value);
}
