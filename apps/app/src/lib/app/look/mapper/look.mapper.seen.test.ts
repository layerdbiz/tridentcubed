// The save round trip for what each person has seen (#403): a Notifications line tapped, and the Activity Log's last
// opening, through the mapper, the save command's work as an acting User, the in-process Postgres with the real schema
// and policies, and back. Each person has their own, on every device. Every email here is made up.
import { beforeEach, describe, expect, it } from 'vite-plus/test';
import { type RowType, toChanges } from '#lib/app';
import type { ActorType } from '#lib/app/server/db/claims.js';
import { readRows, saveBatch } from '#lib/app/server/rows.js';
import { readActivity } from '#lib/app/server/activity.js';
import * as schema from '#lib/app/server/db/schema.js';
import { TRIDENT_CUBED } from '#lib/app/server/db/seed.js';
import { createTestSignIn } from '#lib/app/server/testing.js';
import { LookState } from '../look.state.svelte';
import { RowsState } from '#lib/app/rows/rows.state.svelte.js';
import { takeRows, toLookRows } from './look.mapper';
import { LOG_LINE, NEW_DAYS, logSeenAt, markLogSeen, markSeen, unseenOf } from '../look.seen';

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

function ago(days: number, now = Date.now()) {
	return new Date(now - days * 86_400_000);
}

const LINES = [
	{ id: 'a', at: ago(0.1).toISOString() },
	{ id: 'b', at: ago(2).toISOString() },
	{ id: 'c', at: ago(NEW_DAYS + 1).toISOString() }
];

describe('what each person has seen', () => {
	it('keeps a tapped line seen on every device, and counts only the newer ones never tapped', async () => {
		const phone = await open(tom);
		expect([...unseenOf(phone.rows, LINES)]).toEqual(['a', 'b']);

		markSeen(phone.rows, ['b']);
		const { result } = await save(phone, tom);
		expect(result).toMatchObject({ isSaved: true });

		const desktop = await open(tom);
		expect([...unseenOf(desktop.rows, LINES)]).toEqual(['a']);
		expect(toChanges(desktop.confirmed, toLookRows(desktop.rows))).toEqual([]);

		// Seen again, it adds nothing.
		markSeen(desktop.rows, ['b']);
		expect(toChanges(desktop.confirmed, toLookRows(desktop.rows))).toEqual([]);
	});

	it('lets marks older than the days a line stays new go', async () => {
		const mine = await open(tom);
		markSeen(mine.rows, ['old'], ago(NEW_DAYS + 2));
		markLogSeen(mine.rows, ago(NEW_DAYS + 2));
		await save(mine, tom);

		markSeen(mine.rows, ['new']);
		const { changes } = await save(mine, tom);

		expect(changes.map((change) => change.operation).toSorted()).toEqual(['delete', 'put']);
		const again = await open(tom);
		expect(again.rows.seen.map((each) => each.line).toSorted()).toEqual([LOG_LINE, 'new']);
	});

	it('moves the Activity Log’s one mark on each time it opens', async () => {
		const mine = await open(tom);
		expect(logSeenAt(mine.rows)).toBeUndefined();

		const first = ago(1);
		markLogSeen(mine.rows, first);
		await save(mine, tom);
		const later = new Date();
		markLogSeen(mine.rows, later);
		const { changes } = await save(mine, tom);

		expect(changes).toMatchObject([{ table: 'seen', operation: 'put' }]);
		const again = await open(tom);
		expect(logSeenAt(again.rows)).toBe(later.toISOString());
		expect(again.rows.seen).toHaveLength(1);
	});

	it('keeps each person’s marks their own, and out of the Activity', async () => {
		const mine = await open(tom);
		markSeen(mine.rows, ['a']);
		await save(mine, tom);

		const mia = (await test.signIn('mia@tridentcubed.com')).actor;
		expect((await open(mia)).rows.seen).toEqual([]);
		const [row] = await test.db.select().from(schema.seen);
		expect(row.userId).toBe(tom.userId);

		await test.db
			.insert(schema.accessGrant)
			.values({ email: 'ana@tridentcubed.com', organizationId: TRIDENT_CUBED.id, role: 'admin' });
		const ana = (await test.signIn('ana@tridentcubed.com')).actor;
		const activity = await readActivity(test.claims, ana);
		expect(activity.isAllowed && activity.events.some((event) => 'table' in event)).toBe(false);
	});
});
