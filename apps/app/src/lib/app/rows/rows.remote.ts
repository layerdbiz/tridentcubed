// The data layer of everything that saves (ADR 0005 and its 2026-11-12 amendment; spec #179; #183): one query for
// the organization's lists and the one save command. Both are public endpoints, so each checks the request's User
// itself: signed out or a Guest gets nothing. The work is `#lib/app/server/rows.ts`, through the claims helper.
// `fetchProject` (#186) loads the rows of one project as it opens, and of many at once (#480).
import { command, query } from '$app/server';
import * as v from 'valibot';
import { readProjects, readRows, saveBatch } from '#lib/app/server/rows.js';
import { requireStaff } from '#lib/app/server/server.js';
import { BATCH } from './rows.schema';

/** The organization's lists, as rows: every table of the `organization` scope, with the times the server set. */
export const fetchLists = query(async () => {
	const { actor, claims } = await requireStaff();
	return readRows(claims, actor, 'organization');
});

/**
 * One project's rows as it opens (#186): the project and every row inside it, or the reason there are none (someone
 * moved it to the Trash). Every project asked for at the same moment goes as one request (#480): the Projects list
 * asks for all it shows at once, for their counts, and the server reads them all together.
 */
export const fetchProject = query.batch(v.pipe(v.string(), v.uuid()), async (ids) => {
	const { actor, claims } = await requireStaff();
	return readProjects(claims, actor, ids);
});

/** The save command: one batch of row changes, applied all or nothing, or refused with a reason. */
export const saveRows = command(BATCH, async (batch) => {
	const { actor, claims } = await requireStaff();
	return saveBatch(claims, actor, batch);
});
