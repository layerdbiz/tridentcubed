// Reading projects (#186, #480): what `fetchProject` answers when the Projects list asks for every project it shows
// at once, so their photo, video, PDF and spreadsheet counts (#350) come back in one request. Each project gets the
// same as when it is read alone: its own row and the rows inside it, and none of another's.
import { beforeEach, describe, expect, it } from 'vite-plus/test';
import type { RowChangeType, RowValuesType, TableNameType } from '#lib/app/rows/rows.schema.js';
import type { ActorType } from './db/claims';
import { readProjects, saveBatch, type ProjectRowsType } from './rows';
import { createTestSignIn } from './testing';

type TestType = Awaited<ReturnType<typeof createTestSignIn>>;

let test: TestType;
let tom: ActorType;

beforeEach(async () => {
	test = await createTestSignIn();
	tom = (await test.signIn('tom@tridentcubed.com')).actor;
});

function put(table: TableNameType, id: string, values: RowValuesType): RowChangeType {
	return { changeId: crypto.randomUUID(), table, id, operation: 'put', values };
}

function remove(table: TableNameType, id: string): RowChangeType {
	return { changeId: crypto.randomUUID(), table, id, operation: 'delete', values: {} };
}

// A project with one panel, one personnel company and one translation inside it, saved as the app saves them.
async function saveProject(title: string) {
	const ids = {
		project: crypto.randomUUID(),
		panel: crypto.randomUUID(),
		company: crypto.randomUUID(),
		translation: crypto.randomUUID()
	};
	const result = await saveBatch(test.claims, tom, {
		changes: [
			put('project', ids.project, { title, status: 'Draft', day: '2026-11-29' }),
			put('personnel_company', ids.company, {
				projectId: ids.project,
				position: 0,
				company: `${title} crew`
			}),
			put('translation', ids.translation, {
				projectId: ids.project,
				position: 0,
				source: `${title} en español`,
				english: `${title} in English`
			}),
			put('panel', ids.panel, {
				projectId: ids.project,
				kind: 'photos',
				key: 'discharge',
				name: `${title} photos`,
				icon: '',
				control: 'switch',
				isEnabled: true,
				position: 0,
				link: '',
				grid: ''
			})
		]
	});
	expect(result.isSaved).toBe(true);
	return ids;
}

// What a project read gives, as table and id, row by row in the order it came.
function toShape(found: ProjectRowsType) {
	if (!found.isFound) return found;
	return {
		project: [found.project.table, found.project.id, found.project.values.title],
		rows: found.rows.map((row) => [row.table, row.id])
	};
}

describe('reading many projects at once', () => {
	it('gives each project its own row and the rows inside it, table by table, and none of the other project', async () => {
		const alpha = await saveProject('Alpha');
		const bravo = await saveProject('Bravo');

		const read = await readProjects(test.claims, tom, [bravo.project, alpha.project]);

		for (const [title, ids] of [
			['Alpha', alpha],
			['Bravo', bravo]
		] as const) {
			expect(toShape(read(ids.project))).toEqual({
				project: ['project', ids.project, title],
				rows: [
					['personnel_company', ids.company],
					['translation', ids.translation],
					['panel', ids.panel]
				]
			});
		}
	});

	it('says why a project in the Trash or one not there has nothing, beside the projects that are there', async () => {
		const alpha = await saveProject('Alpha');
		const trashed = await saveProject('Gone Soon');
		const missing = crypto.randomUUID();
		const deleted = await saveBatch(test.claims, tom, {
			changes: [remove('project', trashed.project)]
		});
		expect(deleted.isSaved).toBe(true);

		const read = await readProjects(test.claims, tom, [alpha.project, trashed.project, missing]);

		expect(read(alpha.project).isFound).toBe(true);
		expect(read(trashed.project)).toEqual({
			isFound: false,
			isTrashed: true,
			reason: '"Gone Soon" was moved to the Trash by someone else.'
		});
		expect(read(missing)).toEqual({
			isFound: false,
			isTrashed: false,
			reason: 'This project is no longer there.'
		});
	});
});
