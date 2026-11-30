// The map behind the dashboard's list panel and a Page view's sheet (#456). It is drawn the height of the screen,
// so moving the panel over it never changes its size, which would wipe its drawing and jump it to a new zoom; only
// the part above the panel shows. Its pins are fitted into that part, and fitted again once the panel stops.
// The map library itself needs WebGL, which jsdom lacks: a stand-in records what the map is asked to do.
import { fireEvent, render, screen } from '@testing-library/svelte';
import { tick } from 'svelte';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import {
	LoadingScreenState,
	setLoadingScreen
} from '#lib/components/molecules/loading-screen/loading-screen.svelte.js';
import type { DashboardPinType } from '#lib/dashboard/dashboard.chart.js';
import { pickTryChoice } from '#lib/try/try.state.svelte.js';
import WorldMap from './map-world.svelte';

type CallType = { name: string; args: unknown[] };
type HandlerType = (event?: unknown) => void;

const { maps } = vi.hoisted(() => ({ maps: [] as FakeMap[] }));

class FakeMap {
	calls: CallType[] = [];
	padding = { top: 0, bottom: 0, left: 0, right: 0 };
	// How far down the screen the bottom edge of the world is drawn: far below, as when zoomed in on a region.
	edge = 10_000;
	handlers = new Map<string, HandlerType[]>();
	touchZoomRotate = { disableRotation() {} };
	constructor() {
		maps.push(this);
	}
	// `on(name, handler)` and `on(name, layer, handler)` alike.
	on(name: string, ...rest: unknown[]) {
		this.handlers.set(name, [...(this.handlers.get(name) ?? []), rest.at(-1) as HandlerType]);
		return this;
	}
	once(name: string, handler: HandlerType) {
		const wrapped: HandlerType = (event) => {
			this.handlers.set(
				name,
				(this.handlers.get(name) ?? []).filter((each) => each !== wrapped)
			);
			handler(event);
		};
		return this.on(name, wrapped);
	}
	fire(name: string, event?: unknown) {
		for (const handler of this.handlers.get(name) ?? []) handler(event);
	}
	resize() {
		this.calls.push({ name: 'resize', args: [] });
	}
	fitBounds(...args: unknown[]) {
		this.calls.push({ name: 'fitBounds', args });
	}
	easeTo(...args: unknown[]) {
		this.calls.push({ name: 'easeTo', args });
	}
	jumpTo(options: { padding?: FakeMap['padding'] }) {
		this.calls.push({ name: 'jumpTo', args: [options] });
		if (options.padding) this.padding = options.padding;
	}
	getPadding() {
		return this.padding;
	}
	unproject() {
		return { lng: 0, lat: 0 };
	}
	getSource() {
		return { setData() {} };
	}
	addSource() {}
	addLayer() {}
	getLayer() {
		return undefined;
	}
	setPaintProperty() {}
	setLayoutProperty() {}
	getStyle() {
		return { layers: [] };
	}
	isSourceLoaded() {
		return true;
	}
	querySourceFeatures() {
		return [];
	}
	project([, lat]: [number, number]) {
		return { x: 0, y: lat < -85 ? this.edge : 0 };
	}
	getCenter() {
		return { lng: 0, lat: 0 };
	}
	getZoom() {
		return 3;
	}
	remove() {}
}

vi.mock('maplibre-gl', () => ({ Map: FakeMap, Marker: class {}, setWorkerUrl() {} }));

// jsdom lays nothing out: each box says the size a browser would give it, and says when it changed.
type WatchType = { callback: ResizeObserverCallback; targets: Set<Element> };
const watches: WatchType[] = [];
class FakeObserver {
	watch: WatchType;
	constructor(callback: ResizeObserverCallback) {
		this.watch = { callback, targets: new Set() };
		watches.push(this.watch);
	}
	observe(target: Element) {
		this.watch.targets.add(target);
	}
	unobserve(target: Element) {
		this.watch.targets.delete(target);
	}
	disconnect() {
		this.watch.targets.clear();
	}
}

function resized(element: Element) {
	for (const watch of watches)
		if (watch.targets.has(element)) watch.callback([], watch as unknown as ResizeObserver);
}

function sizeOf(element: Element, width: number, height: () => number) {
	Object.defineProperty(element, 'clientWidth', { configurable: true, get: () => width });
	Object.defineProperty(element, 'clientHeight', { configurable: true, get: height });
}

// A phone: 390 by 844, the panel's top 400 down at first.
const SCREEN = 844;
const PADDING = { top: 100, bottom: 100, left: 24, right: 24 };
const PINS: DashboardPinType[] = [
	{ city: 'Houston, TX', lng: -95.37, lat: 29.76, count: 1, names: ['A'], items: [] },
	{ city: 'Mobile, AL', lng: -88.04, lat: 30.69, count: 1, names: ['B'], items: [] }
];

// The map's helper script is handed over as a file made in the page, which jsdom cannot make.
beforeAll(() => {
	if (!('createObjectURL' in URL))
		Object.defineProperty(URL, 'createObjectURL', {
			configurable: true,
			value: () => 'blob:worker'
		});
});

beforeEach(() => {
	maps.length = 0;
	watches.length = 0;
	vi.stubGlobal('ResizeObserver', FakeObserver);
	pickTryChoice('uncover', 'follow');
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

// The map drawn and ready, at the rest where it leaves no extra room round its pins (map.utils.ts RESTS).
async function show(props: Record<string, unknown> = {}) {
	const shown = { height: 400 };
	const { rerender } = render(WorldMap, {
		props: { pins: PINS, padding: PADDING, closeness: 2, ...props }
	});
	const node = screen.getByRole('region', { name: 'Map' });
	const view = node.parentElement!;
	sizeOf(node, 390, () => SCREEN);
	sizeOf(view, 390, () => shown.height);
	await vi.waitFor(() => expect(maps).toHaveLength(1));
	const map = maps[0];
	map.fire('style.load');
	await tick();
	map.calls = [];
	vi.useFakeTimers();
	// The panel slides: the part that shows takes each height in turn.
	function slide(...heights: number[]) {
		for (const height of heights) {
			shown.height = height;
			resized(view);
		}
	}
	return { map, node, slide, rerender };
}

// Drawing a change waits on a timer of its own, which the stand-in clock has to run.
async function drawn() {
	await vi.advanceTimersByTimeAsync(1);
}

function fitsOf(map: FakeMap) {
	return map.calls.filter((call) => call.name === 'fitBounds' || call.name === 'easeTo');
}

describe('the map behind the panel', () => {
	it('fits its pins into the part above the panel, though it is drawn the height of the screen', async () => {
		const shown = { height: 400 };
		render(WorldMap, { props: { pins: PINS, padding: PADDING, closeness: 2 } });
		const node = screen.getByRole('region', { name: 'Map' });
		sizeOf(node, 390, () => SCREEN);
		sizeOf(node.parentElement!, 390, () => shown.height);
		await vi.waitFor(() => expect(maps).toHaveLength(1));
		maps[0].fire('style.load');
		await tick();
		// The 444 pixels under the panel are the map's own padding, so it fits, centres and stops at the edges of
		// the world by the 400 that show, as it did when it was only that tall; the room round the pins is unchanged.
		expect(maps[0].getPadding()).toEqual({ top: 0, bottom: 444, left: 0, right: 0 });
		const [, options] = fitsOf(maps[0]).at(-1)!.args as [unknown, { padding: unknown }];
		expect(options.padding).toEqual(PADDING);
	});

	it('stays still while the panel is dragged, and fits its pins once it is let go', async () => {
		const { map, slide } = await show();
		window.dispatchEvent(new Event('pointerdown'));
		slide(380, 340, 320, 300);
		vi.advanceTimersByTime(1000);
		expect(map.calls).toEqual([]);
		window.dispatchEvent(new Event('pointerup'));
		vi.advanceTimersByTime(1000);
		const fits = fitsOf(map);
		expect(fits).toHaveLength(1);
		const [, options] = fits[0].args as [unknown, { padding: unknown; duration: number }];
		expect(options.duration).toBe(700);
		expect(options.padding).toEqual(PADDING);
		expect(map.getPadding().bottom).toBe(SCREEN - 300);
		expect(map.calls.some((call) => call.name === 'resize')).toBe(false);
	});

	it('fits once when the panel slides to a rest by itself, as after a flick', async () => {
		const { map, slide, rerender } = await show({ refit: 0 });
		// The dashboard counts each let-go (`refit`); the panel then slides on for 300 ms.
		// Drawing the change waits on a timer of its own, which the stand-in clock has to run. The stand-in sets every
		// prop again, which fits the map at once; only what the let-go and the slide do is counted.
		const drawn = rerender({ refit: 1 });
		await vi.advanceTimersByTimeAsync(1);
		await drawn;
		map.calls = [];
		for (const height of [380, 340, 300, 260, 250]) {
			slide(height);
			vi.advanceTimersByTime(60);
		}
		vi.advanceTimersByTime(1000);
		expect(fitsOf(map)).toHaveLength(1);
	});

	it('stays where a person moved it when the panel moves on a Page view', async () => {
		const { map, slide } = await show();
		map.fire('movestart', { originalEvent: new Event('pointermove') });
		slide(300, 200);
		vi.advanceTimersByTime(1000);
		expect(fitsOf(map)).toEqual([]);
	});
});

// #554: in a whole-world view the part under the panel can run past the bottom edge of the world, where there is
// nothing to draw; dragging the panel down uncovered it as a grey area. Justin tries three versions (lib/try).
describe('the map past the edge of the world', () => {
	it('A: keeps the part that shows full as the panel uncovers the edge, even while it is held', async () => {
		const { map, slide } = await show();
		map.edge = 500;
		window.dispatchEvent(new Event('pointerdown'));
		slide(450, 600);
		// At 450 the edge is still under the panel; at 600 the part that shows is the map's own again, and its edge
		// rule moves it down or in just enough. Nothing on screen moves to get there.
		const jumps = map.calls.filter((call) => call.name === 'jumpTo');
		expect(jumps).toHaveLength(1);
		expect(map.getPadding().bottom).toBe(SCREEN - 600);
		expect(fitsOf(map)).toEqual([]);
	});

	it('A: leaves a zoomed-in map alone while the panel is held', async () => {
		const { map, slide } = await show();
		window.dispatchEvent(new Event('pointerdown'));
		slide(450, 600, 700);
		expect(map.calls).toEqual([]);
	});

	it('B: keeps the whole screen as the map, and leaves the part under the panel free of pins', async () => {
		pickTryChoice('uncover', 'fill');
		const { map, slide } = await show();
		expect(map.getPadding().bottom).toBe(0);
		window.dispatchEvent(new Event('pointerdown'));
		map.edge = 500;
		slide(600);
		expect(map.calls).toEqual([]);
		window.dispatchEvent(new Event('pointerup'));
		vi.advanceTimersByTime(1000);
		const [, options] = fitsOf(map).at(-1)!.args as [unknown, { padding: typeof PADDING }];
		expect(options.padding).toEqual({ ...PADDING, bottom: PADDING.bottom + SCREEN - 600 });
	});

	it('C: stretches the drawing down to the panel while it moves, and lets go once the map fits again', async () => {
		pickTryChoice('uncover', 'stretch');
		const { map, node, slide } = await show();
		map.edge = 400;
		window.dispatchEvent(new Event('pointerdown'));
		slide(600);
		await drawn();
		expect(node.style.scale).toBe('1.5');
		expect(map.calls).toEqual([]);
		window.dispatchEvent(new Event('pointerup'));
		vi.advanceTimersByTime(1000);
		await drawn();
		expect(node.style.scale).toBe('');
		expect(fitsOf(map)).toHaveLength(1);
	});
});

// #554: OpenStreetMap's credit may fold away five seconds after the map shows, or once the map is moved, as long as
// a small (i) in the corner brings it back.
describe("the map's credit", () => {
	it('folds into an (i) after five seconds, and the (i) brings it back', async () => {
		const { map } = await show();
		map.fire('idle');
		await drawn();
		expect(screen.getByRole('link', { name: '© OpenStreetMap' })).toBeTruthy();
		vi.advanceTimersByTime(5000);
		await drawn();
		expect(screen.queryByRole('link', { name: '© OpenStreetMap' })).toBeNull();
		const clicked = fireEvent.click(screen.getByRole('button', { name: 'Map credits' }));
		await drawn();
		await clicked;
		expect(screen.getByRole('link', { name: '© OpenStreetMap' })).toBeTruthy();
	});

	it('folds as soon as someone moves the map', async () => {
		const { map } = await show();
		map.fire('idle');
		map.fire('movestart', { originalEvent: new Event('pointermove') });
		await drawn();
		expect(screen.getByRole('button', { name: 'Map credits' })).toBeTruthy();
	});
});

// #486: the dashboard's map starts only once its list is drawn, and the Loading screen stays until the map's first
// full view is drawn: its style, its pins and the pieces of the world in view.
describe('the map on the first screen', () => {
	it('loads nothing while it waits for the list', async () => {
		const { rerender } = render(WorldMap, { props: { pins: PINS, isWaiting: true } });
		await new Promise((done) => setTimeout(done, 50));
		expect(maps).toHaveLength(0);
		expect(screen.getByRole('region', { name: 'Map' })).toBeTruthy();

		await rerender({ isWaiting: false });
		await vi.waitFor(() => expect(maps).toHaveLength(1));
	});

	it('holds the Loading screen until its first full view is drawn', async () => {
		const loading = new LoadingScreenState();
		render(underLoadingScreen(loading), { props: { pins: PINS, padding: PADDING } });
		expect(loading.isHeld).toBe(true);

		await vi.waitFor(() => expect(maps).toHaveLength(1));
		maps[0].fire('style.load');
		await tick();
		expect(loading.isHeld).toBe(true);

		maps[0].fire('idle');
		expect(loading.isHeld).toBe(false);
		await vi.waitFor(() => expect(loading.isLifted).toBe(true));
	});

	it('does not hold it from under another screen', async () => {
		const loading = new LoadingScreenState();
		const under = document.createElement('div');
		under.setAttribute('inert', '');
		document.body.append(under);
		render(underLoadingScreen(loading), { props: { pins: PINS, isWaiting: true }, target: under });
		await tick();
		expect(loading.isHeld).toBe(false);
	});
});

// The map drawn inside a place that set this Loading screen, as the app's layout does.
function underLoadingScreen(loading: LoadingScreenState) {
	return function Place(...args: Parameters<typeof WorldMap>) {
		setLoadingScreen(loading);
		return WorldMap(...args);
	};
}
