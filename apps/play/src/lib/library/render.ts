// What the frame that draws a library component is told, and what it draws from it (#584). The shell writes the
// component, its story, the props set in the Props panel and the background into the frame's address after the `#`,
// so a change in the panel reaches the frame without loading it again, and the same address is a link to send. A
// page that shows every component at once draws each in a small frame of its own, marked `card=1`.
import type { ComponentInfoType, PropType } from './library';

/** A component's small frame on a page that shows them all: its Main, on the background the Controls set. */
export function toCardUrl(slug: string, background: string): string {
	return `/render#c=${slug}&story=main&bg=${background}&card=1`;
}

export type RenderType = {
	/** The component, by its folders in the library: `atoms/button`. */
	slug: string;
	/** A first folder of the library (`atoms`) when every component in it is drawn at once; empty otherwise. */
	all: string;
	story: string;
	props: Record<string, unknown>;
	background: string;
	/** True when the frame is one small card of a page that shows every component at once. */
	isCard: boolean;
};

/** One drawing of the component: the props it is given, and the words under it when a story shows several. */
export type DrawnType = { caption: string; props: Record<string, unknown> };

/** What the Props panel adds to a component's frame address. */
export function toRenderExtra(props: Record<string, unknown>, background: string): string {
	return `&p=${encodeURIComponent(JSON.stringify(props))}&bg=${background}`;
}

export function fromRenderHash(hash: string): RenderType {
	const params = new URLSearchParams(hash.replace(/^#/, ''));
	let props: Record<string, unknown> = {};
	try {
		const read: unknown = JSON.parse(params.get('p') ?? '{}');
		if (read && typeof read === 'object' && !Array.isArray(read))
			props = read as Record<string, unknown>;
	} catch {
		// An address cut short: the component is drawn as it comes.
	}
	return {
		slug: params.get('c') ?? '',
		all: params.get('all') ?? '',
		story: params.get('story') ?? 'main',
		props,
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
