/**
 * The library check (Justin, 2026-11-30: "I don't want you to ever touch the packages UI unless you ask me first and
 * I say it's okay to"): a commit that changes anything under packages/ui stops unless its message carries his yes, a
 * line `Library Yes: <when and where he said it, with the date>`, such as
 * `Library Yes: Justin, 2026-11-30, picked "Yes, Matt's way" on the library rule (#542)`. Why, and where a piece the
 * library lacks goes instead (apps/app/src/lib/components): packages/ui/docs/adr/0003.
 *
 * Run by the commit-msg hook (.vite-hooks/commit-msg) with the message's file; it reads the staged paths from git. A
 * merge is let through, since what it brings was checked when it was first committed, and so are git's own fixup
 * and squash commits, which join a commit that was.
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const LIBRARY = "packages/ui/";
const YES = /^Library Yes: .*\b\d{4}-\d{2}-\d{2}\b/m;

/** Why a commit may not go in as it is, or nothing when it may. */
export function toLibraryProblem(message: string, paths: string[]): string | undefined {
	if (/^(fixup|squash|amend)! /.test(message)) return undefined;
	const changed = paths.filter((path) => path.startsWith(LIBRARY));
	if (!changed.length || YES.test(message)) return undefined;
	return [
		`This commit changes the UI library (${changed.length} file${changed.length === 1 ? "" : "s"}, ${changed[0]}${changed.length > 1 ? " and more" : ""}).`,
		"The library is not changed without Justin's yes (packages/ui/docs/adr/0003). Ask him first; once he says yes,",
		'add a line naming it, with the date: Library Yes: Justin, 2026-11-30, "<his words>" (#<ticket>).',
		"A piece the library does not give goes in apps/app/src/lib/components instead, built on the base Component.",
	].join("\n");
}

function git(...args: string[]): string {
	return execFileSync("git", args, { encoding: "utf8" });
}

function isMerging(): boolean {
	try {
		git("rev-parse", "-q", "--verify", "MERGE_HEAD");
		return true;
	} catch {
		return false;
	}
}

export function run(args = process.argv.slice(2)): void {
	const [file] = args;
	if (!file || isMerging()) return;
	const paths = git("diff", "--cached", "--name-only").split("\n").filter(Boolean);
	const problem = toLibraryProblem(readFileSync(file, "utf8"), paths);
	if (!problem) return;
	process.stderr.write(`\n${problem}\n\n`);
	process.exitCode = 1;
}
