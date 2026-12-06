// The server half of saving (ADR 0005 and its 2026-11-12 amendment; spec #179; #183). `saveBatch` is what the one
// save command does with a batch of row changes; `readRows` is what the queries load. Both read the row registry
// (`#lib/app/rows/rows.schema.ts`), so a new table needs its Drizzle table in `DRIZZLE_TABLES` below and nothing else here.
//
// A batch, in one transaction through the claims helper, all or nothing: for each change, a change id already in the
// change record is done and skipped; otherwise its columns are checked against the registry, the one permission check
// is asked with the row as it is now, a name is checked against its page, and the change is applied with the times
// set by the server and written to the change record (who, when, table, row, what, before, after). The first refusal
// rolls everything back and comes back as a plain reason, with the change it refused, so the device holds back only
// that one and sends the rest again (story 36).
//
// Projects (#186) add the rules a project's rows need: every row inside a project names it (`projectId`), so the
// permission check is handed the project's status (the freeze), a change inside it moves its updated time, and
// deleting it sends its rows to the Trash with it. The server sets who made a project and its J count (unless one
// was typed, #217), remembers its status before Sent, and moves a Draft to In Progress once its Project panel is complete.
import { and, asc, eq, inArray, isNull, max, ne, sql } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import {
	checkValues,
	type BatchType,
	type RowChangeType,
	type RowType,
	type SavedRowType,
	type SaveResultType,
	TABLE_NAMES,
	TABLES as SPECS,
	type TableNameType,
	type TableSpecType,
	readsOf
} from '#lib/app/rows/rows.schema.js';
import type { ActorType, ClaimsType, TransactionType } from './db/claims';
import {
	change as changes,
	contact,
	customer,
	disclaimerPoint,
	facility,
	helpText,
	member,
	organization,
	organizationDetails,
	panel,
	personnelCompany,
	personnelPerson,
	pinned,
	place,
	seen,
	project,
	projectTeam,
	team,
	transport,
	stop,
	item,
	itemAttachment,
	timeLogDay,
	timeLogEntry,
	translation,
	user as users
} from './db/schema';
import { photo, photoGroup } from './db/photo.schema';
import { checkPermission, isFrozen, type ChangeType } from './permission';

function toBatchState(): BatchStateType {
	return { statusAtStart: new Map(), touched: new Set(), statusSet: new Set(), reads: [] };
}

/** The Drizzle table of each registry entry. */
export const DRIZZLE_TABLES: Record<TableNameType, PgTable> = {
	customer,
	contact,
	team,
	// #184
	transport,
	facility,
	place,
	organization,
	organization_details: organizationDetails,
	disclaimer_point: disclaimerPoint,
	// #299
	help_text: helpText,
	// #186
	project,
	project_team: projectTeam,
	personnel_company: personnelCompany,
	personnel_person: personnelPerson,
	// #360
	translation,
	panel,
	// #189
	photo_group: photoGroup,
	photo,
	// #188
	stop,
	item,
	item_attachment: itemAttachment,
	time_log_day: timeLogDay,
	time_log_entry: timeLogEntry,
	// #346
	pinned,
	// #403
	seen
};

// What one batch learns as it goes: each project's status before the batch began, the projects it changed and
// those whose status it set, and the server-set columns of the rows it put.
type BatchStateType = {
	statusAtStart: Map<string, string>;
	touched: Set<string>;
	statusSet: Set<string>;
	reads: RowType[];
};

type StoredRowType = Record<string, unknown> & {
	id: string;
	organizationId: string;
	createdAt: Date;
	updatedAt: Date;
	deletedAt: Date | null;
};

class Refusal extends Error {}

function columnOf(table: TableNameType, column: string) {
	return (DRIZZLE_TABLES[table] as unknown as Record<string, PgColumn>)[column];
}

/** The tables whose rows sit inside a project (they carry `projectId`), the project itself left out. */
const INSIDE_PROJECT = TABLE_NAMES.filter(
	(table) => table !== 'project' && columnOf(table, 'projectId')
);

function toSaved(table: TableNameType, row: StoredRowType): SavedRowType {
	return {
		table,
		id: row.id,
		values: Object.fromEntries(
			readsOf(table).map((column) => {
				const value = row[column];
				return [column, value instanceof Date ? value.toISOString() : value];
			})
		),
		createdAt: row.createdAt.toISOString(),
		updatedAt: row.updatedAt.toISOString(),
		deletedAt: row.deletedAt?.toISOString() ?? null
	};
}

async function findRow(tx: TransactionType, table: TableNameType, id: string) {
	const [row] = await tx
		.select()
		.from(DRIZZLE_TABLES[table])
		.where(eq(columnOf(table, 'id'), id));
	return row as StoredRowType | undefined;
}

async function isDone(tx: TransactionType, changeId: string) {
	const [done] = await tx.select({ id: changes.id }).from(changes).where(eq(changes.id, changeId));
	return Boolean(done);
}

// The project a row belongs to (for the project table, itself), for the freeze of a Sent, Complete or Archived
// project. A batch that changes a project's status and its contents together is judged by whichever of the
// statuses (before the batch, now, or the one the project's own put sets) is not frozen, so marking Sent right after
// an edit, Unsend with the percent the device works out, or editing right after Unsend, saves as one batch.
async function findProject(
	tx: TransactionType,
	batch: BatchStateType,
	table: TableNameType,
	row: Record<string, unknown>
): Promise<ChangeType['project']> {
	const id = table === 'project' ? row.id : row.projectId;
	if (typeof id !== 'string') return undefined;
	const [found] = await tx
		.select({ status: project.status, createdBy: project.createdBy, deletedAt: project.deletedAt })
		.from(project)
		.where(eq(project.id, id));
	if (!found) return undefined;
	if (!batch.statusAtStart.has(id)) batch.statusAtStart.set(id, found.status);
	const before = batch.statusAtStart.get(id) ?? found.status;
	// A put of the project itself that unfreezes it (Unsend) is judged by the status it sets, with what it carries.
	const next = table === 'project' && typeof row.status === 'string' ? row.status : found.status;
	const status = [found.status, before, next].find((each) => !isFrozen(each)) ?? found.status;
	return { status, createdBy: found.createdBy, isDeleted: Boolean(found.deletedAt) };
}

// A project's J count: the next of its customer's jobs on its day, the Trash included, so a number once given is
// never given again when another project is deleted. Two devices adding a job for one customer and day at once wait
// for each other.
async function toJob(tx: TransactionType, id: string, customerId: unknown, day: unknown) {
	const customerKey = typeof customerId === 'string' ? customerId : null;
	const dayKey = typeof day === 'string' ? day : '';
	await tx.execute(
		sql`select pg_advisory_xact_lock(hashtext(${`job/${customerKey ?? ''}/${dayKey}`}))`
	);
	const [found] = await tx
		.select({ last: max(project.job) })
		.from(project)
		.where(
			and(
				customerKey ? eq(project.customerId, customerKey) : isNull(project.customerId),
				eq(project.day, dayKey),
				ne(project.id, id)
			)
		);
	return (found?.last ?? 0) + 1;
}

// The columns of a project the server sets, for a put of it: who made a new one, the status it had before it was
// marked Sent, and its J count when the put sets none: the next one when the project is new, when its customer or
// day change, or when its J count was cleared. A J count the put sets (#217: typed in the Project panel) is kept.
async function toProjectValues(
	tx: TransactionType,
	actor: ActorType,
	id: string,
	row: StoredRowType | undefined,
	values: Record<string, unknown>
) {
	const set: Record<string, unknown> = {};
	if (!row) set.createdBy = actor.userId;
	const isMoved =
		!row ||
		('customerId' in values && values.customerId !== row.customerId) ||
		('day' in values && values.day !== row.day);
	const isTyped = typeof values.job === 'number';
	if (!isTyped && (isMoved || 'job' in values)) {
		const next = { ...row, ...values };
		set.job = await toJob(tx, id, next.customerId, next.day);
	}
	if ('status' in values && values.status !== row?.status) {
		const before = String(row?.status ?? 'Draft');
		set.statusBeforeSent = values.status === 'Sent' ? before : '';
	}
	return set;
}

// A Draft becomes In Progress once its Project panel is complete (the glossary's Status; Justin, 2026-11-10): a
// title, subtitle, project type, customer, Team Lead and someone assigned. A batch that set the status by hand keeps
// what it set.
async function advanceDrafts(tx: TransactionType, actor: ActorType, batch: BatchStateType) {
	for (const id of batch.touched) {
		if (batch.statusSet.has(id)) continue;
		const [found] = await tx.select().from(project).where(eq(project.id, id));
		if (!found || found.deletedAt || found.status !== 'Draft') continue;
		const isFilled = [found.title, found.subtitle, found.projectType].every((text) => text.trim());
		if (!isFilled || !found.customerId || !found.teamLeadId) continue;
		const [assigned] = await tx
			.select({ id: projectTeam.id })
			.from(projectTeam)
			.where(and(eq(projectTeam.projectId, id), isNull(projectTeam.deletedAt)));
		if (!assigned) continue;
		const [after] = await tx
			.update(project)
			.set({ status: 'In Progress', statusBeforeSent: '', updatedAt: sql`now()` })
			.where(eq(project.id, id))
			.returning();
		await tx.insert(changes).values({
			id: crypto.randomUUID(),
			organizationId: actor.organizationId ?? '',
			userId: actor.userId,
			tableName: 'project',
			rowId: id,
			operation: 'put',
			before: found,
			after
		});
	}
}

// A project in the Trash takes its rows with it.
async function trashInside(tx: TransactionType, projectId: string) {
	for (const table of INSIDE_PROJECT)
		await tx
			.update(DRIZZLE_TABLES[table])
			.set({ deletedAt: sql`now()`, updatedAt: sql`now()` } as never)
			.where(
				and(eq(columnOf(table, 'projectId'), projectId), isNull(columnOf(table, 'deletedAt')))
			);
}

// The server-set columns of a put row, when one changed, for the device to take in.
function toReads(table: TableNameType, before: StoredRowType | undefined, after: StoredRowType) {
	const spec: TableSpecType = SPECS[table];
	const { values } = toSaved(table, after);
	const old = before ? toSaved(table, before).values : {};
	const isChanged = (spec.reads ?? []).some(
		(column) => (old[column] ?? null) !== (values[column] ?? null)
	);
	return isChanged ? values : undefined;
}

// A name already on the page, outside the Trash and whatever its capitals, is refused before the database's own
// unique index would refuse it, so the reason can name it.
async function checkName(tx: TransactionType, table: TableNameType, id: string, name: unknown) {
	if (!('isNamed' in SPECS[table]) || typeof name !== 'string') return;
	const [taken] = await tx
		.select({ id: columnOf(table, 'id') })
		.from(DRIZZLE_TABLES[table])
		.where(
			and(
				sql`lower(${columnOf(table, 'name')}) = lower(${name})`,
				isNull(columnOf(table, 'deletedAt')),
				ne(columnOf(table, 'id'), id)
			)
		);
	if (taken) throw new Refusal(`${name.trim()} is already there.`);
}

// What the one permission check needs to keep the organization's Admins (#185): for a Team record a User has
// signed in as, whether it is the Super admin's and how many Admins there are now. A record nobody has signed in as
// is nobody's membership, so demoting it never leaves the organization without an Admin.
async function readAdmins(
	tx: TransactionType,
	actor: ActorType,
	table: TableNameType,
	row: StoredRowType | undefined
): Promise<Pick<ChangeType, 'isSuperAdmin' | 'adminCount'>> {
	if (table !== 'team' || !row) return {};
	const userId = row.userId as string | null;
	if (!userId) return { isSuperAdmin: false, adminCount: Number.POSITIVE_INFINITY };
	const [owner] = await tx
		.select({ isSuperAdmin: users.isSuperAdmin })
		.from(users)
		.where(eq(users.id, userId));
	const admins = await tx
		.select({ id: member.id })
		.from(member)
		.where(and(eq(member.organizationId, actor.organizationId ?? ''), eq(member.role, 'admin')));
	return { isSuperAdmin: owner?.isSuperAdmin ?? false, adminCount: admins.length };
}

// A Team record's role is its User's membership's role (#185): changing one changes the other.
async function moveMembership(
	tx: TransactionType,
	actor: ActorType,
	table: TableNameType,
	row: StoredRowType | undefined,
	values: Record<string, unknown>
) {
	if (table !== 'team' || !row?.userId || !('role' in values)) return;
	await tx
		.update(member)
		.set({ role: values.role as 'admin' | 'manager' | 'team' })
		.where(
			and(
				eq(member.organizationId, actor.organizationId ?? ''),
				eq(member.userId, row.userId as string)
			)
		);
}

async function applyChange(
	tx: TransactionType,
	actor: ActorType,
	batch: BatchStateType,
	change: RowChangeType
) {
	if (await isDone(tx, change.changeId)) return;
	const { table, id, operation } = change;
	let values = change.values ?? {};
	if (operation === 'put') {
		const invalid = checkValues(table, values);
		if (invalid) throw new Refusal(`That change does not fit: ${invalid}`);
	}
	const row = await findRow(tx, table, id);
	if (operation === 'delete' && (!row || row.deletedAt)) return;

	const inside = await findProject(tx, batch, table, { ...row, ...values, id });
	// A frozen project keeps its percent: a status change between Sent, Complete and Archived may carry the
	// device's percent, out of date or not, and it is set aside rather than refusing the status change.
	if (table === 'project' && 'status' in values && isFrozen(inside?.status ?? '')) {
		const { progress: _kept, ...rest } = values;
		values = rest;
	}
	const verdict = checkPermission(actor, {
		table,
		operation,
		columns: Object.keys(values),
		values: operation === 'put' ? { ...values, organizationId: actor.organizationId } : undefined,
		row,
		project: inside,
		...(await readAdmins(tx, actor, table, row))
	});
	if (!verdict.isAllowed) throw new Refusal(verdict.reason);
	const projectId = table === 'project' ? id : (values.projectId ?? row?.projectId);
	if (typeof projectId === 'string') batch.touched.add(projectId);
	if (table === 'project' && 'status' in values) batch.statusSet.add(id);
	const server =
		table === 'project' && operation === 'put'
			? await toProjectValues(tx, actor, id, row, values)
			: (table === 'pinned' || table === 'seen') && operation === 'put' && !row
				? { userId: actor.userId }
				: {};

	const target = DRIZZLE_TABLES[table];
	const where = eq(columnOf(table, 'id'), id);
	let after: unknown;
	if (operation === 'delete') {
		[after] = await tx
			.update(target)
			.set({ deletedAt: sql`now()`, updatedAt: sql`now()` } as never)
			.where(where)
			.returning();
		if (table === 'project') await trashInside(tx, id);
	} else {
		if ('name' in values) await checkName(tx, table, id, values.name);
		[after] = row
			? await tx
					.update(target)
					.set({ ...values, ...server, updatedAt: sql`now()` } as never)
					.where(where)
					.returning()
			: await tx
					.insert(target)
					.values({ ...values, ...server, id, organizationId: actor.organizationId } as never)
					.returning();
		await moveMembership(tx, actor, table, row, values);
		const reads = toReads(table, row, after as StoredRowType);
		if (reads) batch.reads.push({ table, id, values: reads });
	}
	// A change inside a project is a change to the project.
	if (table !== 'project' && typeof projectId === 'string')
		await tx
			.update(project)
			.set({ updatedAt: sql`now()` })
			.where(eq(project.id, projectId));
	await tx.insert(changes).values({
		id: change.changeId,
		organizationId: actor.organizationId ?? '',
		userId: actor.userId,
		tableName: table,
		rowId: id,
		operation,
		before: row ?? null,
		after: after ?? null
	});
}

function toReason(error: unknown) {
	if (error instanceof Refusal) return error.message;
	const cause = (error as { cause?: { code?: string } }).cause ?? error;
	const code = (cause as { code?: string }).code;
	if (code === '23505') return 'That name is already there.';
	if (code === '23503') return 'Something that change points at is not saved.';
	if (code === '42501') return 'That belongs to another organization.';
	return undefined;
}

/** The save command's work: the batch applied as `actor`, all of it or none of it. */
export async function saveBatch(
	claims: ClaimsType,
	actor: ActorType,
	batch: BatchType
): Promise<SaveResultType> {
	if (!actor.organizationId) {
		return { isSaved: false, reason: 'You are waiting for access. Nothing was saved.' };
	}
	const rank = (table: TableNameType) => TABLE_NAMES.indexOf(table);
	const puts = batch.changes
		.filter((change) => change.operation === 'put')
		.sort((a, b) => rank(a.table) - rank(b.table));
	// Deletes go parents first: a deleted project takes its rows to the Trash, so theirs are already done.
	const deletes = batch.changes
		.filter((change) => change.operation === 'delete')
		.sort((a, b) => rank(a.table) - rank(b.table));
	const state = toBatchState();
	// The change being applied when the batch was refused: the device holds back that one and sends the rest again.
	let applying: RowChangeType | undefined;
	try {
		await claims.run(actor, async (tx) => {
			for (const change of [...puts, ...deletes]) {
				applying = change;
				await applyChange(tx, actor, state, change);
			}
			applying = undefined;
			await advanceDrafts(tx, actor, state);
		});
		return state.reads.length > 0 ? { isSaved: true, reads: state.reads } : { isSaved: true };
	} catch (error) {
		const reason = toReason(error);
		if (!reason) throw error;
		return applying
			? { isSaved: false, reason, refused: [applying.changeId] }
			: { isSaved: false, reason };
	}
}

/**
 * The rows of every table of a scope, as the server holds them, oldest first. Rows in the Trash are left out, except
 * for a table whose rows are named (customers), whose Trash still loads so the screens can show an old name.
 */
export async function readRows(
	claims: ClaimsType,
	actor: ActorType,
	scope: 'organization' = 'organization'
): Promise<SavedRowType[]> {
	if (!actor.organizationId) return [];
	return claims.run(actor, (tx) => readScope(tx, scope));
}

// The rows of every table of a scope, or with `projectIds`, of every table inside those projects whatever its scope;
// each table's oldest first. The tables are read together, not one after another (#480): the driver sends every read
// down the transaction's one connection at once, so the database is asked once instead of once per table, and each
// table's rows still come back in its place.
async function readScope(
	tx: TransactionType,
	scope: 'organization' | 'project',
	projectIds?: string[]
): Promise<SavedRowType[]> {
	const tables = TABLE_NAMES.filter((table) =>
		projectIds ? INSIDE_PROJECT.includes(table) : SPECS[table].scope === scope
	);
	const found = await Promise.all(tables.map((table) => readTable(tx, table, projectIds)));
	return tables.flatMap((table, index) =>
		found[index].map((row) => toSaved(table, row as StoredRowType))
	);
}

// One table's rows, oldest first, out of the Trash unless its rows are named; with `projectIds`, only theirs.
function readTable(tx: TransactionType, table: TableNameType, projectIds?: string[]) {
	const spec = SPECS[table];
	return tx
		.select()
		.from(DRIZZLE_TABLES[table])
		.where(
			and(
				'isNamed' in spec ? undefined : isNull(columnOf(table, 'deletedAt')),
				projectIds ? inArray(columnOf(table, 'projectId'), projectIds) : undefined
			)
		)
		.orderBy(asc(columnOf(table, 'createdAt')), asc(columnOf(table, 'id')));
}

/** What opening a project loads: the project as it is now and every row inside it, or why there is none. */
export type ProjectRowsType =
	| { isFound: true; project: SavedRowType; rows: SavedRowType[] }
	| { isFound: false; isTrashed: boolean; reason: string };

const NOT_THERE: ProjectRowsType = {
	isFound: false,
	isTrashed: false,
	reason: 'This project is no longer there.'
};

/**
 * Projects' rows (#186), for every project asked for at once (#480: `fetchProject` is a `query.batch`, so the
 * Projects list's counts come in one request): for each id, the project row and every row inside it (its Team
 * Assigned, personnel and panels, and what #188 and #189 put in them), or why there are none: it went to the Trash,
 * or it is not there. One read per table however many projects are asked for, all of them together.
 */
export async function readProjects(
	claims: ClaimsType,
	actor: ActorType,
	ids: string[]
): Promise<(id: string) => ProjectRowsType> {
	if (!actor.organizationId || !ids.length) return () => NOT_THERE;
	const found = await claims.run(actor, async (tx) => {
		const [projects, inside] = await Promise.all([
			tx.select().from(project).where(inArray(project.id, ids)),
			readScope(tx, 'project', ids)
		]);
		const rows = Map.groupBy(inside, (row) => String(row.values.projectId));
		return new Map(projects.map((row) => [row.id, toProjectRows(row, rows.get(row.id))]));
	});
	return (id) => found.get(id) ?? NOT_THERE;
}

/** One project's rows (#186), as `readProjects` gives them for a project asked for on its own. */
export async function readProject(
	claims: ClaimsType,
	actor: ActorType,
	id: string
): Promise<ProjectRowsType> {
	return (await readProjects(claims, actor, [id]))(id);
}

// A project row as opening it gives it: with the rows inside it, or the reason it has none, in the Trash.
function toProjectRows(
	row: typeof project.$inferSelect,
	rows: SavedRowType[] = []
): ProjectRowsType {
	if (!row.deletedAt)
		return { isFound: true, project: toSaved('project', row as StoredRowType), rows };
	const title = row.title.trim() || 'Untitled project';
	return {
		isFound: false,
		isTrashed: true,
		reason: `"${title}" was moved to the Trash by someone else.`
	};
}

/**
 * The one permission check for a put of `values` on the row `id` of `table`, as the save command would ask it, with
 * the row as it is now (none for a row not made yet). Asked before a file for that row gets an upload address.
 */
export async function checkPut(
	tx: TransactionType,
	actor: ActorType,
	table: TableNameType,
	id: string | undefined,
	values: Record<string, unknown>
) {
	const row = id ? await findRow(tx, table, id) : undefined;
	return checkPermission(actor, {
		table,
		operation: 'put',
		columns: Object.keys(values),
		values: { ...values, organizationId: actor.organizationId },
		row,
		project: await findProject(tx, toBatchState(), table, { ...row, ...values, id })
	});
}
