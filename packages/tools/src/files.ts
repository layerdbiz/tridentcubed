/**
 * Reading files, the one way the tools do it (#668; Justin, 2026-12-05, who named it). `readFiles(root, options)`
 * reads every file of one `type` in some `folders` under `root`, and hands each back `as` the caller asks: its text,
 * or a component's description (`files.component.ts`). Play's build reads the UI library's components and its own
 * prototypes with it.
 *
 * Each file is read with the `readFile` in `utils.ts` that the barrels use (Justin, 2026-12-05: "can we just use
 * that or extend it"), so the tools read a file one way. The same words name what comes next, added when a caller
 * first needs it and not before (stale code goes): `readFile(path, { type?, as })` grows from that one, its `type`
 * from the extension, without changing what the barrels get, and `writeFile(path, contents, options)` for writing.
 */

import { globSync } from "node:fs";
import { resolve } from "node:path";
import { toLibrary, type ComponentInfoType } from "./files.component.ts";
import { readFile } from "./utils.ts";

/** The kinds of file read so far. */
export type FileType = "svelte";

type ReadFilesBaseType = {
	/** Where to look under `root`; every folder in it when none are given. */
	folders?: string[];
	/** What kind of file to read: also which files a folder scan takes. */
	type: FileType;
	/**
	 * Files read only to help work out the others, by their path from `root` (a component's base props, which
	 * `as: 'component'` follows from `extends`): `['../base/component.svelte.ts']`.
	 */
	with?: string[];
};

export type ReadFilesOptionsType =
	| (ReadFilesBaseType & { as: "text" })
	| (ReadFilesBaseType & { as: "component" });

/** Each file's text by its path from `root`, in name order. */
export async function readFiles(
	root: string,
	options: ReadFilesBaseType & { as: "text" },
): Promise<Record<string, string>>;
/** One description per component file, in place order. */
export async function readFiles(
	root: string,
	options: ReadFilesBaseType & { as: "component" },
): Promise<ComponentInfoType[]>;
export async function readFiles(
	root: string,
	options: ReadFilesOptionsType,
): Promise<Record<string, string> | ComponentInfoType[]> {
	const files = await toTexts(root, [toPattern(options.folders, options.type)]);
	if (options.as === "text") return files;
	// A component's shapes may sit in a code file beside it (a form field's) or in a file named in `with`.
	const types = await toTexts(root, [toPattern(options.folders, "ts"), ...(options.with ?? [])]);
	return toLibrary(files, types);
}

/** The glob for the files of one kind in some folders: `{atoms,molecules}/**\/*.svelte`. */
function toPattern(folders: string[] = [], extension: string): string {
	const where = folders.length > 1 ? `{${folders.join(",")}}/` : folders.length ? `${folders[0]}/` : "";
	return `${where}**/*.${extension}`;
}

async function toTexts(root: string, patterns: string[]): Promise<Record<string, string>> {
	const found: Record<string, string> = {};
	for (const file of globSync(patterns, { cwd: root }).toSorted())
		found[file.replaceAll("\\", "/")] = await readFile(resolve(root, file));
	return found;
}
