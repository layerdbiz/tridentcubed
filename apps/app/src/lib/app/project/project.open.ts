// A project's rows as it opens (#186): its panels and what is in them come from the project query, `fetchProject`,
// and join the one copy of the rows through the sync loop's merge. A project's page hands its id here (#499,
// routes/(app)/projects/[project]/[[tab=tab]]); shell-app.svelte takes in the projects the lists show the same way,
// quietly (`toProjectTake`). A project someone else moved to the Trash leaves the screens, and the User is told.
import { fetchProject } from '#lib/app/rows/rows.remote.js';
import { TABLES, type RowType } from '#lib/app/rows/rows.schema.js';
import type { RowsState } from '#lib/app/rows/rows.state.svelte.js';
import type { LookState } from '#lib/app/look/look.state.svelte.js';
import { isOfProject, takeProject } from '#lib/app/look/mapper/look.mapper.js';

/** What the project query answers for one project. */
export type ProjectRowsType = Awaited<ReturnType<typeof fetchProject>>;

/** How the rows of one project are taken in: whether they were in the copy before, and whether to say nothing. */
type TakeOptionsType = { wasLoaded: boolean; isQuiet: boolean };

/**
 * Opens a project's rows: asks the project query for them, again when they were in the copy already, and takes them
 * in. While a change waits to be sent, rows already in the copy wait too. Resolves once they are in, or once a
 * failure has been said.
 */
export async function openProject(look: LookState, rows: RowsState, id: string) {
	const isLoaded = rows.isLoaded(id);
	if (isLoaded && rows.sync.isPending) return;
	let found: ProjectRowsType;
	try {
		const query = fetchProject(id);
		if (isLoaded) await query.refresh();
		found = await query;
	} catch {
		if (!rows.isLoaded(id))
			look.say('This project could not load. Check the connection and open it again.');
		return;
	}
	const opened = toProjectTake(look, rows, id, found, { wasLoaded: isLoaded, isQuiet: false });
	if (opened) rows.sync.merge(opened.rows, opened.isPart, opened.take);
}

/**
 * What a project's rows bring to the screens as they come (#186): the rows, which of the confirmed rows they stand
 * for, and how the screens take them; or nothing to take. Quiet: for a project nobody opened (the Cards view), which
 * says nothing and takes nothing away.
 */
export function toProjectTake(
	look: LookState,
	rows: RowsState,
	id: string,
	found: ProjectRowsType,
	{ wasLoaded, isQuiet }: TakeOptionsType
) {
	if (!found.isFound && isQuiet) return;
	// Not there at all yet is a project made here whose first save has not arrived.
	if (!found.isFound) {
		if (found.isTrashed || !wasLoaded) loseProject(look, rows, id, found.reason);
		return;
	}
	// While a change waits to be sent, the project's row and Team Assigned stay as they are on screen; what is
	// inside it has nothing waiting, since it had not loaded.
	const isIdle = !rows.sync.isPending;
	if (rows.isLoaded(id) && !isIdle) return;
	const isProject = isOfProject(id);
	const isInside = (row: RowType) => isProject(row) && TABLES[row.table].scope === 'project';
	const taken = [found.project, ...found.rows].filter((row) => isIdle || isInside(row));
	return {
		rows: taken,
		isPart: isIdle ? isProject : isInside,
		take: () => takeProject(rows, id, taken)
	};
}

// A project someone else moved to the Trash: the User is told, and it leaves the screens.
function loseProject(look: LookState, rows: RowsState, id: string, reason: string) {
	look.say(reason);
	if (look.screen === 'workspace' && look.projectId === id) look.home();
	rows.projects = rows.projects.filter((project) => project.id !== id);
	delete rows.workspaces[id];
	void rows.sync.refresh();
}
