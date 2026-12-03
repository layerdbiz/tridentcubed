import { describe, expect, test } from 'vite-plus/test';
import {
	createSettings,
	fromHash,
	pickScreen,
	toFrames,
	toggle,
	toHash,
	toKept,
	toGrid,
	toPicked,
	toSettingsText,
	toThemes,
	type SettingsType
} from './controls.settings';

const OPTIONS = [
	{ slug: 'main', label: 'Main', url: '/main.html', page: '/menus' },
	{ slug: 'a', label: 'A', url: '/a.html', page: '/menus/a' },
	{ slug: 'b', label: 'B', url: '/b.html', page: '/menus/b' }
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
	test('carries every control and reads back the same', () => {
		const settings: SettingsType = {
			...base(),
			views: ['main', 'b'],
			mode: 'both',
			layout: 'down',
			isStacked: true,
			background: 'grid',
			colour: 'dracula',
			screens: ['phone', 'custom'],
			devices: ['phone', 'custom'],
			width: 480,
			height: 700,
			isContainerOn: true,
			container: 360
		};

		const hash = toHash(settings);
		expect(hash).toBe('v=main.b&s=phone.custom&t=both&d=down&p=1&b=grid&k=dracula&w=480x700&c=360');
		expect(fromHash(hash, base(), OPTIONS)).toEqual(settings);
	});

	test('the normal view is written as none', () => {
		expect(toHash(base())).toBe('v=main&s=none&t=system&d=auto&p=0&b=none&k=default&w=600x800&c=0');
	});

	test("the menu's two links: none is the normal view, on is the devices last shown", () => {
		const kept = fromHash('e=tablet.phone', base(), OPTIONS);
		expect(fromHash('#v=a&s=on', kept, OPTIONS)).toMatchObject({
			views: ['a'],
			screens: ['tablet', 'phone']
		});
		const onDevices = fromHash('s=phone', base(), OPTIONS);
		expect(fromHash('#v=a&s=none', onDevices, OPTIONS)).toMatchObject({
			views: ['a'],
			screens: [],
			devices: ['phone']
		});
	});

	test('reads a repeated value once', () => {
		expect(fromHash('v=main.main&s=phone.phone', base(), OPTIONS)).toMatchObject({
			views: ['main'],
			screens: ['phone']
		});
	});

	test('changes only what the address names, over what was kept', () => {
		const kept = fromHash('s=phone&t=dark&k=retro', base(), OPTIONS);
		expect(fromHash('#v=b', kept, OPTIONS)).toMatchObject({
			views: ['b'],
			screens: ['phone'],
			mode: 'dark',
			colour: 'retro'
		});
	});

	test('drops what it does not know and keeps the rest', () => {
		expect(fromHash('#v=zzz.a&s=huge&t=neon&k=dracula', base(), OPTIONS)).toMatchObject({
			views: ['a'],
			screens: [],
			mode: 'system',
			colour: 'dracula'
		});
	});

	test('only the controls the viewer set are kept, and never the versions or whether the devices show', () => {
		const settings: SettingsType = {
			...base(),
			views: ['b'],
			mode: 'light',
			screens: ['phone'],
			devices: ['phone']
		};
		expect(toKept(settings, ['t', 'e'])).toBe('t=light&e=phone');
		expect(toKept(settings, [])).toBe('');
		expect(fromHash(toKept(settings, ['t', 'e']), base(), OPTIONS)).toMatchObject({
			views: ['main'],
			mode: 'light',
			screens: [],
			devices: ['phone']
		});
	});

	test('a control never set keeps its own start on each page: a component still opens in both themes', () => {
		const kept = toKept({ ...base(), colour: 'retro' }, ['k']);
		expect(fromHash(kept, createSettings(OPTIONS, 'component'), OPTIONS)).toMatchObject({
			mode: 'both',
			colour: 'retro'
		});
		expect(toPicked(kept)).toEqual(['k']);
		expect(toPicked('t=dark&zzz=1&c=0')).toEqual(['t', 'c']);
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
			'light'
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
			page: '/menus'
		});
	});

	test('a Custom screen takes its size from the sliders', () => {
		const settings: SettingsType = { ...base(), screens: ['custom'], width: 500, height: 600 };
		expect(toFrames(settings, OPTIONS, 'light')[0]).toMatchObject({
			kind: 'window',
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
		expect(toGrid(3, 1, 'across')).toEqual({ columns: 3, rows: 1, flow: 'row' });
		expect(toGrid(3, 1, 'down')).toEqual({ columns: 1, rows: 3, flow: 'column' });
	});

	test('with both themes and several versions, the themes run that way and the versions the other', () => {
		expect(toGrid(3, 2, 'across')).toEqual({ columns: 2, rows: 3, flow: 'row' });
		expect(toGrid(3, 2, 'down')).toEqual({ columns: 3, rows: 2, flow: 'column' });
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
			'Versions: Main, B · Theme: System · Layout: Auto · Background: None · Colour theme: Default · Screens: Phone · Container: Off\n' +
				'https://play.tridentcubed.com/prototype/menus#v=main.b&s=phone&t=system&d=auto&p=0&b=none&k=default&w=600x800&c=0'
		);
	});
});
