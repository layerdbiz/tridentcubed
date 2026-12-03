/**
 * The folders check (Justin, 2026-12-02: "Everything that we're settling on about how we create apps needs to cross
 * over to all of the other apps that we make", #619). Every app under apps/, today's and any new one, keeps its
 * src/lib the way the app's was settled (2026-11-29 and 2026-11-30, CODING_STANDARDS.md "Folders"):
 *
 * - nothing loose in src/lib but the generated index.ts;
 * - a piece in lib/<place>/, or a folder inside it, is named for its place: `<place>.svelte`, `<place>-<what>.svelte`
 *   or `<place>.<what>.svelte` (`shell-app.svelte`), never a bare `board.svelte`;
 * - a reusable piece sits in lib/components/<atoms|molecules|organisms|templates|pages>/<name>/ and is named `<name>`
 *   or `<name>-<what>`, as the library's are.
 *
 * It reads only src/lib, so src/routes and static (Play's HTML prototypes and demo pages) are never looked at. The
 * place and components rules read `.svelte` files; the code files beside them (`.ts`, `.svelte.ts`) are not held to
 * them yet.
 *
 * Modes: with file paths (the pre-commit hook passes the staged ones), it checks those; with none, every app's src/lib
 * (`pnpm check`).
 */

import { globSync, statSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const TIERS = ["atoms", "molecules", "organisms", "templates", "pages"];

/** Whether a file name is named for `name`: `name.svelte`, `name-x.svelte` or `name.x.svelte`. */
function isNamedFor(file: string, name: string): boolean {
	return file === `${name}.svelte` || file.startsWith(`${name}-`) || file.startsWith(`${name}.`);
}

/** What breaks the folder rules in a file's path inside an app's src/lib (`shell/board.svelte`), or nothing. */
export function toFolderProblem(path: string): string | undefined {
	const parts = path.split("/");
	const file = parts.at(-1) ?? "";
	if (parts.length === 1)
		return file === "index.ts"
			? undefined
			: "is loose in src/lib: move it into the folder of its place (lib/<place>/<place>-<what>) or into lib/components";
	if (!file.endsWith(".svelte")) return undefined;
	const [place] = parts;
	if (place === "components") {
		const [, tier, name] = parts;
		if (parts.length < 4 || !TIERS.includes(tier))
			return `is not in its own folder in a tier: move it to components/<atoms|molecules|organisms>/<name>/<name>.svelte`;
		return isNamedFor(file, name)
			? undefined
			: `is not named for its folder: name it ${name}.svelte or ${name}-<what>.svelte`;
	}
	return isNamedFor(file, place)
		? undefined
		: `is not named for its place: name it ${place}-${file} (lib/<place>/<place>-<what>.svelte)`;
}

/** Every app's src/lib, apps/<app>/src/lib, found afresh so a new app is held to the rules from its first commit. */
function libs(): string[] {
	return globSync("apps/*/src/lib", { cwd: ROOT }).map((lib) => resolve(ROOT, lib));
}

/** The app's src/lib a file is in, or nothing. */
function libOf(path: string, all: string[]): string | undefined {
	return all.find((lib) => path.startsWith(lib + sep));
}

export function run(args = process.argv.slice(2)): void {
	const all = libs();
	const paths = args.length
		? args.map((path) => resolve(path)).filter((path) => statSync(path, { throwIfNoEntry: false })?.isFile())
		: all.flatMap((lib) =>
				globSync("**/*", { cwd: lib, withFileTypes: true })
					.filter((entry) => entry.isFile())
					.map((entry) => resolve(entry.parentPath, entry.name)),
			);
	let failures = 0;
	for (const path of paths) {
		const lib = libOf(path, all);
		if (!lib) continue;
		const problem = toFolderProblem(relative(lib, path).split(sep).join("/"));
		if (!problem) continue;
		console.error(`folders: ${relative(ROOT, path)} ${problem}`);
		failures += 1;
	}
	if (failures) {
		console.error(
			"folders: every app keeps src/lib in place folders, each piece named for its place, and reusable pieces in lib/components/<tier>/<name>/ (CODING_STANDARDS.md, Folders).",
		);
		process.exitCode = 1;
	}
}
