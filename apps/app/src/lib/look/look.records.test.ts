import { describe, expect, it } from 'vite-plus/test';
import { createPanels, groupOf, type ProjectType } from './look.data';
import { RowsState } from '#lib/rows/rows.state.svelte.js';
import { customerOf, locationOf, photosOf, projectPhotosOf, type RecordType } from './look.records';

// Each test names a customer of its own: an edited customer is also kept in the pack every LookState reads.
describe('locationOf', () => {
	it("is the customer's own location, and follows an edit to it", () => {
		const rows = new RowsState();
		rows.setCustomer('Gulf Projects', { city: 'Houston, TX' });

		expect(locationOf(customerOf(rows, 'Gulf Projects'))).toBe('Houston, TX, USA');

		rows.setCustomer('Gulf Projects', { city: 'Katy, TX' });

		expect(locationOf(customerOf(rows, 'Gulf Projects'))).toBe('Katy, TX, USA');
	});

	it('is only the city, state and country of a whole address, never its street (#320)', () => {
		const rows = new RowsState();
		rows.setCustomer('Bay Forwarding', { city: '1 Main St, Houston, TX 77002, United States' });

		expect(locationOf(customerOf(rows, 'Bay Forwarding'))).toBe('Houston, TX, USA');
	});

	it('is nothing for a customer with neither, and for no customer at all', () => {
		const rows = new RowsState();
		rows.setCustomer('Coast Cargo', { city: ' ' });

		expect(locationOf(customerOf(rows, 'Coast Cargo'))).toBe('');
		expect(locationOf(customerOf(rows, ''))).toBe('');
	});
});

// The photos the sliders on a project's page and card show (#250; Justin, 2026-11-20: "it's only showing 10
// photos, but I know for a fact that I have uploaded 31").
describe('projectPhotosOf', () => {
	const project = { id: 'p1', title: 'MSC Susanna', team: [], stops: [] } as unknown as ProjectType;

	// A project whose photo panels, all switched on, each hold stages of `sizes` photos, numbered in order across
	// the project.
	function open(sizes: number[]) {
		const rows = new RowsState();
		const panels = createPanels(project);
		let number = 0;
		for (const panel of panels.filter((item) => item.kind === 'photos')) {
			panel.isEnabled = true;
			panel.groups = sizes.map((size) => ({
				...groupOf('Stage'),
				photos: Array.from({ length: size }, () => {
					number += 1;
					return { id: `photo-${number}`, src: `/files/${number}`, description: '' };
				})
			}));
		}
		rows.workspaces[project.id] = panels;
		return { rows, panels, total: number };
	}

	it('is every photo, however many, in the order the panels and stages hold them', () => {
		const { total, rows } = open([6, 6, 6, 6, 6, 6]);

		const photos = projectPhotosOf(rows, project);

		expect(total).toBeGreaterThan(36);
		expect(photos).toHaveLength(total);
		expect(photos.map((photo) => photo.id)).toEqual(
			Array.from({ length: total }, (_, index) => `photo-${index + 1}`)
		);
	});

	it('leaves out the photos of a switched-off panel', () => {
		const { panels, total, rows } = open([6, 6]);
		const off = panels.find((panel) => panel.kind === 'photos')!;
		off.isEnabled = false;

		expect(projectPhotosOf(rows, project)).toHaveLength(total - 12);
	});

	it('is nothing for a project that has not opened yet', () => {
		expect(projectPhotosOf(new RowsState(), project)).toEqual([]);
	});
});

// The picture at the top of a record's Page (#483): a big one (2 to 3 MB) as the lighter copy SvelteKit's image tool
// makes of it, a light one as the file the Website serves.
describe('photosOf', () => {
	function createRecord(page: RecordType['page'], kind: string, photo?: string) {
		const labels = page === 'transport' ? [] : [kind];
		const sub = page === 'transport' ? kind : '';
		return { page, key: kind, labels, sub, photo } as unknown as RecordType;
	}

	const BIG = [
		createRecord('transport', 'Vessel'),
		createRecord('transport', 'Barge'),
		createRecord('transport', 'Trailer'),
		createRecord('customers', 'Carrier'),
		createRecord('customers', 'Freight Forwarder'),
		createRecord('customers', 'Insurer')
	];

	it('shows each big picture as a lighter copy of its own, never the big file', () => {
		const covers = BIG.map((record) => photosOf(record));

		for (const cover of covers) {
			expect(cover).toHaveLength(1);
			expect(cover[0]).toBeTruthy();
			expect(cover[0]).not.toMatch(/^\/services\//);
		}
		expect(new Set(covers.flat()).size).toBe(BIG.length);
	});

	it('shows a light picture as the file the Website serves', () => {
		expect(photosOf(createRecord('transport', 'Truck'))).toEqual(['/services/road-transport.webp']);
		expect(photosOf(createRecord('facilities', 'Port'))).toEqual([
			'/services/terminal-surveys.webp'
		]);
	});

	it("puts the record's own picture first, and has none for a kind without one", () => {
		const own = photosOf(createRecord('transport', 'Truck', '/files/1'));

		expect(own).toEqual(['/files/1', '/services/road-transport.webp']);
		expect(photosOf(createRecord('transport', 'Train'))).toEqual([]);
	});
});
