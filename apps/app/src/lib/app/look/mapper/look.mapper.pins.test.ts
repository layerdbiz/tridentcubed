// The save round trip for the menu's pins (#346): pinned and unpinned on the screens, through the mapper, the save
// command's work as an acting User, the in-process Postgres with the real schema and policies, and back. Each person
// has their own pins, newest on top.
import { beforeEach, describe, expect, it } from 'vite-plus/test';
import { type RowType, toChanges } from '#lib/app';
import type { ActorType } from '#lib/app/server/db/claims.js';
import { readRows, saveBatch } from '#lib/app/server/rows.js';
import { readActivity } from '#lib/app/server/activity.js';
import * as schema from '#lib/app/server/db/schema.js';
import { TRIDENT_CUBED } from '#lib/app/server/db/seed.js';
import { createTestSignIn } from '#lib/app/server/testing.js';
import { draftPanel } from '../look.data';
import { LookState } from '../look.state.svelte';
import { RowsState } from '#lib/app/rows/rows.state.svelte.js';
import { takeRows, toLookRows } from './look.mapper';
import { isPinnable, isPinned, pinnedOf, togglePin } from '#lib/app/menu/menu.pins.js';

type TestType = Awaited<ReturnType<typeof createTestSignIn>>;

let test: TestType;
let tom: ActorType;

beforeEach(async () => {
	test = await createTestSignIn();
	tom = (await test.signIn('tom@tridentcubed.com')).actor;
});

async function open(actor: ActorType) {
	const rows = new RowsState();
	const look = new LookState(rows);
	rows.userId = actor.userId;
	takeRows(rows, await readRows(test.claims, actor));
	return { look, rows, confirmed: toLookRows(rows) };
}

async function save(
	device: { look: LookState; rows: RowsState; confirmed: RowType[] },
	actor: ActorType
) {
	const changes = toChanges(device.confirmed, toLookRows(device.rows));
	const result = await saveBatch(test.claims, actor, { changes });
	if (result.isSaved) device.confirmed = toLookRows(device.rows);
	return { result, changes };
}

function names(rows: RowsState) {
	return pinnedOf(rows).map((item) => `${item.page}: ${item.name}`);
}

function pinRows(rows: RowsState) {
	return toLookRows(rows).filter((row) => row.table === 'pinned');
}

function minutesAgo(minutes: number) {
	return new Date(Date.now() - minutes * 60_000);
}

describe('the menu’s pins', () => {
	it('starts with nothing pinned', async () => {
		const { rows } = await open(tom);

		expect(rows.pins).toEqual([]);
		expect(pinnedOf(rows)).toEqual([]);
	});

	it('pins a project and records from any page, newest on top, and loads them back the same', async () => {
		const mine = await open(tom);
		const transport = mine.rows.transports[0].name;
		const member = mine.rows.members[0].name;
		const draft = draftPanel(mine.rows.organization.name, '');
		draft.fields.find((field) => field.label === 'Title')!.value = 'Kimberly discharge';
		mine.look.create(draft);
		const projectId = mine.look.projectId;

		togglePin(mine.rows, 'transport', transport, minutesAgo(3));
		togglePin(mine.rows, 'projects', projectId, minutesAgo(2));
		togglePin(mine.rows, 'team', member, minutesAgo(1));

		expect(names(mine.rows)).toEqual([
			`team: ${member}`,
			'projects: Kimberly discharge',
			`transport: ${transport}`
		]);
		expect(isPinned(mine.rows, 'projects', projectId)).toBe(true);
		expect(isPinned(mine.rows, 'transport', transport)).toBe(true);

		const { result } = await save(mine, tom);
		// A new project's J count comes back with it.
		expect(result).toMatchObject({ isSaved: true });

		const again = await open(tom);
		expect(names(again.rows)).toEqual(names(mine.rows));
		expect(pinnedOf(again.rows)[1]).toMatchObject({ page: 'projects', id: projectId });
		expect(pinRows(again.rows)).toEqual(pinRows(mine.rows));
		expect(toChanges(again.confirmed, toLookRows(again.rows))).toEqual([]);
	});

	it('unpins from the same menu, and an unpinned one stays gone after a reload', async () => {
		const mine = await open(tom);
		const transport = mine.rows.transports[0].name;
		togglePin(mine.rows, 'transport', transport);
		await save(mine, tom);

		togglePin(mine.rows, 'transport', transport);
		expect(isPinned(mine.rows, 'transport', transport)).toBe(false);
		const { result, changes } = await save(mine, tom);

		expect(result).toEqual({ isSaved: true });
		expect(changes).toMatchObject([{ table: 'pinned', operation: 'delete' }]);
		expect((await open(tom)).rows.pins).toEqual([]);
	});

	it('shows a thing pinned on two devices once, and one Unpin takes both pins away', async () => {
		const phone = await open(tom);
		const desktop = await open(tom);
		const transport = phone.rows.transports[0].name;
		togglePin(phone.rows, 'transport', transport, minutesAgo(2));
		togglePin(desktop.rows, 'transport', transport, minutesAgo(1));
		await save(phone, tom);
		await save(desktop, tom);

		const again = await open(tom);
		expect(names(again.rows)).toEqual([`transport: ${transport}`]);

		togglePin(again.rows, 'transport', transport);
		expect(isPinned(again.rows, 'transport', transport)).toBe(false);
		await save(again, tom);
		expect((await open(tom)).rows.pins).toEqual([]);
	});

	it('keeps each person’s pins their own', async () => {
		const mine = await open(tom);
		togglePin(mine.rows, 'transport', mine.rows.transports[0].name);
		await save(mine, tom);

		const mia = (await test.signIn('mia@tridentcubed.com')).actor;
		const theirs = await open(mia);

		expect(theirs.rows.pins).toEqual([]);
		const [row] = await test.db.select().from(schema.pinned);
		expect(row.userId).toBe(tom.userId);
	});

	it('keeps a pin through a rename, and leaves out one whose record went to the Trash', async () => {
		const mine = await open(tom);
		const [first, second] = mine.rows.transports.map((transport) => transport.name);
		togglePin(mine.rows, 'transport', first);
		togglePin(mine.rows, 'transport', second);
		await save(mine, tom);

		mine.rows.rename('transport', first, 'Renamed Vessel');
		mine.rows.removeRecord('transport', second);
		await save(mine, tom);

		const again = await open(tom);
		expect(names(again.rows)).toEqual(['transport: Renamed Vessel']);
		expect(again.rows.pins).toHaveLength(2);
	});

	it('cannot pin what has not been saved yet', async () => {
		const { rows } = await open(tom);

		expect(isPinnable(rows, 'customers', 'Nobody by this name')).toBe(false);
		togglePin(rows, 'customers', 'Nobody by this name');
		expect(rows.pins).toEqual([]);
	});

	it('leaves pins out of an Admin’s Activity', async () => {
		const mine = await open(tom);
		togglePin(mine.rows, 'transport', mine.rows.transports[0].name);
		await save(mine, tom);

		await test.db
			.insert(schema.accessGrant)
			.values({ email: 'ada@tridentcubed.com', organizationId: TRIDENT_CUBED.id, role: 'admin' });
		const admin = (await test.signIn('ada@tridentcubed.com')).actor;
		const activity = await readActivity(test.claims, admin);

		expect(JSON.stringify(activity)).not.toContain('"pinned"');
	});
});
