// The photo pop-up's More (#376): the library's menu, holding a red Delete. Delete still asks first, and only a yes
// takes the photo out of its group. Escape with the menu open shuts the menu and leaves the pop-up open.
// Its Details (#592): the i swaps Rotate and Flip for Preview, the photo on a map where it was taken with the facts
// under the strip, and Metadata, every field as it arrived and as it is kept, to copy out. A photo whose file says no
// place (#593) still shows, marked No map data found, the stage's others with a place as small pins; Place, a move of
// the map and Set Place give it the spot under the pin, and the photos ticked in the strip too.
// Its editor (#295): a back arrow until something changes, then the X and the ✓; undo and redo; Original back to the
// whole picture; a PDF with All pages on as its pages stacked in the picture and the page on screen alone on the
// strip, with it off its pages side by side there; a change going to every page or to that one; Open in the ⋮. Pop
// out is a switch beside All (All pages) under the picture, each with its ?, and out of the ⋮ (#585).
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vite-plus/test';
import { type GroupType, withLook, withRows, type LookState, type RowsState } from '#lib/app';
import { toState } from '../../../test-state.svelte';
import PhotoPopup from './photo-editor.svelte';

const FILE_ID = '5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b';
// Two files that say when they were taken but not where (#593).
const UNPLACED = ['6a7b8c9d-0e1f-4a2b-8c3d-4e5f6a7b8c9d', '7b8c9d0e-1f2a-4b3c-9d4e-5f6a7b8c9d0e'];

vi.mock('#lib/app/files/files.state.svelte.js', () => ({
	fileDetailsOf: (address: string) =>
		address.includes(FILE_ID)
			? {
					name: 'PXL_20261126_113512.jpg',
					original: { type: 'image/jpeg', size: 1_200_000, width: 2268, height: 4032 },
					saved: { type: 'image/webp', size: 139_000, width: 1152, height: 2048 },
					carried: 'all',
					hasFieldList: true,
					isOriginalKept: false,
					taken: {
						from: 'file',
						at: '2026-11-26T11:35:12.000Z',
						latitude: 29.760427,
						longitude: -95.369803
					}
				}
			: UNPLACED.some((id) => address.includes(id))
				? {
						name: 'site.jpg',
						original: { type: 'image/jpeg', size: 800_000, width: 1920, height: 1080 },
						saved: { type: 'image/webp', size: 90_000, width: 1920, height: 1080 },
						carried: 'all',
						hasFieldList: false,
						isOriginalKept: false,
						taken: { from: 'file', at: '2026-11-26T12:00:00.000Z' }
					}
				: undefined,
	fieldListOf: () => ({
		exif: { Make: { value: 'Google', description: 'Google' }, Model: { description: 'Pixel 9' } },
		gps: { Latitude: 29.760427 }
	})
}));

// A PDF's pages are drawn by PDF.js on a device; here none is drawn, and each page reads as A4.
vi.mock('#lib/app/pdf/pdf.state.svelte.js', () => ({
	pagePictureOf: () => undefined,
	pageShapeOf: () => undefined,
	pageCountOf: () => undefined
}));

// The map library needs WebGL, which jsdom lacks: a stand-in keeps where each map was asked to start, where it is
// now (a test moves it as a finger would) and where its markers were put.
const { maps } = vi.hoisted(() => ({
	maps: [] as {
		options: Record<string, unknown>;
		markers: unknown[];
		center: [number, number];
	}[]
}));
vi.mock('maplibre-gl', () => {
	class FakeMap {
		options: Record<string, unknown>;
		markers: unknown[] = [];
		center: [number, number];
		touchZoomRotate = { disableRotation() {} };
		constructor(options: Record<string, unknown>) {
			this.options = options;
			this.center = options.center as [number, number];
			maps.push(this);
		}
		getCenter() {
			return { lng: this.center[0], lat: this.center[1] };
		}
		cameraForBounds() {
			return { zoom: 13 };
		}
		on() {
			return this;
		}
		once() {
			return this;
		}
		getStyle() {
			return { layers: [] };
		}
		getLayer() {
			return undefined;
		}
		jumpTo(to: { center?: [number, number] }) {
			if (to.center) this.center = to.center;
		}
		resize() {}
		remove() {}
	}
	class FakeMarker {
		at: unknown;
		setLngLat(at: unknown) {
			this.at = at;
			return this;
		}
		addTo(map: FakeMap) {
			map.markers.push(this.at);
			return this;
		}
		remove() {}
	}
	return { Map: FakeMap, Marker: FakeMarker, setWorkerUrl() {} };
});

const PDF = {
	id: 'p',
	src: '/p.webp',
	description: '',
	kind: 'pdf',
	source: '/files/plan',
	pageCount: 3
};

const HELP: Record<string, string> = {
	'photo.allPages': 'On, a change goes to every page.',
	'photo.popOut': 'On, it prints on pages after the group’s.'
};

type QuestionType = { title: string; note?: string; onyes: () => void };

// The editor as the app draws it, in its look and rows states; the rows give only the Help texts, and no city.
function draw(look: LookState, props: Record<string, unknown>) {
	const rows = {
		helpOf: (key: string) => HELP[key] ?? '',
		placeOf: () => undefined
	} as unknown as RowsState;
	render(
		withRows(
			withLook(PhotoPopup, () => look),
			() => rows
		),
		{ props: props as never }
	);
}

function show(photos?: unknown[], id = 'a', layout: Record<string, unknown> = {}) {
	const questions: QuestionType[] = [];
	const look = {
		asking: false,
		confirm: vi.fn((question: QuestionType) => questions.push(question))
	} as unknown as LookState;
	// The stage as the app keeps it, so a pick in Layout shows at once.
	const group = toState({
		layout: 4,
		...layout,
		photos: photos ?? [
			{ id: 'a', src: '/a.webp', description: '' },
			{ id: 'b', src: '/b.webp', description: '' }
		]
	} as unknown as GroupType);
	const onsave = vi.fn();
	const onclose = vi.fn();
	draw(look, { group, id, word: 'stage', onsave, onclose });
	return { look, group, questions, onsave, onclose };
}

async function openMore() {
	await fireEvent.click(screen.getByRole('button', { name: 'More' }));
	return screen.getByRole('listbox', { name: 'More' });
}

describe("the photo pop-up's More", () => {
	it('holds Delete, in red', async () => {
		show();
		const list = await openMore();
		const remove = within(list).getByRole('option', { name: 'Delete' });
		expect(remove.className).toContain('text-danger');
	});

	it('asks before deleting, and deletes only on a yes', async () => {
		const { group, questions, onsave } = show();
		await openMore();
		await fireEvent.click(screen.getByRole('option', { name: 'Delete' }));
		expect(questions).toHaveLength(1);
		expect(questions[0].title).toBe('Delete photo?');
		expect(questions[0].note).toBe('It leaves the stage and the report.');
		expect(group.photos.map((photo) => photo.id)).toEqual(['a', 'b']);
		expect(screen.queryByRole('listbox')).toBeNull();

		questions[0].onyes();
		expect(group.photos.map((photo) => photo.id)).toEqual(['b']);
		expect(onsave).toHaveBeenCalled();
	});

	it('shuts the menu on Escape and stays open itself', async () => {
		const { onclose } = show();
		await openMore();
		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(screen.queryByRole('listbox')).toBeNull();
		expect(onclose).not.toHaveBeenCalled();

		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(onclose).toHaveBeenCalled();
	});
});

describe("the photo editor's Details", () => {
	function showStored() {
		const look = { asking: false, confirm: vi.fn() } as unknown as LookState;
		const group = {
			photos: [
				{ id: 'a', src: `/files/${FILE_ID}`, description: '' },
				{ id: 'b', src: '/b.webp', description: '' }
			]
		} as unknown as GroupType;
		draw(look, { group, id: 'a', word: 'stage', onsave: vi.fn(), onclose: vi.fn() });
	}

	async function openDetails() {
		showStored();
		await fireEvent.click(screen.getByRole('button', { name: 'Details' }));
	}

	it('swap Rotate and Flip for Preview and Metadata, and back', async () => {
		await openDetails();

		expect(screen.getByRole('button', { name: 'Preview' }).getAttribute('aria-pressed')).toBe(
			'true'
		);
		expect(screen.getByRole('button', { name: 'Metadata' })).toBeTruthy();
		expect(screen.queryByRole('button', { name: 'Rotate' })).toBeNull();

		await fireEvent.click(screen.getByRole('button', { name: 'Details' }));
		expect(screen.getByRole('button', { name: 'Rotate' })).toBeTruthy();
		expect(screen.queryByRole('button', { name: 'Preview' })).toBeNull();
	});

	it('show where it was taken on a map, with its type, its date and a way to open the place', async () => {
		await openDetails();
		const map = screen.getByRole('region', { name: 'Map' });

		expect(within(map).getByText('JPEG')).toBeTruthy();
		expect(within(map).getByText(/^Nov 2[67], \d{1,2}:35 [AP]M$/)).toBeTruthy();
		expect(within(map).getByRole('link', { name: 'Open in Maps' }).getAttribute('href')).toBe(
			'https://www.google.com/maps/search/?api=1&query=29.760427,-95.369803'
		);
		await waitFor(() => expect(maps.at(-1)?.options.center).toEqual([-95.369803, 29.760427]));
		expect(maps.at(-1)?.markers.at(-1)).toEqual([-95.369803, 29.760427]);
	});

	it('list the facts under the strip, and what the file became on one line', async () => {
		await openDetails();
		const facts = screen.getByRole('region', { name: 'Details' });

		expect(within(facts).getByText('Google Pixel 9')).toBeTruthy();
		expect(within(facts).getByText('29.76043, -95.36980')).toBeTruthy();
		expect(within(facts).getByText('JPEG 1.1 MB → WebP 136 KB · 88% smaller')).toBeTruthy();
	});

	it('hide the switches, the shapes and the dial, the counter, the strip and the tools staying put', async () => {
		await openDetails();

		expect(screen.queryByRole('switch', { name: 'Popout' })).toBeNull();
		expect(screen.queryByRole('slider', { name: 'Straighten' })).toBeNull();
		expect(screen.queryByRole('button', { name: 'Original' })).toBeNull();
		expect(document.querySelector('[data-editor-switches]')).not.toBeNull();
		expect(document.querySelector('[data-stepper]')).not.toBeNull();
		expect(document.querySelector('[data-strip]')).not.toBeNull();
		expect(screen.getByRole('button', { name: 'Crop' })).toBeTruthy();
		expect(screen.getByRole('button', { name: 'Reset' })).toBeTruthy();
	});

	it('list every field as it arrived and as it is kept in Metadata, and copy them all', async () => {
		const writeText = vi.fn(async () => {});
		Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
		await openDetails();
		await fireEvent.click(screen.getByRole('button', { name: 'Metadata' }));
		const table = screen.getByRole('table', { name: 'Metadata' });

		const format = within(table).getByRole('row', { name: /Format/ });
		expect(within(format).getByText('JPEG')).toBeTruthy();
		expect(within(format).getByText('WebP')).toBeTruthy();
		expect(
			within(within(table).getByRole('row', { name: /Model/ })).getAllByText('Pixel 9')
		).toHaveLength(2);

		await fireEvent.click(screen.getByRole('button', { name: 'Copy all fields' }));
		expect(writeText).toHaveBeenCalledWith(
			'EXIF\nMake: Google\nModel: Pixel 9\n\nGPS\nLatitude: 29.760427'
		);
	});

	it('close for the tool tapped', async () => {
		await openDetails();
		await fireEvent.click(screen.getByRole('button', { name: 'Text' }));

		expect(screen.getByRole('button', { name: 'Details' }).getAttribute('aria-pressed')).toBe(
			'false'
		);
		expect(screen.getByRole('button', { name: 'Rotate' })).toBeTruthy();
	});
});

describe("the photo editor's Text", () => {
	it('shows the day the photo was taken over its description, as the report prints it (#595)', async () => {
		const look = { asking: false, confirm: vi.fn() } as unknown as LookState;
		const group = {
			photos: [{ id: 'a', src: `/files/${FILE_ID}`, description: '' }]
		} as unknown as GroupType;
		draw(look, { group, id: 'a', word: 'stage', onsave: vi.fn(), onclose: vi.fn() });
		expect(screen.queryByText('Nov 26, 2026')).toBeNull();

		await fireEvent.click(screen.getByRole('button', { name: 'Text' }));

		const day = screen.getByText('Nov 26, 2026');
		expect(day.closest('[data-photo-date]')?.nextElementSibling).toBe(
			screen.getByRole('textbox', { name: 'Description' })
		);
	});
});

describe('placing a photo with no map data', () => {
	const HOUSTON = [-95.369803, 29.760427];
	const QUAY = { latitude: 29.730914, longitude: -95.27511 };

	// A stage of the photos named, opened on the first with its Details' map drawn.
	async function openOn(photos: Record<string, unknown>[]) {
		const look = { asking: false, confirm: vi.fn() } as unknown as LookState;
		const group = { photos } as unknown as GroupType;
		const onsave = vi.fn();
		draw(look, { group, id: photos[0].id, word: 'stage', onsave, onclose: vi.fn() });
		const count = maps.length;
		await fireEvent.click(screen.getByRole('button', { name: 'Details' }));
		await waitFor(() => expect(maps.length).toBe(count + 1));
		return {
			group,
			onsave,
			map: maps.at(-1)!,
			region: screen.getByRole('region', { name: 'Map' })
		};
	}

	const unplaced = (at: number) => ({
		id: `u${at}`,
		src: `/files/${UNPLACED[at]}`,
		description: ''
	});
	const placed = { id: 'p', src: `/files/${FILE_ID}`, description: '' };

	it('shows it the same size, marked No map data found, among the stage’s photos that have a place', async () => {
		const { map, region } = await openOn([unplaced(0), placed]);

		expect(within(region).getByText('No map data found')).toBeTruthy();
		await waitFor(() => expect(map.center).toEqual(HOUSTON));
		expect(map.markers).toContainEqual(HOUSTON);
		expect(screen.getByRole('button', { name: 'Place' })).toBeTruthy();
	});

	it('puts it where the map is moved to on Set Place, kept on the ✓', async () => {
		const { group, onsave, map, region } = await openOn([unplaced(0), placed]);
		await fireEvent.click(screen.getByRole('button', { name: 'Place' }));
		map.center = [QUAY.longitude, QUAY.latitude];
		await fireEvent.click(screen.getByRole('button', { name: 'Set Place' }));

		expect(within(region).queryByText('No map data found')).toBeNull();
		expect(screen.getByRole('button', { name: 'Move' })).toBeTruthy();
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));
		expect(group.photos.map((photo) => photo.place)).toEqual([QUAY, undefined]);
		expect(onsave).toHaveBeenCalled();
	});

	it('gives the photos ticked in the strip the same spot at once', async () => {
		const { group, map } = await openOn([unplaced(0), unplaced(1), placed]);
		await fireEvent.click(screen.getByRole('button', { name: 'Place' }));
		await fireEvent.click(screen.getByRole('button', { name: 'photo 2' }));
		map.center = [QUAY.longitude, QUAY.latitude];
		await fireEvent.click(screen.getByRole('button', { name: 'Set Place for 2' }));
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

		expect(group.photos.map((photo) => photo.place)).toEqual([QUAY, QUAY, undefined]);
	});

	it('never moves a place the file gave, and lets one set by hand be moved', async () => {
		await openOn([placed, { ...unplaced(0), place: QUAY }]);
		expect(screen.queryByRole('button', { name: 'Place' })).toBeNull();
		expect(screen.queryByRole('button', { name: 'Move' })).toBeNull();

		await fireEvent.click(screen.getByRole('button', { name: 'photo 2' }));
		await waitFor(() => expect(screen.getByRole('button', { name: 'Move' })).toBeTruthy());
	});

	it('stops placing on Cancel, and nothing changes', async () => {
		await openOn([unplaced(0), placed]);
		await fireEvent.click(screen.getByRole('button', { name: 'Place' }));
		await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

		expect(screen.getByRole('button', { name: 'Place' })).toBeTruthy();
		expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
	});
});

describe("the photo editor's Layout", () => {
	const toolsOf = () =>
		[...document.querySelectorAll('[data-tools] [data-tool]')].map((tool) =>
			tool.getAttribute('data-tool')
		);

	it('reads Crop, Layout, Text, Reset at the bottom, and stays there in the Details', async () => {
		show();
		expect(toolsOf()).toEqual(['crop', 'layout', 'text', 'reset']);

		await fireEvent.click(screen.getByRole('button', { name: 'Details' }));
		expect(toolsOf()).toEqual(['crop', 'layout', 'text', 'reset']);
	});

	it('shows the report page the photo lands on, and changes the stage at once', async () => {
		const { group, onsave } = show(undefined, 'b', { layout: 1 });
		await fireEvent.click(screen.getByRole('button', { name: 'Layout' }));
		const page = screen.getByRole('region', { name: 'Report page' });
		expect(within(page).getByText('Page 2 of 2 of this stage')).toBeTruthy();

		const perPage = screen.getByRole('radiogroup', { name: 'Per page' });
		await fireEvent.click(within(perPage).getByRole('radio', { name: '2' }));

		expect(group.layout).toBe(2);
		expect(onsave).toHaveBeenCalled();
		expect(within(page).getByText('Page 1 of 1 of this stage')).toBeTruthy();
		expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
	});

	it('shows one popped out on the pages after the others', async () => {
		show(undefined, 'a', { layout: 4 });
		await fireEvent.click(screen.getByRole('button', { name: 'Layout' }));
		await fireEvent.click(screen.getByRole('switch', { name: 'Popout' }));

		expect(screen.getByText('Page 2 of 2 of this stage, popped out after the others')).toBeTruthy();
	});
});

describe("the photo pop-up's editor", () => {
	it('stands a back arrow at the top until something changes, then the X and the ✓, which keeps it', async () => {
		const { group, onsave, onclose } = show();
		expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();
		expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();

		await fireEvent.click(screen.getByRole('button', { name: 'Rotate' }));
		expect(screen.getByRole('button', { name: 'Close without saving' })).toBeTruthy();
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

		expect(group.photos.map((photo) => photo.edit)).toEqual([{ turns: 1 }, undefined]);
		expect(onsave).toHaveBeenCalled();
		expect(onclose).toHaveBeenCalled();
	});

	it('steps back and on through what was changed', async () => {
		const { group } = show();
		await fireEvent.click(screen.getByRole('button', { name: 'Rotate' }));
		await fireEvent.click(screen.getByRole('button', { name: 'Flip' }));
		await fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
		await fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
		expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
		await fireEvent.click(screen.getByRole('button', { name: 'Redo' }));
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

		expect(group.photos[0].edit).toEqual({ turns: 1 });
	});

	it('offers every crop shape under a stage’s Ratio, starting on the stage’s, never locked in', async () => {
		const { group } = show(undefined, 'a', { fit: 'fit', ratio: '4:3' });
		const shapes = screen
			.getAllByRole('button', { pressed: true })
			.filter((each) => each.hasAttribute('data-crop-ratio'))
			.map((each) => each.textContent);
		expect(shapes).toEqual(['Stage']);
		for (const label of ['Free', 'Original', '16:9', '9:16', '1:1', '4:3'])
			expect(screen.getByRole('button', { name: label })).toBeTruthy();

		await fireEvent.click(screen.getByRole('button', { name: '9:16' }));
		expect(screen.getByRole('button', { name: '9:16' }).getAttribute('aria-pressed')).toBe('true');
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

		expect(group.photos[0].edit?.ratio).toBe('9:16');
	});

	it('goes back to the stage’s shape from one of its own', async () => {
		const own = { id: 'a', src: '/a.webp', description: '', edit: { ratio: 'free' } };
		const { group } = show([own], 'a', { fit: 'fit', ratio: '4:3' });
		await fireEvent.click(screen.getByRole('button', { name: /Stage/ }));
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

		expect(group.photos[0].edit).toBeUndefined();
	});

	it('pops one out with the switch beside All, and saves it as on', async () => {
		const { group } = show();
		const popOut = screen.getByRole('switch', { name: 'Popout' });
		expect(popOut.getAttribute('aria-checked')).toBe('false');
		await fireEvent.click(popOut);
		expect(popOut.getAttribute('aria-checked')).toBe('true');
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

		expect(group.photos.map((photo) => photo.ownLayout)).toEqual([1, undefined]);
	});

	it('reads a pop out saved with 2 to a page as on, and turns it off', async () => {
		const { group } = show([{ id: 'a', src: '/a.webp', description: '', ownLayout: 2 }]);
		const popOut = screen.getByRole('switch', { name: 'Popout' });
		expect(popOut.getAttribute('aria-checked')).toBe('true');
		await fireEvent.click(popOut);
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

		expect(group.photos[0].ownLayout).toBeUndefined();
	});

	it('keeps Popout out of the ⋮', async () => {
		show();
		const more = await openMore();
		expect(within(more).queryByRole('option', { name: /Popout|Back with/ })).toBeNull();
	});

	it('gives All Pages and Popout a ? each, under the picture', async () => {
		show([PDF], 'p');
		const switches = document.querySelector('[data-editor-switches]') as HTMLElement;
		for (const name of ['All Pages', 'Popout']) {
			expect(within(switches).getByRole('switch', { name })).toBeTruthy();
			expect(screen.getByRole('button', { name: `What goes in ${name}?` })).toBeTruthy();
		}
	});

	it('crops to the whole picture again on Original', async () => {
		const { group } = show();
		await fireEvent.click(screen.getByRole('button', { name: '16:9' }));
		await fireEvent.click(screen.getByRole('button', { name: 'Original' }));
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

		expect(group.photos[0].edit).toEqual({ ratio: 'original' });
	});

	it('stacks a PDF’s pages in the picture with All pages on, the page on screen alone on the strip, and a tap on one under brings it on top', async () => {
		show([{ id: 'a', src: '/a.webp', description: '' }, PDF], 'p');
		const under = () =>
			screen
				.queryAllByRole('button', { name: /^Bring page/ })
				.map((page) => page.getAttribute('aria-label'));
		expect(screen.getByRole('button', { name: 'PDF page 1 of 3' })).toBeTruthy();
		expect(screen.queryByRole('group', { name: /PDF/ })).toBeNull();
		expect(under()).toEqual(['Bring page 3 on top', 'Bring page 2 on top']);

		await fireEvent.click(screen.getByRole('button', { name: 'Bring page 3 on top' }));
		expect(screen.getByRole('button', { name: 'PDF page 3 of 3' })).toBeTruthy();
		expect(under()).toEqual(['Bring page 2 on top', 'Bring page 1 on top']);
	});

	it('lays a PDF’s pages side by side on the strip with All pages off, steps through them, and changes that page only', async () => {
		const { group } = show([PDF, { id: 'a', src: '/a.webp', description: '' }], 'p');
		await fireEvent.click(screen.getByRole('switch', { name: 'All Pages' }));
		const strip = screen.getByRole('group', { name: 'PDF, 3 pages' });
		const onScreen = () =>
			within(strip)
				.getAllByRole('button')
				.find((page) => page.getAttribute('aria-current') === 'true')
				?.getAttribute('aria-label');
		expect(within(strip).getAllByRole('button')).toHaveLength(3);
		expect(onScreen()).toBe('PDF page 1');
		expect(screen.queryByRole('button', { name: /^Bring page/ })).toBeNull();

		await fireEvent.click(within(strip).getByRole('button', { name: 'PDF page 3' }));
		expect(onScreen()).toBe('PDF page 3');
		await fireEvent.click(within(strip).getByRole('button', { name: 'PDF page 1' }));
		await fireEvent.keyDown(window, { key: 'ArrowRight' });
		await waitFor(() => expect(onScreen()).toBe('PDF page 2'), { timeout: 3000 });
		await fireEvent.click(screen.getByRole('button', { name: 'Rotate' }));
		await fireEvent.click(screen.getByRole('button', { name: 'Save' }));

		const [saved] = group.photos;
		expect(saved.edit).toBeUndefined();
		expect(saved.pageEdits).toEqual({ '2': { turns: 1 } });
	});

	it('says where it is among the stage’s attachments right under the picture', async () => {
		show(undefined, 'b');
		expect(document.querySelector('[data-shown-at]')?.textContent?.trim()).toBe('2 of 2');
	});

	it('steps back and on with the arrows on each side of where it is, each off where there is none', async () => {
		show(undefined, 'a');
		const back = () => screen.getByRole('button', { name: 'Previous' }) as HTMLButtonElement;
		const on = () => screen.getByRole('button', { name: 'Next' }) as HTMLButtonElement;
		expect(back().disabled).toBe(true);
		expect(on().disabled).toBe(false);

		await fireEvent.click(on());
		await waitFor(
			() => expect(document.querySelector('[data-shown-at]')?.textContent?.trim()).toBe('2 of 2'),
			{ timeout: 3000 }
		);
		expect(on().disabled).toBe(true);
		expect(back().disabled).toBe(false);
	});

	it('names the attachment on screen for the address, so a copied link opens it again', async () => {
		const { look } = show(undefined, 'a');
		expect(look.editingId).toBe('a');
		await fireEvent.click(screen.getByRole('button', { name: 'Next' }));
		await waitFor(() => expect(look.editingId).toBe('b'), { timeout: 3000 });
	});

	it('draws the frame’s grid lines only while the frame is being dragged', async () => {
		show(undefined, 'a');
		const grid = () => document.querySelectorAll('[data-grid-line]').length;
		expect(grid()).toBe(0);
		const stage = document.querySelector('[data-stage]') as HTMLElement;
		const corner = document.querySelector('[data-handle="se"]') as HTMLElement;
		await fireEvent.pointerDown(corner, { pointerId: 1, clientX: 100, clientY: 100, button: 0 });
		await fireEvent.pointerMove(stage, { pointerId: 1, clientX: 80, clientY: 80 });
		expect(grid()).toBeGreaterThan(0);
		await fireEvent.pointerUp(stage, { pointerId: 1, clientX: 80, clientY: 80 });
		expect(grid()).toBe(0);
	});

	it('crops nothing when a finger only trembles on a grip, and follows once it clearly moves', async () => {
		show(undefined, 'a');
		const stage = document.querySelector('[data-stage]') as HTMLElement;
		const corner = () => document.querySelector('[data-handle="se"]') as HTMLElement;
		await fireEvent.pointerDown(corner(), { pointerId: 1, clientX: 100, clientY: 100, button: 0 });
		await fireEvent.pointerMove(stage, { pointerId: 1, clientX: 96, clientY: 97 });
		await fireEvent.pointerUp(stage, { pointerId: 1, clientX: 96, clientY: 97 });
		expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();

		await fireEvent.pointerDown(corner(), { pointerId: 2, clientX: 100, clientY: 100, button: 0 });
		await fireEvent.pointerMove(stage, { pointerId: 2, clientX: 70, clientY: 70 });
		await fireEvent.pointerUp(stage, { pointerId: 2, clientX: 70, clientY: 70 });
		expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
	});

	it('keeps Reset among the tools all the time, dimmed until something changes', async () => {
		show([{ id: 'a', src: '/a.webp', description: '' }], 'a');
		const reset = screen.getByRole('button', { name: 'Reset' }) as HTMLButtonElement;
		expect(reset.disabled).toBe(true);

		await fireEvent.click(screen.getByRole('button', { name: 'Rotate' }));
		expect((screen.getByRole('button', { name: 'Reset' }) as HTMLButtonElement).disabled).toBe(
			false
		);
	});

	it('keeps Open for a PDF in the ⋮, out of the tools', async () => {
		show([PDF], 'p');
		expect(screen.queryByRole('link', { name: /Open/ })).toBeNull();
		const more = await openMore();
		expect(within(more).getByRole('option', { name: /Open the PDF/ })).toBeTruthy();
	});
});
