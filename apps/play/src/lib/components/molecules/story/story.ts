// What a Story draws (Justin, 2026-12-08): a component as it is used, or once for each value of the props it is asked
// for, read from the component's own types by the same reader that lists the library (`__LIBRARY__`,
// `__PROTOTYPES__`). The base component's props (`base`) and the component's own (`props`) are named apart, as he
// writes them; each prop is a row of its values, or with `combine` every combination of them. A menu story
// (`story="color"`, from `toStories` in `@layerd/tools/files.component`) is drawn the same way.
import { createContext } from 'svelte';
import { BASE_SHOWN, type ComponentInfoType } from '@layerd/tools/files.component';

/** Which props to draw: those named, or `true` for every one that takes a short list of values. */
export type StoryPickType = string[] | boolean;

export type StoryAskType = {
	/** The base component's props: `['size', 'color']`. */
	base?: StoryPickType;
	/** The component's own props: `['variant', 'direction']`. */
	props?: StoryPickType;
	/** Every combination of the values, one row for each but the last prop's; otherwise one row for each prop. */
	combine?: boolean;
	/** One of the component's menu stories (`main`, `color`), drawn as the menu shows it. */
	story?: string;
};

/** One drawing: the props it is handed, and the words under it. */
export type StoryDrawnType = { caption: string; props: Record<string, unknown> };

/** One row of drawings, side by side, under its title. */
export type StoryRowType = { title: string; drawn: StoryDrawnType[] };

/** One prop and the values it is drawn in. */
type AxisType = { name: string; values: unknown[] };

/**
 * The component a Story is drawn for, as the reader found it: set by the page that draws it (`/render`), so a
 * `<name>.story.svelte` file reads the props of whichever version is shown.
 */
export const [getStoryInfo, setStoryInfo, hasStoryInfo] =
	createContext<() => ComponentInfoType | undefined>();

/** The rows a Story draws for what it is asked, from the component's props as the reader found them. */
export function toRows(info: ComponentInfoType | undefined, ask: StoryAskType): StoryRowType[] {
	if (ask.story) return [toStoryRow(info, ask.story)];

	const axes = [...toAxes(info, ask.base, true), ...toAxes(info, ask.props, false)];
	if (!axes.length) return [{ title: '', drawn: [{ caption: '', props: {} }] }];
	if (!ask.combine || axes.length === 1)
		return axes.map((axis) => ({
			title: axis.name,
			drawn: axis.values.map((value) => ({
				caption: toCaption(axis.name, value),
				props: { [axis.name]: value }
			}))
		}));

	const last = axes.at(-1) as AxisType;
	return toCombinations(axes.slice(0, -1)).map((fixed) => {
		const words = Object.entries(fixed).map(([name, value]) => toCaption(name, value));
		return {
			title: words.join(' · '),
			drawn: last.values.map((value) => ({
				caption: [...words, toCaption(last.name, value)].join(' · '),
				props: { ...fixed, [last.name]: value }
			}))
		};
	});
}

/**
 * A menu story. Main draws the component once. A story for a prop draws it once for each value the prop may take;
 * one his notes name draws each switch it lists, or everything it sets at once.
 */
function toStoryRow(info: ComponentInfoType | undefined, slug: string): StoryRowType {
	const story = info?.stories.find((each) => each.slug === slug);
	if (!info || !story) return { title: '', drawn: [{ caption: '', props: {} }] };
	if (story.prop) {
		const name = story.prop;
		const options = info.props.find((prop) => prop.name === name)?.options ?? [];
		return {
			title: story.label,
			drawn: options.map((value) => ({ caption: value, props: { [name]: value } }))
		};
	}
	if (story.values)
		return {
			title: story.label,
			drawn: story.values.map((value) => ({ caption: value, props: { [value]: true } }))
		};
	return { title: story.label, drawn: [{ caption: '', props: { ...story.props } }] };
}

/** The props asked for, each with its values: a choice's options, or off and on for a switch. */
function toAxes(
	info: ComponentInfoType | undefined,
	pick: StoryPickType | undefined,
	isBase: boolean
): AxisType[] {
	if (!info || !pick) return [];
	const isOwn = (name: string) => BASE_SHOWN.includes(name) === isBase;
	const names =
		pick === true
			? info.props.flatMap((prop) =>
					prop.control === 'choice' && prop.options && isOwn(prop.name) ? [prop.name] : []
				)
			: pick;
	const axes: AxisType[] = [];
	for (const name of names.filter(isOwn)) {
		const prop = info.props.find((each) => each.name === name);
		if (prop?.control === 'choice' && prop.options?.length)
			axes.push({ name, values: prop.options });
		else if (prop?.control === 'switch') axes.push({ name, values: [false, true] });
	}
	return axes;
}

/** Every way of picking one value of each prop, the first prop changing slowest. */
function toCombinations(axes: AxisType[]): Record<string, unknown>[] {
	let found: Record<string, unknown>[] = [{}];
	for (const axis of axes)
		found = found.flatMap((fixed) =>
			axis.values.map((value) => ({ ...fixed, [axis.name]: value }))
		);
	return found;
}

/** The words under a drawing: the value, or a switch's name with on or off. */
function toCaption(name: string, value: unknown): string {
	if (typeof value === 'boolean') return `${name} ${value ? 'on' : 'off'}`;
	return String(value);
}
