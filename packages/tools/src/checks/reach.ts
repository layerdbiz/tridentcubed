/**
 * The reach check (#674; Justin, 2026-12-05: "everything is already built-in! so learn how to use it properly"):
 * an app uses a piece, the library's or its own, through what the piece gives: its props first (`size`, `color` and
 * `appearance` or their shorthands, `variant`, `disabled`), then the app's theme file, which sets the library's theme
 * variables (`--theme-button-p-xxs`, apps/app/src/theme.css), then a class that only places it (its width share,
 * `min-w-0`, a margin). A class that reaches inside a piece styles markup the piece owns and may change any day; a
 * class that sets a theme variable on one piece skips the app's theme.
 *
 * It reads every .svelte and .ts file under apps/<app>/src, the demos and the hand-written HTML prototypes left out
 * (they are sketches, apps/play/AGENTS.md), and counts three shapes of Tailwind class:
 *
 * - a class aimed at what sits inside: `[&_.btn-label]:truncate`, `[&>.accordion-head]:p-0`;
 * - a class that answers to an inner piece's state: `[.accordion-head:hover_&]:opacity-100`;
 * - a class that sets a theme variable: `[--theme-button-p:7px]`, `[--radius-button:10px]`, `[--color-x:...]`.
 *
 * The files that had them when the check began are listed in packages/tools/reach.json with how many; such a file
 * may get better, never worse, and `--lower` takes off what was fixed. Nothing joins that list without Justin's
 * yes, written in its `yes` with his name and the date.
 *
 * Modes: with file paths (the pre-commit hook passes the staged ones), it checks those; with none, every app file
 * (`pnpm check`); `--lower` writes the list again.
 */

import { existsSync, globSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const LIST = resolve(ROOT, "packages/tools/reach.json");

const REACH = [
	// `[&_.btn-label]`, `[&>.accordion-head>.accordion-chevron]`, `[&+.x]`, `[&~.x]`
	/\[&[_>+~][^\]\s"'`]*\.[a-z][^\]\s"'`]*\]/g,
	// `[.accordion-head:hover_&]`
	/\[\.[a-z][^\]\s"'`]*_&\]/g,
	// `[--theme-button-p:7px]`, `[--radius-button:10px]`, `[--color-secondary-400:...]`
	/\[--(?:theme|radius|color|btn|field)-[a-z0-9-]*:[^\]\s"'`]*\]/g,
];

/** Each reaching class in a file's text. */
export function toReaches(source: string): string[] {
	return REACH.flatMap((pattern) => source.match(pattern) ?? []);
}

/** Whether a path is app code the check reads: not a test, a demo or a hand-written prototype. */
export function isAppCode(path: string): boolean {
	const name = relative(ROOT, path).replaceAll("\\", "/");
	return (
		/^apps\/[^/]+\/src\/.+\.(svelte|ts)$/.test(name) &&
		!/\.test\.ts$/.test(name) &&
		!name.includes("/routes/(app)/demos/") &&
		!name.includes("/lib/prototypes/+html/")
	);
}

interface ListedType {
	/** How many reaching classes the file had. */
	reaches: number;
	/** Justin's yes for a deliberate exception: his name, the date and why. */
	yes?: string;
}

interface ListType {
	about: string;
	files: Record<string, ListedType>;
}

function readList(): ListType {
	return existsSync(LIST)
		? (JSON.parse(readFileSync(LIST, "utf8")) as ListType)
		: { about: "", files: {} };
}

function allFiles(): string[] {
	return globSync("apps/*/src/**/*.{svelte,ts}", { cwd: ROOT })
		.map((name) => resolve(ROOT, name))
		.filter(isAppCode);
}

function lower(list: ListType): void {
	const files: Record<string, ListedType> = {};
	for (const [name, listed] of Object.entries(list.files)) {
		const path = resolve(ROOT, name);
		if (!existsSync(path)) continue;
		const reaches = Math.min(listed.reaches, toReaches(readFileSync(path, "utf8")).length);
		if (reaches) files[name] = { ...listed, reaches };
	}
	writeFileSync(LIST, `${JSON.stringify({ ...list, files }, null, "\t")}\n`);
	console.log(`reach: ${Object.keys(list.files).length - Object.keys(files).length} file(s) left the list`);
}

export function run(args = process.argv.slice(2)): void {
	const list = readList();
	if (args.includes("--lower")) return lower(list);
	const paths = args.length ? args.map((path) => resolve(path)).filter(isAppCode) : allFiles();
	let failures = 0;
	for (const path of paths) {
		if (!existsSync(path)) continue;
		const name = relative(ROOT, path).replaceAll("\\", "/");
		const reaches = toReaches(readFileSync(path, "utf8"));
		const allowed = list.files[name]?.reaches ?? 0;
		if (reaches.length > allowed) {
			console.error(
				`reach: ${name} has ${reaches.length} class${reaches.length === 1 ? "" : "es"} that reach inside a piece or set a theme variable (allowed ${allowed}): ${reaches.join(" ")}`,
			);
			failures += 1;
		}
	}
	if (failures) {
		console.error(
			"reach: use a piece through its props, then the app's theme file (src/theme.css), and keep its class to placing it (CODING_STANDARDS.md, \"Library first\").",
		);
		process.exitCode = 1;
	}
}
