// A project's tabs as its address names them (#499): its Page at `/projects/<id>`, its Edit at `/projects/<id>/edit`
// and its Preview at `/projects/<id>/preview` (root CODING_STANDARDS.md "Every screen is its own route"). Kept apart
// and importing nothing, since the route's name check (src/params.ts) reads them before every page, the login page
// too.

/** The tabs a project's address names after its id; its Page, the first tab, has none. */
export const PROJECT_TAB_PATHS = ['edit', 'preview'] as const;

export type ProjectTabPathType = (typeof PROJECT_TAB_PATHS)[number];

/** The tab a name in a project's address is, or none when no tab is called that. */
export function toProjectTab(name: string): ProjectTabPathType | undefined {
	return PROJECT_TAB_PATHS.find((tab) => tab === name);
}
