#!/usr/bin/env node
import("../src/checks/reach.ts").then((m) => m.run()).catch((error) => {
	console.error(error);
	process.exitCode = 1;
});
