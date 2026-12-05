import { describe, expect, test } from 'vite-plus/test';
import {
	createSettings,
	fromAddress,
	fromLink,
	joinAddress,
	pickScreen,
	toWords,
	toFrames,
	toggle,
	toKept,
	toGrid,
	toPicked,
	toSettingsText,
	toThemes,
	toView,
	type SettingsType
} from './controls.settings';

const OPTIONS = [
	{ slug: 'main', label: 'Main', url: '/main.html' },
	{ slug: 'a', label: 'A', url: '/a.html' },
	{ slug: 'b', label: 'B', url: '/b.html' }
];

function base(): SettingsType {
	return createSettings(OPTIONS, 'prototype');
}

describe('createSettings', () => {
	test('opens on the first option in the normal view, in the viewer theme', () => {
		expect(base()).toMatchObject({
			views: ['main'],
			mode: 'system',
			layout: 'auto',
			background: 'none',
			colour: 'default',
			screens: [],
			devices: ['desktop', 'laptop', 'tablet', 'phone']
		});
	});

	test('a component opens in both themes', () => {
		expect(createSettings(OPTIONS, 'component').mode).toBe('both');
	});
});

describe('toggle', () => {
	test('adds and removes, but never leaves the list empty', () => {
		expect(toggle(['main'], 'a')).toEqual(['main', 'a']);
		expect(toggle(['main', 'a'], 'main')).toEqual(['a']);
		expect(toggle(['a'], 'a')).toEqual(['a']);
	});
});

describe('pickScreen', () => {
	test('turns a screen on or off, largest first; the last one off is the normal view', () => {
		expect(pickScreen([], 'phone')).toEqual(['phone']);
		expect(pickScreen(['phone'], 'desktop')).toEqual(['desktop', 'phone']);
		expect(pickScreen(['desktop', 'phone'], 'phone')).toEqual(['desktop']);
		expect(pickScreen(['desktop'], 'desktop')).toEqual([]);
		expect(pickScreen(['phone'], 'paper')).toEqual(['phone', 'paper']);
	});
});

describe('the address', () => {
	test('carries every control as words and reads back the same', () => {
		const settings: SettingsType = {
			...base(),
			views: ['main', 'b'],
			mode: 'both',
			layout: 'vertical',
			isStacked: true,
			background: 'grid',
			colour: 'dracula',
			screens: ['phone', 'custom'],
			devices: ['phone', 'custom'],
			width: 480,
			height: 700,
			across: 'fit',
			down: 'full',
			isContainerOn: true,
			container: 360
		};

		const address = toWords(settings);
		expect(address).toBe(
			'view=screens&version=main,b&screens=phone,custom&stacked=on&size=480x700&width=fit&height=full&theme=both&layout=vertical&background=grid&colour=dracula&container=360'
		);
		expect(fromAddress(address, base(), OPTIONS)).toEqual(settings);
	});

	test('the width and height on the screens are words, or a typed number of pixels', () => {
		const onScreens = fromAddress('view=screens&screens=phone', base(), OPTIONS);
		expect(onScreens).toMatchObject({ across: 'auto', down: 'auto' });
		expect(toWords(onScreens)).toContain('&width=auto&height=auto&');
		expect(fromAddress('?width=640&height=fit', onScreens, OPTIONS)).toMatchObject({
			across: 640,
			down: 'fit'
		});
		expect(fromAddress('?width=device&height=device', onScreens, OPTIONS)).toMatchObject({
			across: 'device',
			down: 'device'
		});
		expect(fromAddress('?width=9&height=tall', onScreens, OPTIONS)).toMatchObject({
			across: 240,
			down: 'auto'
		});
		expect(toKept({ ...onScreens, across: 640, down: 'full' }, ['width', 'height'])).toBe(
			'width=640&height=full'
		);
	});

	test('the page view says no screens, nor how they are stacked or sized', () => {
		expect(toWords(base())).toBe(
			'view=page&version=main&present=off&theme=system&layout=auto&background=none&colour=default&container=off'
		);
	});

	test('Presentation is said on the page view, with Show names while it is on, and reads back', () => {
		const presenting: SettingsType = { ...base(), views: ['b'], isPresenting: true };
		expect(toWords(presenting)).toMatch(/^view=page&version=b&present=on&names=off&theme=/);
		const named = { ...presenting, hasSlideNames: true };
		expect(toWords(named)).toMatch(/&present=on&names=on&/);
		expect(fromAddress(toWords(named), base(), OPTIONS)).toEqual(named);
		expect(fromAddress('?present=off', named, OPTIONS)).toMatchObject({
			isPresenting: false,
			hasSlideNames: true
		});
	});

	test('Presentation is not said on the screens or Standalone', () => {
		const presenting = { ...base(), isPresenting: true, screens: ['phone' as const] };
		expect(toWords(presenting)).not.toMatch(/present=/);
		expect(toWords({ ...base(), isPresenting: true }, 'standalone')).not.toMatch(/present=/);
	});

	test('Presentation and Show names start off, and are kept once set', () => {
		expect(base()).toMatchObject({ isPresenting: false, hasSlideNames: false });
		const settings = { ...base(), isPresenting: true, hasSlideNames: true };
		const kept = toKept(settings, ['present', 'names']);
		expect(kept).toBe('present=on&names=on');
		expect(toPicked(kept)).toEqual(['present', 'names']);
		expect(fromAddress(kept, base(), OPTIONS)).toMatchObject({
			isPresenting: true,
			hasSlideNames: true
		});
	});

	test('Standalone is said when asked for, and shows no screens', () => {
		const onScreens = { ...base(), screens: ['phone' as const], devices: ['phone' as const] };
		expect(toWords(onScreens, 'standalone')).toMatch(/^view=standalone&version=main&theme=/);
		expect(fromAddress('?view=standalone', onScreens, OPTIONS).screens).toEqual([]);
	});

	test('view=screens with no screens named opens the devices last shown', () => {
		const kept = fromAddress('devices=tablet,phone', base(), OPTIONS);
		expect(fromAddress('?view=screens&version=a', kept, OPTIONS)).toMatchObject({
			views: ['a'],
			screens: ['tablet', 'phone']
		});
		const onDevices = fromAddress('view=screens&screens=phone', base(), OPTIONS);
		expect(fromAddress('?view=page&version=a', onDevices, OPTIONS)).toMatchObject({
			views: ['a'],
			screens: [],
			devices: ['phone']
		});
	});

	test('with no view named, whether the screens show is left as it was', () => {
		const onDevices = fromAddress('view=screens&screens=phone', base(), OPTIONS);
		expect(fromAddress('?version=b', onDevices, OPTIONS).screens).toEqual(['phone']);
		expect(toView('?version=b')).toBeNull();
		expect(toView('?version=b&view=screens')).toBe('screens');
		expect(toView('?screens=phone')).toBe('screens');
	});

	test('an old link with letters after a # still opens on the same view', () => {
		expect(fromAddress('#v=main.b&s=phone&t=dark&p=1&k=retro&c=0', base(), OPTIONS)).toMatchObject({
			views: ['main', 'b'],
			screens: ['phone'],
			mode: 'dark',
			isStacked: true,
			colour: 'retro',
			isContainerOn: false
		});
		expect(toView('#v=a&s=none')).toBe('page');
		expect(toView('#v=a&s=on')).toBe('screens');
		expect(
			fromAddress('#v=a&s=on', fromAddress('e=tablet', base(), OPTIONS), OPTIONS).screens
		).toEqual(['tablet']);
	});

	test("the Direction is said in the app's words, and an older link's across and down still read", () => {
		for (const layout of ['horizontal', 'vertical', 'auto'] as const)
			expect(fromAddress(`layout=${layout}`, base(), OPTIONS).layout).toBe(layout);
		expect(fromAddress('layout=across', base(), OPTIONS).layout).toBe('horizontal');
		expect(fromAddress('layout=down', base(), OPTIONS).layout).toBe('vertical');
		expect(fromAddress('#d=down', base(), OPTIONS).layout).toBe('vertical');
		expect(fromAddress('layout=sideways', base(), OPTIONS).layout).toBe('auto');
	});

	test('a link that names no version shows every version, and Standalone only Main', () => {
		expect(fromLink('?view=screens&screens=phone', base(), OPTIONS).views).toEqual([
			'main',
			'a',
			'b'
		]);
		expect(fromLink('', base(), OPTIONS).views).toEqual(['main', 'a', 'b']);
		expect(fromLink('?view=standalone', { ...base(), views: ['b'] }, OPTIONS).views).toEqual([
			'main'
		]);
		expect(fromLink('?view=page&version=a,b', base(), OPTIONS).views).toEqual(['a', 'b']);
		expect(fromLink('#v=b&s=on', base(), OPTIONS).views).toEqual(['b']);
	});

	test('reads a repeated value once', () => {
		expect(fromAddress('version=main,main&screens=phone,phone', base(), OPTIONS)).toMatchObject({
			views: ['main'],
			screens: ['phone']
		});
	});

	test('changes only what the address names, over what was kept', () => {
		const kept = fromAddress('view=screens&screens=phone&theme=dark&colour=retro', base(), OPTIONS);
		expect(fromAddress('?version=b', kept, OPTIONS)).toMatchObject({
			views: ['b'],
			screens: ['phone'],
			mode: 'dark',
			colour: 'retro'
		});
	});

	test('drops what it does not know and keeps the rest', () => {
		expect(
			fromAddress('?version=zzz,a&screens=huge&theme=neon&colour=dracula', base(), OPTIONS)
		).toMatchObject({
			views: ['a'],
			screens: [],
			mode: 'system',
			colour: 'dracula'
		});
	});

	test('only the controls the viewer set are kept, and never the versions or the view', () => {
		const settings: SettingsType = {
			...base(),
			views: ['b'],
			mode: 'light',
			screens: ['phone'],
			devices: ['phone']
		};
		expect(toKept(settings, ['theme', 'devices'])).toBe('theme=light&devices=phone');
		expect(toKept(settings, [])).toBe('');
		expect(fromAddress(toKept(settings, ['theme', 'devices']), base(), OPTIONS)).toMatchObject({
			views: ['main'],
			mode: 'light',
			screens: [],
			devices: ['phone']
		});
	});

	test('a control never set keeps its own start on each page: a component still opens in both themes', () => {
		const kept = toKept({ ...base(), colour: 'retro' }, ['colour']);
		expect(fromAddress(kept, createSettings(OPTIONS, 'component'), OPTIONS)).toMatchObject({
			mode: 'both',
			colour: 'retro'
		});
		expect(toPicked(kept)).toEqual(['colour']);
		expect(toPicked('theme=dark&zzz=1&container=off')).toEqual(['theme', 'container']);
		// What a browser kept in letters before the words came still counts.
		expect(toPicked('t=dark&c=0')).toEqual(['theme', 'container']);
	});

	test('joins words on with a ? or an &, as the address needs', () => {
		expect(joinAddress('/prototype/menus', 'view=page')).toBe('/prototype/menus?view=page');
		expect(joinAddress('/site?url=x', 'view=page')).toBe('/site?url=x&view=page');
		expect(joinAddress('/prototype/menus', '')).toBe('/prototype/menus');
	});
});

describe('toThemes', () => {
	test("System is the viewer's own, Both is light then dark", () => {
		expect(toThemes('system', 'dark')).toEqual(['dark']);
		expect(toThemes('light', 'dark')).toEqual(['light']);
		expect(toThemes('both', 'dark')).toEqual(['light', 'dark']);
	});
});

describe('toFrames', () => {
	test('shows every view in every theme on every device, the largest device first', () => {
		const frames = toFrames(
			{ ...base(), views: ['main', 'a'], screens: ['tablet', 'phone'], mode: 'both' },
			OPTIONS,
			'light',
			'/prototype/menus'
		);

		expect(frames.map((frame) => `${frame.name} ${frame.label}`)).toEqual([
			'Main · Light Tablet',
			'Main · Light Phone',
			'Main · Dark Tablet',
			'Main · Dark Phone',
			'A · Light Tablet',
			'A · Light Phone',
			'A · Dark Tablet',
			'A · Dark Phone'
		]);
		expect(frames[1]).toMatchObject({
			kind: 'phone',
			width: 393,
			height: 852,
			theme: 'light',
			url: '/main.html',
			alone: '/prototype/menus?view=standalone&version=main&theme=light'
		});
	});

	test('a Custom screen takes its size from the sliders', () => {
		const settings: SettingsType = { ...base(), screens: ['custom'], width: 500, height: 600 };
		expect(toFrames(settings, OPTIONS, 'light')[0]).toMatchObject({
			kind: 'bare',
			width: 500,
			height: 600
		});
	});

	test('the normal view is one frame per view and theme, with no device and no size', () => {
		const frames = toFrames({ ...base(), views: ['main', 'a'] }, OPTIONS, 'dark');
		expect(frames).toMatchObject([
			{ name: 'Main', theme: 'dark', screen: null, kind: null, width: null, height: null },
			{ name: 'A', theme: 'dark', screen: null }
		]);
	});

	test('names nothing when only one view in one theme is shown', () => {
		expect(toFrames(base(), OPTIONS, 'light')[0].name).toBe('');
	});
});

describe('toGrid', () => {
	test('things side by side run the way they are told', () => {
		expect(toGrid(3, 1, 'horizontal')).toEqual({ columns: 3, rows: 1, flow: 'row' });
		expect(toGrid(3, 1, 'vertical')).toEqual({ columns: 1, rows: 3, flow: 'column' });
	});

	test('with both themes and several versions, the themes run that way and the versions the other', () => {
		expect(toGrid(3, 2, 'horizontal')).toEqual({ columns: 2, rows: 3, flow: 'row' });
		expect(toGrid(3, 2, 'vertical')).toEqual({ columns: 3, rows: 2, flow: 'column' });
	});
});

describe('toSettingsText', () => {
	test('lists every control in words, then the link', () => {
		const text = toSettingsText(
			{ ...base(), views: ['main', 'b'], screens: ['phone'] },
			OPTIONS,
			'https://play.tridentcubed.com/prototype/menus'
		);

		expect(text).toBe(
			'Versions: Main, B · Theme: System · Direction: Auto · Background: None · Colour theme: Default · Screens: Phone · Width: Auto · Height: Auto · Container: Off\n' +
				'https://play.tridentcubed.com/prototype/menus?view=screens&version=main,b&screens=phone&width=auto&height=auto&theme=system&layout=auto&background=none&colour=default&container=off'
		);
	});

	test('says Presentation on the page view while it is on', () => {
		const text = toSettingsText(
			{ ...base(), isPresenting: true, hasSlideNames: true },
			OPTIONS,
			'/prototype/menus'
		);
		expect(text).toMatch(/· Presentation: On, with names\n/);
		expect(toSettingsText(base(), OPTIONS, '/x')).not.toMatch(/Presentation/);
	});
});
