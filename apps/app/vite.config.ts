import { existsSync, globSync } from 'node:fs';
import { resolve } from 'node:path';
import { createAppConfig } from '@layerd/config-vite';
import { svelteTesting } from '@testing-library/svelte/vite';
import { readVersionLabel } from './src/lib/app/releases/releases.server.ts';

const root = import.meta.dirname;

// A test beside a component (`place-field.test.ts` beside `place-field.svelte`) draws it, so it runs Svelte's browser
// code in jsdom; every other test runs in Node (#298). Written as patterns, with the glob characters in a route's
// folder name, `(app)`, taken literally.
const COMPONENT_TESTS = globSync('src/**/*.svelte', { cwd: root })
	.map((file) => file.replaceAll('\\', '/').replace(/\.svelte$/, '.test.ts'))
	.filter((file) => existsSync(resolve(root, file)))
	.map((file) => file.replace(/[()[\]{}*?!+@]/g, '\\$&'));

export default createAppConfig({
	root,
	// The commit and the branch this build is made from, as Vercel names them, for the new version window (#396):
	// src/lib/app/releases/releases.constants.ts; and the deployment it is, so the service worker and the server can name
	// it (#401): src/lib/app/update/update.constants.ts. Empty in a build anywhere else. The version comes from the
	// release tags (#157): on Vercel the copy is readied first, elsewhere it is read as it is.
	define: {
		__BUILD_COMMIT__: JSON.stringify(process.env.VERCEL_GIT_COMMIT_SHA ?? ''),
		__BUILD_BRANCH__: JSON.stringify(process.env.VERCEL_GIT_COMMIT_REF ?? ''),
		__DEPLOYMENT_ID__: JSON.stringify(process.env.VERCEL_DEPLOYMENT_ID ?? ''),
		__APP_VERSION__: JSON.stringify(readVersionLabel())
	},
	// The service worker shows the Needs Internet screen at whatever address was asked for (#201), so its links to
	// the app's styles start at the root, not beside the page.
	paths: { relative: false },
	// Tests boot an in-process Postgres (PGlite); its first start in each file
	// takes several seconds on a busy CI runner, past Vitest's 5 s default.
	test: {
		testTimeout: 30_000,
		hookTimeout: 30_000,
		projects: [
			{
				extends: true,
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.test.ts'],
					exclude: COMPONENT_TESTS
				}
			},
			{
				extends: true,
				plugins: [svelteTesting()],
				test: {
					name: 'client',
					environment: 'jsdom',
					include: COMPONENT_TESTS,
					setupFiles: ['./src/test-setup.ts']
				}
			}
		]
	}
});
