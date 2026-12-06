// The rows state with the server's own work behind it (#497): the in-process Postgres with the real schema and
// policies, and the lists query's read and the save command's work handed in as `fetch` and `send`, as the app's
// layout hands in the remote functions. What is checked is what the copy holds, what reaches the server and when,
// what the User is told, and what another device then sees.
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { draftOf, draftPanel, type ClientType, type ProjectType } from '#lib/app/look/look.data.js';
import type { ActorType } from '#lib/app/server/db/claims.js';
import { readRows, saveBatch } from '#lib/app/server/rows.js';
import { createTestSignIn } from '#lib/app/server/testing.js';
import type { BatchType, SaveResultType } from './rows.schema';
import { RowsState } from './rows.state.svelte';

type TestType = Awaited<ReturnType<typeof createTestSignIn>>;

// A batch goes this long after the last change: the app waits about a second, a test a moment.
const DELAY = 5;

let test: TestType;
let tom: ActorType;

beforeEach(async () => {
	test = await createTestSignIn();
	tom = (await test.signIn('tom@tridentcubed.com')).actor;
});

// A device: the rows state as the app's layout makes and starts it, with what it sent, said and lost. `answers` are
// what the save command says in place of doing its work, one for each batch, until they run out.
async function open(actor: ActorType, answers: SaveResultType[] = []) {
	const sent: BatchType[] = [];
	const said: string[] = [];
	const lost: ProjectType[][] = [];
	const rows = new RowsState({
		send: async (batch) => {
			sent.push(structuredClone(batch));
			return answers.shift() ?? saveBatch(test.claims, actor, batch);
		},
		fetch: () => readRows(test.claims, actor),
		say: (message) => said.push(message),
		onlose: (projects) => lost.push(projects),
		delay: DELAY
	});
	rows.start(await readRows(test.claims, actor), actor);
	return { rows, sent, said, lost };
}

function customer(name: string) {
	return { ...(draftOf('customers') as ClientType), name, city: 'Rotterdam' };
}

// What shell-app.svelte does on every change to what saves, then the wait until the batch has come back.
async function save(device: Awaited<ReturnType<typeof open>>) {
	const before = device.sent.length;
	device.rows.sync.notice();
	await vi.waitFor(() => {
		expect(device.sent.length).toBeGreaterThan(before);
		expect(device.rows.sync.state).not.toBe('saving');
	});
}

describe('a new rows state', () => {
	it('starts with no projects, transports or facilities', () => {
		const rows = new RowsState();
		expect(rows.projects).toEqual([]);
		expect(rows.transports).toEqual([]);
		expect(rows.facilities).toEqual([]);
	});

	it('starts with the real organization, and no customers, team or places until the server sends them', () => {
		const rows = new RowsState();
		expect(rows.organization.name).toBe('Trident Cubed');
		expect(rows.members).toEqual([]);
		expect(rows.customers).toEqual([]);
		expect(rows.places).toEqual([]);
	});

	it('lets an Admin, the Super admin and a Manager edit the organization, not Team (#303)', () => {
		function isEditableAs(role: RowsState['role'], isSuperAdmin = false) {
			const rows = new RowsState();
			rows.role = role;
			rows.isSuperAdmin = isSuperAdmin;
			return rows.isOrganizationEditable;
		}

		expect(isEditableAs('admin')).toBe(true);
		expect(isEditableAs('manager')).toBe(true);
		expect(isEditableAs('team', true)).toBe(true);
		expect(isEditableAs('team')).toBe(false);
		expect(isEditableAs('')).toBe(false);
	});
});

describe('starting', () => {
	it('holds the lists and who is signed in, their own Team record among them', async () => {
		const { rows } = await open(tom);

		expect(rows.customers).toContain('KOGA');
		expect(rows.members.map((member) => member.name)).toContain('Tom');
		expect(rows.userId).toBe(tom.userId);
		expect(rows.me).toMatchObject({ name: 'Tom', email: 'tom@tridentcubed.com' });
	});

	it('says Saved and sends nothing: what it holds is what the server has', async () => {
		const device = await open(tom);

		device.rows.sync.notice();
		await new Promise((done) => setTimeout(done, DELAY * 4));

		expect(device.sent).toEqual([]);
		expect(device.rows.sync.state).toBe('saved');
		expect(device.rows.sync.isPending).toBe(false);
	});
});

describe('an edit', () => {
	it('goes to the server by itself a moment after it is made, and another device sees it', async () => {
		const mine = await open(tom);

		expect(mine.rows.add('customers', customer('Maersk'))).toBe(true);
		await save(mine);

		expect(mine.sent).toHaveLength(1);
		expect(
			mine.sent[0].changes.map(({ table, operation, values }) => [table, operation, values?.name])
		).toEqual([['customer', 'put', 'Maersk']]);
		expect(mine.rows.sync.state).toBe('saved');
		const theirs = await open(tom);
		expect(theirs.rows.customers).toContain('Maersk');
	});

	it('shows Not saved with the server’s reason when it is refused, and saves once the reason is gone', async () => {
		const refusal = { isSaved: false as const, reason: 'The server could not save it.' };
		const mine = await open(tom, [refusal]);

		mine.rows.add('customers', customer('Maersk'));
		await save(mine);

		expect(mine.rows.sync.state).toBe('failed');
		expect(mine.rows.sync.reason).toBe('The server could not save it.');
		expect(mine.rows.sync.isPending).toBe(true);

		const before = mine.sent.length;
		mine.rows.sync.retry();
		await vi.waitFor(() => expect(mine.rows.sync.state).toBe('saved'));

		expect(mine.sent.length).toBeGreaterThan(before);
		expect((await open(tom)).rows.customers).toContain('Maersk');
	});

	it('tells the User what it did, and when a name is already there', async () => {
		const { rows, said } = await open(tom);

		expect(rows.add('customers', customer('Maersk'))).toBe(true);
		expect(rows.add('customers', customer('maersk'))).toBe(false);

		expect(said).toEqual(['Maersk added to Customers', 'maersk is already there']);
	});
});

describe('a project', () => {
	function create(rows: RowsState, title: string) {
		const draft = draftPanel(rows.organization.name, rows.me?.name ?? '');
		draft.fields.find((field) => field.label === 'Title')!.value = title;
		return rows.createProject(draft);
	}

	it('is made in the copy with its panels, the signed-in person its Team Lead, and saved', async () => {
		const mine = await open(tom);

		const id = create(mine.rows, 'Kimberly discharge');

		expect(mine.rows.projects[0]).toMatchObject({
			id,
			title: 'Kimberly discharge',
			status: 'Draft'
		});
		expect(mine.rows.isLoaded(id)).toBe(true);
		expect(mine.rows.workspaces[id].map((panel) => panel.kind).slice(0, 4)).toEqual([
			'project',
			'transport',
			'items',
			'timelog'
		]);
		await save(mine);
		const theirs = await open(tom);
		expect(theirs.rows.projects.map((project) => project.title)).toContain('Kimberly discharge');
	});

	it('gone from the server leaves the lists, and the screen is handed it', async () => {
		const mine = await open(tom);
		const id = create(mine.rows, 'Kimberly discharge');
		await save(mine);
		const theirs = await open(tom);
		expect(theirs.rows.projects.map((project) => project.id)).toContain(id);

		expect(mine.rows.removeProject(id)).toBe(true);
		await save(mine);
		await theirs.rows.sync.refresh();

		expect(theirs.rows.projects.map((project) => project.id)).not.toContain(id);
		expect(theirs.lost.map((projects) => projects.map((project) => project.title))).toEqual([
			['Kimberly discharge']
		]);
		// The device that moved it to the Trash was told as it did, and is handed nothing.
		expect(mine.said).toContain('"Kimberly discharge" moved to Trash');
		expect(mine.lost).toEqual([]);
	});
});
