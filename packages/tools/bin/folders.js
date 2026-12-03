#!/usr/bin/env node
import("../src/checks/folders.ts").then((m) => m.run()).catch((error) => {
	console.error(error);
	process.exitCode = 1;
});
