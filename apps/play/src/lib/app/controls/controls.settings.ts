// The controls of a shell page (#342, #584), the same on every page: which versions are shown, in which theme, laid
// out which way, on which background, in which colour theme, and on which screens. One plain object, written into the
// address as words after a `?` (Justin, 2026-12-05), so a link opens on the same view and Copy settings can say it. With no screen picked the page
// fills the room it is given (the normal view); with screens picked it is drawn on each device at its real size.
import type { KindType, OptionType } from '../catalog/catalog';
import type { DeviceKindType } from '../screens/screens.devices';
import type { DirectionType } from '../screens/screens.direction';
import type { HeightType, WidthType } from '../screens/screens.size';

export type ScreenType = 'desktop' | 'laptop' | 'tablet' | 'phone' | 'paper' | 'custom';
export type ThemeType = 'light' | 'dark';
/** What the Theme control offers: the viewer's own, one of the two, or both side by side. */
export type ModeType = 'system' | 'light' | 'dark' | 'both';
export type BackgroundType = 'none' | 'grid' | 'checker';
export type ColourType = 'default' | 'dracula' | 'retro' | 'corporate' | 'cyberpunk';

export type SettingsType = {
	/** Option slugs, in the order they were picked. */
	views: string[];
	mode: ModeType;
	/**
	 * Which way things shown together run (#644): the app's Direction, Horizontal one row, Vertical one column, Auto
	 * the way that wastes the least room (`screens/screens.direction.ts`). Stacking is a switch of its own that works
	 * with each of them. On the screens the control starts on Free, which is not kept here (see `board/board.svelte`).
	 */
	layout: DirectionType;
	/**
	 * Whether the screens of one version in one theme are piled on each other, and stay together when one is dragged
	 * (Justin, 2026-12-02). The layout then lays the piles out.
	 */
	isStacked: boolean;
	background: BackgroundType;
	colour: ColourType;
	/** The devices shown, largest first; none is the normal view. */
	screens: ScreenType[];
	/** The devices the menu's device icon opens: the ones last shown. */
	devices: ScreenType[];
	/** The Custom screen's size, in CSS pixels. */
	width: number;
	height: number;
	/**
	 * How wide and how tall the thing is drawn on every screen (#643): Auto, the start, takes what it was found to be
	 * (a page the device's width and its whole height, a component its own size); `screens/screens.size.ts`.
	 */
	across: WidthType;
	down: HeightType;
	/** Whether the page's container is held to `container` pixels wide, for container queries. */
	isContainerOn: boolean;
	container: number;
	/**
	 * Presentation, on the page view (#642): one version fills the room at a time, a swipe, an arrow key or a drag
	 * moves to the next, and a strip of letters at the bottom says which. Off, the page is used as normal.
	 */
	isPresenting: boolean;
	/** Whether the strip shows each version's name beside its letter. */
	hasSlideNames: boolean;
	/**
	 * The Canvas view (Justin, 2026-12-08): a component's every value laid straight onto the canvas, each in a bare
	 * frame at its own size, a row for each prop (`screens/screens.drawings.ts`).
	 */
	isCanvas: boolean;
	/** On the Canvas, every combination of the look (each appearance in each colour) instead of a row for each. */
	isCombined: boolean;
};

export type FrameType = {
	key: string;
	/** The option slug. */
	view: string;
	/** The view and theme, when more than one is shown; empty otherwise. */
	name: string;
	url: string;
	/** The same thing in the Standalone view: alone, full screen, with nothing of play around it. */
	alone: string;
	theme: ThemeType;
	/** The screen it is drawn on; null when it fills the room it is given. */
	screen: ScreenType | null;
	/** The device drawn around the screen; null when there is none. */
	kind: DeviceKindType | null;
	/** The device's plain name: Monitor, Laptop, Tablet, Phone. */
	label: string;
	/** The screen's real size in CSS pixels; null when it fills its room. */
	width: number | null;
	height: number | null;
};

/**
 * The screens, largest first, each named for what it is and sized as a web page sees it (Justin, 2026-12-02: no
 * makes or models, the size says it): a 1080p monitor, a 13-inch laptop, an 11-inch tablet held upright, a phone,
 * and a sheet of Letter paper for pages made to be printed.
 */
export const SCREENS: Record<
	ScreenType,
	{ label: string; kind: DeviceKindType; width: number | null; height: number | null }
> = {
	desktop: { label: 'Monitor', kind: 'desktop', width: 1920, height: 1080 },
	laptop: { label: 'Laptop', kind: 'laptop', width: 1470, height: 956 },
	tablet: { label: 'Tablet', kind: 'tablet', width: 820, height: 1180 },
	phone: { label: 'Phone', kind: 'phone', width: 393, height: 852 },
	paper: { label: 'Paper', kind: 'paper', width: 816, height: 1056 },
	custom: { label: 'Custom', kind: 'bare', width: null, height: null }
};

/** The screens the device icon opens until the viewer picks others. */
export const DEVICE_SCREENS: ScreenType[] = ['desktop', 'laptop', 'tablet', 'phone'];

export const MODES: Record<ModeType, string> = {
	system: 'System',
	light: 'Light',
	dark: 'Dark',
	both: 'Both'
};
export const THEMES: Record<ThemeType, string> = { light: 'Light', dark: 'Dark' };
/** The Direction control's choices, in the app's words (#644). */
export const DIRECTION_NAMES: Record<DirectionType, string> = {
	horizontal: 'Horizontal',
	vertical: 'Vertical',
	auto: 'Auto'
};
/** The words the address used before the app's (until #644), so an older link still opens the same way. */
const OLD_DIRECTIONS: Record<string, DirectionType> = { across: 'horizontal', down: 'vertical' };
export const BACKGROUNDS: Record<BackgroundType, string> = {
	none: 'None',
	grid: 'Grid',
	checker: 'Checker'
};
export const COLOURS: Record<ColourType, string> = {
	default: 'Default',
	dracula: 'Dracula',
	retro: 'Retro',
	corporate: 'Corporate',
	cyberpunk: 'Cyberpunk'
};

/** The Width control's choices; a typed number is `number`. */
export const WIDTHS: Record<'auto' | 'device' | 'fit' | 'number', string> = {
	auto: 'Auto',
	device: 'Device',
	fit: 'Fit',
	number: 'Number'
};
/** The Height control's choices: Full is the whole page at once. */
export const HEIGHTS: Record<Exclude<HeightType, number>, string> = {
	auto: 'Auto',
	device: 'Device',
	full: 'Full',
	fit: 'Fit'
};

export const SIZE_LIMITS = { least: 240, most: 2560 };
export const CONTAINER_LIMITS = { least: 120, most: 1600 };

const SCREEN_KEYS = Object.keys(SCREENS) as ScreenType[];

/**
 * A page's controls before anyone touches them. Components open in both themes, as his Storybook did, and so does an
 * address typed into the menu.
 */
export function createSettings(options: OptionType[], kind: KindType): SettingsType {
	return {
		views: options.length ? [options[0].slug] : [],
		mode: kind === 'component' || kind === 'address' ? 'both' : 'system',
		layout: 'auto',
		isStacked: false,
		background: 'none',
		colour: 'default',
		screens: [],
		devices: [...DEVICE_SCREENS],
		width: 600,
		height: 800,
		across: 'auto',
		down: 'auto',
		isContainerOn: false,
		container: 360,
		isPresenting: false,
		hasSlideNames: false,
		isCanvas: false,
		isCombined: false
	};
}

/** Adds the item, or takes it away unless it is the last one left. */
export function toggle<T>(list: T[], item: T): T[] {
	if (!list.includes(item)) return [...list, item];
	return list.length > 1 ? list.filter((each) => each !== item) : list;
}

/** Turns one screen on or off; the last one off leaves the normal view. The screens keep their own order. */
export function pickScreen(screens: ScreenType[], screen: ScreenType): ScreenType[] {
	const picked = screens.includes(screen)
		? screens.filter((each) => each !== screen)
		: [...screens, screen];
	return SCREEN_KEYS.filter((each) => picked.includes(each));
}

/**
 * The ways a page is shown (Justin, 2026-12-05): Page, with the menu and the Controls and the thing filling the
 * room; Screens, on the devices; Canvas, a component's every value laid on the canvas (2026-12-08); and Standalone,
 * the thing alone, full screen, with nothing of play around it.
 */
export type ViewNameType = 'page' | 'screens' | 'canvas' | 'standalone';

/** Where a link with no view in it opens: the Controls' Opens in (Standalone is only ever asked for by name). */
export const OPENS: Record<Exclude<ViewNameType, 'standalone' | 'canvas'>, string> = {
	page: 'Page',
	screens: 'Screens'
};

/** The controls this browser keeps, by the word each has in the address. */
export type KeptType =
	| 'theme'
	| 'layout'
	| 'stacked'
	| 'background'
	| 'colour'
	| 'devices'
	| 'size'
	| 'width'
	| 'height'
	| 'container'
	| 'present'
	| 'names'
	| 'combine';

const KEPT: KeptType[] = [
	'theme',
	'layout',
	'stacked',
	'background',
	'colour',
	'devices',
	'size',
	'width',
	'height',
	'container',
	'present',
	'names',
	'combine'
];

/**
 * The letters the address used before it said words (until 2026-12-05), so an old link still opens on the same
 * view, and what a browser kept before then still holds.
 */
const LETTERS: Record<string, string> = {
	v: 'version',
	t: 'theme',
	d: 'layout',
	p: 'stacked',
	b: 'background',
	k: 'colour',
	e: 'devices',
	w: 'size',
	c: 'container'
};

/** An address with more words on it, after a `?` or an `&` as the address already needs. */
export function joinAddress(address: string, words: string): string {
	if (!words) return address;
	return `${address}${address.includes('?') ? '&' : '?'}${words}`;
}

/**
 * Every control as words for the address (Justin, 2026-12-05: `?view=screens&version=a,b&screens=phone,laptop`), so
 * a link opens on the same view: the view, the versions, then each control. The screens, whether they are stacked,
 * the Custom screen's size, and the width and height things are drawn at (#643) are said only on the screens;
 * Presentation, and its names while it is on, only on the page.
 */
export function toWords(settings: SettingsType, view?: ViewNameType): string {
	const shown =
		view ?? (settings.isCanvas ? 'canvas' : settings.screens.length ? 'screens' : 'page');
	const words = [`view=${shown}`, `version=${settings.views.join(',')}`];
	if (shown === 'screens') {
		words.push(`screens=${settings.screens.join(',')}`);
		if (settings.isStacked) words.push('stacked=on');
		if (settings.screens.includes('custom'))
			words.push(`size=${settings.width}x${settings.height}`);
		words.push(`width=${settings.across}`, `height=${settings.down}`);
	}
	if (shown === 'canvas') words.push(`combine=${toOnOff(settings.isCombined)}`);
	if (shown === 'page') {
		words.push(`present=${toOnOff(settings.isPresenting)}`);
		if (settings.isPresenting) words.push(`names=${toOnOff(settings.hasSlideNames)}`);
	}
	words.push(
		`theme=${settings.mode}`,
		`layout=${settings.layout}`,
		`background=${settings.background}`,
		`colour=${settings.colour}`,
		`container=${settings.isContainerOn ? settings.container : 'off'}`
	);
	return words.join('&');
}

/** The view an address asks for, or null when it names none (then the Controls' Opens in says). */
export function toView(address: string): ViewNameType | null {
	const params = toParams(address);
	const view = params.get('view');
	if (view === 'page' || view === 'screens' || view === 'canvas' || view === 'standalone')
		return view;
	const screens = params.get('screens');
	if (screens === 'none') return 'page';
	if (pickKnown(screens, SCREEN_KEYS).length) return 'screens';
	return null;
}

/**
 * What is kept in this browser, for every page: only the controls the viewer has set themselves (`picked`), so one
 * never touched keeps its own start on each page (a component still opens in both themes). The versions are a page's
 * own and are not kept, nor the view: the Controls' Opens in says that.
 */
export function toKept(settings: SettingsType, picked: Iterable<KeptType>): string {
	const values: Record<KeptType, string> = {
		theme: settings.mode,
		layout: settings.layout,
		stacked: settings.isStacked ? 'on' : 'off',
		background: settings.background,
		colour: settings.colour,
		devices: settings.devices.join(','),
		size: `${settings.width}x${settings.height}`,
		width: String(settings.across),
		height: settings.down,
		container: settings.isContainerOn ? String(settings.container) : 'off',
		present: toOnOff(settings.isPresenting),
		names: toOnOff(settings.hasSlideNames),
		combine: toOnOff(settings.isCombined)
	};
	const kept = new Set(picked);
	return KEPT.filter((key) => kept.has(key))
		.map((key) => `${key}=${values[key]}`)
		.join('&');
}

/** The controls a kept line holds: the ones the viewer set. */
export function toPicked(kept: string): KeptType[] {
	const params = toParams(kept);
	return KEPT.filter((key) => params.has(key));
}

/**
 * Reads an address (or what was kept) back over `base`; anything unknown is dropped and that control keeps its base
 * value. `view=page` and `view=standalone` show no screens; `view=screens` shows the ones named, or the devices last
 * shown. With no view named, whether the screens show is left as `base` has it.
 */
export function fromAddress(
	address: string,
	base: SettingsType,
	options: OptionType[]
): SettingsType {
	const params = toParams(address);
	const settings = { ...base };

	const views = pickKnown(
		params.get('version'),
		options.map((option) => option.slug)
	);
	if (views.length) settings.views = views;

	const devices = pickKnown(params.get('devices'), SCREEN_KEYS);
	if (devices.length) settings.devices = inOrder(devices);

	const named = inOrder(pickKnown(params.get('screens'), SCREEN_KEYS));
	const view = toView(address);
	if (view === 'page' || view === 'standalone' || view === 'canvas') settings.screens = [];
	else if (view === 'screens') settings.screens = named.length ? named : [...settings.devices];
	if (view !== null) settings.isCanvas = view === 'canvas';
	if (settings.screens.length) settings.devices = [...settings.screens];

	settings.mode = pickOne(params.get('theme'), MODES) ?? settings.mode;
	const layout = params.get('layout');
	settings.layout =
		pickOne(layout, DIRECTION_NAMES) ?? OLD_DIRECTIONS[layout ?? ''] ?? settings.layout;
	settings.isStacked = fromOnOff(params.get('stacked')) ?? settings.isStacked;
	settings.isPresenting = fromOnOff(params.get('present')) ?? settings.isPresenting;
	settings.hasSlideNames = fromOnOff(params.get('names')) ?? settings.hasSlideNames;
	settings.isCombined = fromOnOff(params.get('combine')) ?? settings.isCombined;
	settings.background = pickOne(params.get('background'), BACKGROUNDS) ?? settings.background;
	settings.colour = pickOne(params.get('colour'), COLOURS) ?? settings.colour;

	const size = /^(\d+)x(\d+)$/.exec(params.get('size') ?? '');
	if (size) {
		settings.width = toSize(Number(size[1]));
		settings.height = toSize(Number(size[2]));
	}

	const across = params.get('width');
	if (across !== null && /^\d+$/.test(across)) settings.across = toSize(Number(across));
	else if (across === 'auto' || across === 'device' || across === 'fit') settings.across = across;
	settings.down = pickOne(params.get('height'), HEIGHTS) ?? settings.down;

	const container = params.get('container');
	if (container === 'off' || container === '0') settings.isContainerOn = false;
	else if (container !== null && /^\d+$/.test(container)) {
		settings.isContainerOn = true;
		settings.container = toSize(Number(container), CONTAINER_LIMITS);
	}

	return settings;
}

/**
 * Reads an address someone opened or followed, as `fromAddress` does (spec #640): one that names no version shows
 * every version, and in Standalone the first (Main) alone. What was kept never names a version, so it is read with
 * `fromAddress`.
 */
export function fromLink(address: string, base: SettingsType, options: OptionType[]): SettingsType {
	const settings = fromAddress(address, base, options);
	if (toParams(address).get('version')) return settings;
	const slugs = options.map((option) => option.slug);
	settings.views = toView(address) === 'standalone' ? slugs.slice(0, 1) : slugs;
	return settings;
}

/**
 * The words of an address, with the letters an older link or kept line used read as the words they stand for
 * (`s=none` the page, `s=on` the devices last shown), and a `#` read like a `?`.
 */
function toParams(address: string): URLSearchParams {
	const params = new URLSearchParams(address.replace(/^[?#]/, '').replace('#', '&'));
	for (const [letter, word] of Object.entries(LETTERS)) {
		const value = params.get(letter);
		if (value !== null && !params.has(word)) params.set(word, value);
	}
	const screens = params.get('s');
	if (screens !== null && !params.has('view') && !params.has('screens')) {
		if (screens === 'on') params.set('view', 'screens');
		else params.set('screens', screens);
	}
	return params;
}

/** The themes a mode shows: the viewer's own for System, both for Both. */
export function toThemes(mode: ModeType, system: ThemeType): ThemeType[] {
	if (mode === 'both') return ['light', 'dark'];
	return [mode === 'system' ? system : mode];
}

/**
 * One frame per view, theme and screen, grouped by view and then theme, the largest screen first. With no screen
 * picked there is one frame per view and theme, each filling the room the page gives it.
 */
export function toFrames(
	settings: SettingsType,
	options: OptionType[],
	system: ThemeType,
	href = ''
): FrameType[] {
	const frames: FrameType[] = [];
	const themes = toThemes(settings.mode, system);
	const views = settings.views
		.map((slug) => options.find((option) => option.slug === slug))
		.filter((option) => option !== undefined);

	for (const view of views) {
		for (const theme of themes) {
			const words: string[] = [];
			if (views.length > 1) words.push(view.label);
			if (themes.length > 1) words.push(THEMES[theme]);
			const shared = {
				view: view.slug,
				name: words.join(' · '),
				url: view.url,
				alone: joinAddress(href, `view=standalone&version=${view.slug}&theme=${theme}`),
				theme
			};

			if (!settings.screens.length) {
				frames.push({
					...shared,
					key: `${view.slug}-${theme}`,
					screen: null,
					kind: null,
					label: '',
					width: null,
					height: null
				});
				continue;
			}
			for (const screen of settings.screens) {
				const device = SCREENS[screen];
				const isCustom = screen === 'custom';
				frames.push({
					...shared,
					key: `${view.slug}-${theme}-${screen}`,
					screen,
					kind: device.kind,
					label: device.label,
					width: isCustom ? settings.width : device.width,
					height: isCustom ? settings.height : device.height
				});
			}
		}
	}

	return frames;
}

/**
 * How the page view lays its frames out. Things shown side by side run Horizontal or Vertical; with both several
 * versions and both themes, the themes run that way and the versions run the other.
 */
export function toGrid(
	views: number,
	themes: number,
	flow: 'horizontal' | 'vertical'
): { columns: number; rows: number; flow: 'row' | 'column' } {
	const along = themes > 1 ? themes : views;
	const other = themes > 1 ? views : 1;
	return flow === 'horizontal'
		? { columns: along, rows: other, flow: 'row' }
		: { columns: other, rows: along, flow: 'column' };
}

/**
 * Which way the page view runs for a Direction: Horizontal and Vertical as they say; Auto the way the room is
 * longer, so two pages sit side by side on a computer and one over the other on a phone held upright.
 */
export function toFlow(layout: DirectionType, isRoomWide: boolean): 'horizontal' | 'vertical' {
	if (layout !== 'auto') return layout;
	return isRoomWide ? 'horizontal' : 'vertical';
}

/** Every control in words, for Copy settings, then the link that opens on the same view. */
export function toSettingsText(
	settings: SettingsType,
	options: OptionType[],
	link: string
): string {
	const views = settings.views.map(
		(slug) => options.find((option) => option.slug === slug)?.label ?? slug
	);
	const screens = settings.screens.map((screen) =>
		screen === 'custom' ? `Custom ${settings.width} × ${settings.height}` : SCREENS[screen].label
	);
	const words = [
		`Versions: ${views.join(', ')}`,
		`Theme: ${MODES[settings.mode]}`,
		`Direction: ${DIRECTION_NAMES[settings.layout]}${settings.isStacked ? ', stacked' : ''}`,
		`Background: ${BACKGROUNDS[settings.background]}`,
		`Colour theme: ${COLOURS[settings.colour]}`,
		`Screens: ${screens.join(', ') || 'None'}`,
		...(screens.length
			? [
					`Width: ${typeof settings.across === 'number' ? `${settings.across} px` : WIDTHS[settings.across]}`,
					`Height: ${HEIGHTS[settings.down]}`
				]
			: []),
		`Container: ${settings.isContainerOn ? `${settings.container} px` : 'Off'}`
	];
	if (settings.isPresenting && !settings.screens.length)
		words.push(`Presentation: On${settings.hasSlideNames ? ', with names' : ''}`);
	return `${words.join(' · ')}\n${joinAddress(link, toWords(settings))}`;
}

function toOnOff(isOn: boolean): 'on' | 'off' {
	return isOn ? 'on' : 'off';
}

/** A switch's word: on or off (`1` and `0` from an older link); null when it says neither. */
function fromOnOff(value: string | null): boolean | null {
	if (value === 'on' || value === '1') return true;
	if (value === 'off' || value === '0') return false;
	return null;
}

function inOrder(screens: ScreenType[]): ScreenType[] {
	return SCREEN_KEYS.filter((each) => screens.includes(each));
}

function pickKnown<T extends string>(value: string | null, known: readonly T[]): T[] {
	if (!value) return [];
	const picked = value
		.split(/[,.]/)
		.filter((each): each is T => (known as readonly string[]).includes(each));
	return [...new Set(picked)];
}

function pickOne<T extends string>(value: string | null, known: Record<T, string>): T | undefined {
	return value !== null && value in known ? (value as T) : undefined;
}

function toSize(value: number, limits = SIZE_LIMITS): number {
	return Math.min(limits.most, Math.max(limits.least, Math.round(value)));
}
