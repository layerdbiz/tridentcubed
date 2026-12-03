// The controls of a shell page (#342, #584), the same on every page: which versions are shown, in which theme, laid
// out which way, on which background, in which colour theme, and on which screens. One plain object, written into the
// address, so a link opens on the same view and Copy settings can say it in words. With no screen picked the page
// fills the room it is given (the normal view); with screens picked it is drawn on each device at its real size.
import type { KindType, OptionType } from '../catalog/catalog';
import type { DeviceKindType } from '../screens/screens.devices';

export type ScreenType = 'desktop' | 'laptop' | 'tablet' | 'phone' | 'paper' | 'custom';
export type ThemeType = 'light' | 'dark';
/** What the Theme control offers: the viewer's own, one of the two, or both side by side. */
export type ModeType = 'system' | 'light' | 'dark' | 'both';
/**
 * How things shown together are laid out (Justin, 2026-12-02): Auto finds what fills the room best, Across and Down
 * are one row or one column. Stacking is a switch of its own that works with each of them.
 */
export type LayoutType = 'auto' | 'across' | 'down';
export type BackgroundType = 'none' | 'grid' | 'checker';
export type ColourType = 'default' | 'dracula' | 'retro' | 'corporate' | 'cyberpunk';

export type SettingsType = {
	/** Option slugs, in the order they were picked. */
	views: string[];
	mode: ModeType;
	/** How things shown together are laid out. */
	layout: LayoutType;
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
	/** Whether the page's container is held to `container` pixels wide, for container queries. */
	isContainerOn: boolean;
	container: number;
};

export type FrameType = {
	key: string;
	/** The option slug. */
	view: string;
	/** The view and theme, when more than one is shown; empty otherwise. */
	name: string;
	url: string;
	/** The option on a page of its own, with nothing of play around it. */
	page: string;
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
	custom: { label: 'Custom', kind: 'window', width: null, height: null }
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
export const LAYOUTS: Record<LayoutType, string> = {
	auto: 'Auto',
	across: 'Across',
	down: 'Down'
};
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
		isContainerOn: false,
		container: 360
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

export function toHash(settings: SettingsType): string {
	return [
		`v=${settings.views.join('.')}`,
		`s=${settings.screens.join('.') || 'none'}`,
		`t=${settings.mode}`,
		`d=${settings.layout}`,
		`p=${settings.isStacked ? 1 : 0}`,
		`b=${settings.background}`,
		`k=${settings.colour}`,
		`w=${settings.width}x${settings.height}`,
		`c=${settings.isContainerOn ? settings.container : 0}`
	].join('&');
}

/** The controls this browser keeps, by the letter each has in the address. */
export type KeptType = 't' | 'd' | 'p' | 'b' | 'k' | 'e' | 'w' | 'c';

/**
 * What is kept in this browser, for every page: only the controls the viewer has set themselves (`picked`), so one
 * never touched keeps its own start on each page (a component still opens in both themes). The versions are a page's
 * own and are not kept, nor whether the devices are showing: the menu's two links say that.
 */
export function toKept(settings: SettingsType, picked: Iterable<KeptType>): string {
	const values: Record<KeptType, string> = {
		t: settings.mode,
		d: settings.layout,
		p: settings.isStacked ? '1' : '0',
		b: settings.background,
		k: settings.colour,
		e: settings.devices.join('.'),
		w: `${settings.width}x${settings.height}`,
		c: String(settings.isContainerOn ? settings.container : 0)
	};
	const kept = new Set(picked);
	return (Object.keys(values) as KeptType[])
		.filter((key) => kept.has(key))
		.map((key) => `${key}=${values[key]}`)
		.join('&');
}

/** The controls a kept line holds: the ones the viewer set. */
export function toPicked(kept: string): KeptType[] {
	const known: KeptType[] = ['t', 'd', 'p', 'b', 'k', 'e', 'w', 'c'];
	const params = new URLSearchParams(kept);
	return known.filter((key) => params.has(key));
}

/**
 * Reads an address (or what was kept) back over `base`; anything unknown is dropped and that control keeps its base
 * value. `s=none` is the normal view and `s=on` the devices last shown, which is what the menu's two links say.
 */
export function fromHash(hash: string, base: SettingsType, options: OptionType[]): SettingsType {
	const params = new URLSearchParams(hash.replace(/^#/, ''));
	const settings = { ...base };

	const views = pickKnown(
		params.get('v'),
		options.map((option) => option.slug)
	);
	if (views.length) settings.views = views;

	const devices = pickKnown(params.get('e'), SCREEN_KEYS);
	if (devices.length) settings.devices = inOrder(devices);

	const screens = params.get('s');
	if (screens === 'none') settings.screens = [];
	else if (screens === 'on') settings.screens = [...settings.devices];
	else {
		const picked = pickKnown(screens, SCREEN_KEYS);
		if (picked.length) settings.screens = inOrder(picked);
	}
	if (settings.screens.length) settings.devices = [...settings.screens];

	settings.mode = pickOne(params.get('t'), MODES) ?? settings.mode;
	settings.layout = pickOne(params.get('d'), LAYOUTS) ?? settings.layout;
	const stacked = params.get('p');
	if (stacked === '1' || stacked === '0') settings.isStacked = stacked === '1';
	settings.background = pickOne(params.get('b'), BACKGROUNDS) ?? settings.background;
	settings.colour = pickOne(params.get('k'), COLOURS) ?? settings.colour;

	const size = /^(\d+)x(\d+)$/.exec(params.get('w') ?? '');
	if (size) {
		settings.width = toSize(Number(size[1]));
		settings.height = toSize(Number(size[2]));
	}

	const container = params.get('c');
	if (container !== null && /^\d+$/.test(container)) {
		settings.isContainerOn = Number(container) > 0;
		if (settings.isContainerOn) settings.container = toSize(Number(container), CONTAINER_LIMITS);
	}

	return settings;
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
	system: ThemeType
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
				page: view.page,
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
 * How the normal view lays its frames out. Things shown side by side run across or down; with both several
 * versions and both themes, the themes run that way and the versions run the other.
 */
export function toGrid(
	views: number,
	themes: number,
	flow: 'across' | 'down'
): { columns: number; rows: number; flow: 'row' | 'column' } {
	const along = themes > 1 ? themes : views;
	const other = themes > 1 ? views : 1;
	return flow === 'across'
		? { columns: along, rows: other, flow: 'row' }
		: { columns: other, rows: along, flow: 'column' };
}

/**
 * Which way the normal view runs for a layout: Across and Down as they say; every other one the way the room is
 * longer, so two pages sit side by side on a computer and one over the other on a phone held upright.
 */
export function toFlow(layout: LayoutType, isRoomWide: boolean): 'across' | 'down' {
	if (layout === 'across' || layout === 'down') return layout;
	return isRoomWide ? 'across' : 'down';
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
		`Layout: ${LAYOUTS[settings.layout]}${settings.isStacked ? ', stacked' : ''}`,
		`Background: ${BACKGROUNDS[settings.background]}`,
		`Colour theme: ${COLOURS[settings.colour]}`,
		`Screens: ${screens.join(', ') || 'None'}`,
		`Container: ${settings.isContainerOn ? `${settings.container} px` : 'Off'}`
	];
	return `${words.join(' · ')}\n${link}#${toHash(settings)}`;
}

function inOrder(screens: ScreenType[]): ScreenType[] {
	return SCREEN_KEYS.filter((each) => screens.includes(each));
}

function pickKnown<T extends string>(value: string | null, known: readonly T[]): T[] {
	if (!value) return [];
	const picked = value
		.split('.')
		.filter((each): each is T => (known as readonly string[]).includes(each));
	return [...new Set(picked)];
}

function pickOne<T extends string>(value: string | null, known: Record<T, string>): T | undefined {
	return value !== null && value in known ? (value as T) : undefined;
}

function toSize(value: number, limits = SIZE_LIMITS): number {
	return Math.min(limits.most, Math.max(limits.least, Math.round(value)));
}
