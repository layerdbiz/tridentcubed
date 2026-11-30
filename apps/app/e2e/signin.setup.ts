// Signs in once for every browser test (#498), the way the speed check does: the email, then the six-digit code the
// server writes to the preview's log, since no email is set up. The session is saved for the tests to start from.
import { readFileSync } from 'node:fs';
import { expect, test as setup } from '@playwright/test';
import { PREVIEW_LOG, SIGNED_IN } from './e2e.constants';

const EMAIL = 'dev@example.com';

function readNewestCode() {
	const codes = [...readFileSync(PREVIEW_LOG, 'utf8').matchAll(/sign-in code is (\d{6})/g)];
	return codes.at(-1)?.[1];
}

setup('sign in', async ({ page }) => {
	await page.goto('/login');
	await page.getByRole('textbox', { name: 'Email' }).fill(EMAIL);
	await page.getByRole('button', { name: 'Continue', exact: true }).click();

	// A fresh preview can write the code a few seconds late.
	await expect.poll(readNewestCode, { timeout: 20_000 }).toMatch(/^\d{6}$/);
	await page.getByRole('textbox', { name: 'Code' }).fill(readNewestCode() ?? '');
	await page.getByRole('button', { name: 'Continue', exact: true }).click();

	await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 30_000 });
	await page.context().storageState({ path: SIGNED_IN });
});
