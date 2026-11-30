// The app's browser test (#498): a built app, served by `vp preview` with its in-process database, signed in once
// the way the speed check does (the code the server writes to its log), then driven on a desktop and on a phone. It
// has its own command, `pnpm test:e2e` from the root, and CI runs it when next moves to dev (.github/workflows/ci.yml).
// Build first (`pnpm --filter app exec vp build`). A machine whose Chromium is not Playwright's own names it in
// CHROMIUM_PATH.
import { defineConfig, devices } from '@playwright/test';
import { PORT, PREVIEW_LOG, SIGNED_IN } from './e2e/e2e.constants';

export default defineConfig({
	testDir: 'e2e',
	outputDir: 'e2e/.results',
	// One preview and one database: the tests take turns.
	workers: 1,
	forbidOnly: Boolean(process.env.CI),
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? 'github' : 'list',
	use: {
		baseURL: `http://localhost:${PORT}`,
		launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
		trace: 'off'
	},
	projects: [
		{ name: 'signin', testMatch: /signin\.setup\.ts/ },
		{
			name: 'desktop',
			use: { ...devices['Desktop Chrome'], storageState: SIGNED_IN },
			dependencies: ['signin']
		},
		{
			name: 'phone',
			use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium', storageState: SIGNED_IN },
			dependencies: ['signin']
		}
	],
	webServer: {
		command: `vp preview --port ${PORT} --strictPort > ${PREVIEW_LOG} 2>&1`,
		url: `http://localhost:${PORT}/login`,
		// The seed's Super admin, whose code the server writes to its log since no email is set up.
		env: { DEV_SUPER_ADMIN_EMAIL: 'dev@example.com' },
		reuseExistingServer: false,
		timeout: 120_000
	}
});
