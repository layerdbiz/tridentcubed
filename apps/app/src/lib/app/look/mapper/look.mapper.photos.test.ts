// The save round trip for a photo panel's attachments: a photo's place set by hand in the editor's Details (#593)
// goes through the mapper, the save command's work as an acting User, the in-process Postgres with the real schema
// and policies and a project's own query, and comes back the same on another member's device. A photo with no
// place set keeps none. The helpers are look.mapper.trip.test.ts's.
import { beforeEach, describe, expect, it } from 'vite-plus/test';
import { type RowType, toChanges, toMerged, toRead } from '#lib/app';
import type { ActorType } from '#lib/app/server/db/claims.js';
import { readProject, readRows, saveBatch } from '#lib/app/server/rows.js';
import { createTestSignIn } from '#lib/app/server/testing.js';
import { draftPanel, type PanelType } from '../look.data';
import { LookState } from '../look.state.svelte';
import { RowsState } from '#lib/app/rows/rows.state.svelte.js';
import { isOfProject, takeProject, takeReads, takeRows, toLookRows } from './look.mapper';

type DeviceType = { look: LookState; state: RowsState; confirmed: RowType[]; actor: ActorType };

let test: Awaited<ReturnType<typeof createTestSignIn>>;
let tom: ActorType;
let mia: ActorType;

beforeEach(async () => {
	test = await createTestSignIn();
	tom = (await test.signIn('tom@tridentcubed.com')).actor;
	mia = (await test.signIn('mia@tridentcubed.com')).actor;
});

async function open(actor: ActorType): Promise<DeviceType> {
	const state = new RowsState();
	const look = new LookState(state);
	state.userId = actor.userId;
	state.role = actor.role ?? '';
	takeRows(state, await readRows(test.claims, actor));
	return { look, state, confirmed: toLookRows(state), actor };
}

async function openProject(device: DeviceType, id: string) {
	const found = await readProject(test.claims, device.actor, id);
	if (!found.isFound) throw new Error(found.reason);
	const rows = [found.project, ...found.rows];
	takeProject(device.state, id, rows);
	device.confirmed = toMerged(device.confirmed, rows, isOfProject(id));
	device.look.open(id, 'edit');
}

async function save(device: DeviceType) {
	const changes = toChanges(device.confirmed, toLookRows(device.state));
	const result = await saveBatch(test.claims, device.actor, { changes });
	if (result.isSaved) {
		device.confirmed = toRead(toLookRows(device.state), result.reads ?? []);
		if (result.reads) takeReads(device.state, result.reads);
	}
	return result;
}

function create(device: DeviceType) {
	const draft = draftPanel(device.state.organization.name, device.state.me?.name ?? '');
	const field = draft.fields.find((item) => item.label === 'Title');
	if (field) field.value = 'BBC Kimberly';
	device.look.create(draft);
	return device.look.projectId;
}

function photosOf(device: DeviceType, id: string) {
	const panel = device.state.workspaces[id].find((each) => each.kind === 'photos') as PanelType;
	return panel.groups[0].photos;
}

describe('a photo’s place', () => {
	it('set by hand is kept on its row, and another member sees it where it was set', async () => {
		const mine = await open(tom);
		const id = create(mine);
		const placed = {
			id: crypto.randomUUID(),
			src: `/files/${crypto.randomUUID()}`,
			description: 'Coil on the quay',
			place: { latitude: 29.730914, longitude: -95.27511 }
		};
		const unplaced = {
			id: crypto.randomUUID(),
			src: `/files/${crypto.randomUUID()}`,
			description: ''
		};
		photosOf(mine, id).push(placed, unplaced);

		expect((await save(mine)).isSaved).toBe(true);
		const theirs = await open(mia);
		await openProject(theirs, id);

		expect(photosOf(theirs, id).map((photo) => [photo.id, photo.place])).toEqual([
			[placed.id, { latitude: 29.730914, longitude: -95.27511 }],
			[unplaced.id, undefined]
		]);
		expect(toChanges(theirs.confirmed, toLookRows(theirs.state))).toEqual([]);
	});
});
