// The What's New line check (Justin, 2026-11-29: "anywhere that we have this behind the scenes work, I want you to go
// and explain what the behind the scenes work is"): every commit says what it did in a line `What's New: <everyday
// words>`, the work nobody sees too, which next.app shows under Cleanup. Run by the commit-msg hook
// (.vite-hooks/commit-msg) with the message's file: `node apps/app/scripts/commit-message.ts <file>`. The rule is
// toCommitProblem in src/lib/app/releases/history.utils.ts. Plain Node, no packages.
import { readFileSync } from 'node:fs';
import { toCommitProblem } from '../src/lib/app/releases/history.utils.ts';

const [file] = process.argv.slice(2);
const problem = file ? toCommitProblem(readFileSync(file, 'utf8')) : undefined;
if (problem) {
	process.stderr.write(`\n${problem}\n\n`);
	process.exit(1);
}
