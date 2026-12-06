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
 * An app whose lib is split (Justin, 2026-12-05, #668: "we create an app folder for that inside the lib... and then
 * we'll also have components that sit next to it") keeps only three folders there, each with its generated barrel:
 *
 * - lib/app/<place>/, the app's own places, named as above;
 * - lib/components/<tier>/<name>/, as above;
 * - lib/prototypes/, lettered copies of real pieces at the real piece's place (`components/<tier>/<name>/<name>-a`) or
 *   whole pages (`pages/<topic>/`), named for their folder, and `+html/` for hand-written HTML until it is Svelte.
 *
 * Every app moved to the split lib, one ticket each (#668, #670, #671, #672); the check still reads each app as it is,
 * so a new app's first lib is held to the place rules until it is split. Nothing outside
 * lib/prototypes imports from it (`#lib/prototypes`), so a prototype never stands in for the real piece it copies.
 *
 * The place and components rules read `.svelte` files; the code files beside them (`.ts`, `.svelte.ts`) are not held
 * to them yet. The import rule reads every `.ts` and `.svelte` file under the app's src.
 *
 * Modes: with file paths (the pre-commit hook passes the staged ones), it checks those; with none, every app's src/lib
 * (`pnpm check`).
 */

import { globSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const TIERS = ["atoms", "molecules", "organisms", "templates", "pages"];

/** Whether a file name is named for `name`: `name.svelte`, `name-x.svelte` or `name.x.svelte`. */
function isNamedFor(file: string, name: string): boolean {
	return file === `${name}.svelte` || file.startsWith(`${name}-`) || file.startsWith(`${name}.`);
}

/** The folders of a split lib (#668). */
const SPLIT = ["app", "components", "prototypes"];

/**
 * What breaks the folder rules in a file's path inside an app's src/lib (`shell/board.svelte`), or nothing. `isSplit`
 * says the app's lib is split into lib/app, lib/components and lib/prototypes.
 */
export function toFolderProblem(path: string, isSplit = false): string | undefined {
	const parts = path.split("/");
	const file = parts.at(-1) ?? "";
	if (isSplit) {
		const [top, ...rest] = parts;
		if (parts.length === 1)
			return file === "index.ts" ? undefined : "is loose in src/lib: move it into lib/app/<place>/ or lib/components";
		if (!SPLIT.includes(top))
			return `is in lib/${top}: a split lib keeps only lib/app/<place>/, lib/components and lib/prototypes`;
		if (rest.length === 1 && file === "index.ts") return undefined;
		if (top === "components") return toFolderProblem(path);
		if (top === "app") {
			if (rest.length === 1) return "is loose in lib/app: move it into the folder of its place (lib/app/<place>/<place>-<what>)";
			return toFolderProblem(rest.join("/"));
		}
		return toPrototypeProblem(rest);
	}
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

/** What breaks the prototype rules in a path inside lib/prototypes (`components/organisms/app-bar/app-bar-a.svelte`). */
function toPrototypeProblem(parts: string[]): string | undefined {
	const [kind] = parts;
	const file = parts.at(-1) ?? "";
	if (kind === "+html") return undefined;
	if (kind === "components") {
		const problem = toFolderProblem(parts.join("/"));
		return problem && `${problem} (a prototype sits where the real piece does, its name and a letter)`;
	}
	if (kind === "pages") {
		const [, topic] = parts;
		if (parts.length < 3) return "is loose in lib/prototypes/pages: put it in lib/prototypes/pages/<topic>/";
		return !file.endsWith(".svelte") || isNamedFor(file, topic)
			? undefined
			: `is not named for its page: name it ${topic}.svelte or ${topic}-<letter>.svelte`;
	}
	return "is not in lib/prototypes/components, pages or +html";
}

/** Whether a file's text imports a prototype: through `#lib/prototypes`, or by a path into a lib/prototypes folder. */
export function isPrototypeImport(text: string): boolean {
	return /\bfrom\s+["'](?:[#$]lib\/prototypes|[^"']*\/lib\/prototypes\/|(?:\.\.\/)+prototypes\/)/.test(text) ||
		/\bimport\s*\(\s*["'][#$]lib\/prototypes/.test(text);
}

/** Every app's src/lib, apps/<app>/src/lib, found afresh so a new app is held to the rules from its first commit. */
function libs(): string[] {
	return globSync("apps/*/src/lib", { cwd: ROOT }).map((lib) => resolve(ROOT, lib));
}

export function run(args = process.argv.slice(2)): void {
	const all = libs();
	const srcs = all.map((lib) => dirname(lib));
	const paths = args.length
		? args.map((path) => resolve(path)).filter((path) => statSync(path, { throwIfNoEntry: false })?.isFile())
		: srcs.flatMap((src) =>
				globSync("**/*", { cwd: src, withFileTypes: true })
					.filter((entry) => entry.isFile())
					.map((entry) => resolve(entry.parentPath, entry.name)),
			);
	let failures = 0;
	for (const path of paths) {
		const src = srcs.find((each) => path.startsWith(each + sep));
		if (!src) continue;
		const lib = join(src, "lib");
		const problems: string[] = [];
		if (path.startsWith(lib + sep)) {
			const isSplit = statSync(join(lib, "app"), { throwIfNoEntry: false })?.isDirectory() ?? false;
			const problem = toFolderProblem(relative(lib, path).split(sep).join("/"), isSplit);
			if (problem) problems.push(problem);
		}
		const isCode = /\.(svelte|ts)$/.test(path);
		if (isCode && !path.startsWith(join(lib, "prototypes") + sep) && isPrototypeImport(readFileSync(path, "utf8")))
			problems.push("imports a prototype: only lib/prototypes may use #lib/prototypes, so a copy never stands in for the real piece");
		for (const problem of problems) console.error(`folders: ${relative(ROOT, path)} ${problem}`);
		failures += problems.length;
	}
	if (failures) {
		console.error(
			"folders: every app keeps src/lib in place folders, each piece named for its place, and reusable pieces in lib/components/<tier>/<name>/ (CODING_STANDARDS.md, Folders).",
		);
		process.exitCode = 1;
	}
}
