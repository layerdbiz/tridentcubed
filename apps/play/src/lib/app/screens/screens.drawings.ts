// The Canvas view (Justin, 2026-12-08: "I want to see all of the possible combinations on the canvas itself"): a
// component's drawings laid straight onto the canvas, each in a bare frame of its own at its own size, with no device
// around it and no box holding them all. Each version and story picked is cut into its values (`toRows` of Story):
// one row of frames for each prop, or with every combination one row for each look. Each frame draws one value through
// `/render`, its props after `with=`, so it is measured, moved and opened standalone like any screen.
import type { ComponentInfoType } from '@layerd/tools/files.component';
import { toRows, type StoryRowType } from '../../components/molecules/story/story';
import type { OptionType } from '../catalog/catalog';
import {
	joinAddress,
	THEMES,
	toThemes,
	type FrameType,
	type SettingsType,
	type ThemeType
} from '../controls/controls.settings';

/** The size a drawing's frame starts at, before it is measured and drawn at its own (Fit). */
export const DRAWING = { width: 480, height: 320 };

/** The look props every combination is made of: each appearance a row, each colour along it. */
const LOOK = ['appearance', 'color'];

/** A drawing on the canvas: its frame, and the row it sits in. */
export type DrawingFrameType = FrameType & { row: string };

/** The component a version or story draws, and the story, when its address is a drawing of `/render`. */
export function toDrawable(url: string): { slug: string; story: string } | null {
	const match = /^\/render#(.*)$/.exec(url);
	if (!match) return null;
	const params = new URLSearchParams(match[1]);
	const slug = params.get('c');
	if (!slug || params.has('all')) return null;
	return { slug, story: params.get('story') ?? '' };
}

/**
 * The rows one version or story is cut into. A story draws its own values; a version with no story (a Svelte
 * prototype) every value of each of its choices. With `isCombined`, the look's rows give way to every combination of
 * appearance and colour.
 */
export function toDrawingRows(
	info: ComponentInfoType | undefined,
	story: string,
	isCombined: boolean
): StoryRowType[] {
	if (!info) return [];
	const named = info.stories.find((each) => each.slug === story);
	const rows = story ? toRows(info, { story }) : toRows(info, { base: true, props: true });
	if (!isCombined) return rows;

	const isLook = (row: StoryRowType) => LOOK.includes(story ? (named?.prop ?? '') : row.title);
	if (!rows.some(isLook)) return rows;
	const combined = toRows(info, { base: LOOK, combine: true });
	const at = rows.findIndex(isLook);
	const rest = rows.filter((row) => !isLook(row));
	return [...rest.slice(0, at), ...combined, ...rest.slice(at)];
}

/**
 * One bare frame for each value of each version or story picked, in each theme, grouped in rows. The first frame of
 * a row is labelled with the row's words and the theme, then its value; each frame after it with its value alone.
 * Rows that would repeat (two stories cut to the same combination) are drawn once.
 */
export function toDrawingFrames(
	settings: SettingsType,
	options: OptionType[],
	find: (slug: string) => ComponentInfoType | undefined,
	system: ThemeType,
	href = ''
): DrawingFrameType[] {
	const frames: DrawingFrameType[] = [];
	const themes = toThemes(settings.mode, system);
	const views = settings.views
		.map((slug) => options.find((option) => option.slug === slug))
		.filter((option) => option !== undefined);
	const seen = new Set<string>();

	for (const view of views) {
		const drawable = toDrawable(view.url);
		if (!drawable) continue;
		const rows = toDrawingRows(find(drawable.slug), drawable.story, settings.isCombined);
		for (const theme of themes) {
			for (const row of rows) {
				const words = [
					...(drawable.story ? [] : views.length > 1 ? [view.label] : []),
					row.title || view.label,
					...(themes.length > 1 ? [THEMES[theme]] : [])
				];
				const name = words.filter(Boolean).join(' · ');
				const group = `${drawable.slug}:${theme}:${name}`;
				if (seen.has(group)) continue;
				seen.add(group);
				for (const [at, item] of row.drawn.entries()) {
					const value = item.caption || 'Main';
					frames.push({
						key: `${group}:${item.caption}`,
						view: view.slug,
						row: group,
						// The first of a row says the row's name, then its value; the rest only their value.
						name: at === 0 ? value : '',
						url: `/render#c=${drawable.slug}&story=main&with=${encodeURIComponent(JSON.stringify(item.props))}`,
						alone: joinAddress(href, `view=standalone&version=${view.slug}&theme=${theme}`),
						theme,
						screen: null,
						kind: 'bare',
						label: at === 0 ? name : value,
						width: DRAWING.width,
						height: DRAWING.height
					});
				}
			}
		}
	}
	return frames;
}
