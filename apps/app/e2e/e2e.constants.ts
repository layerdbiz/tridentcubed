// What the browser test's config and its tests share (#498).

/** The port the test's own preview takes, so a preview started by hand stays where it is. */
export const PORT = 4179;
/** What the preview writes, the sign-in code among it. */
export const PREVIEW_LOG = 'e2e/.preview.log';
/** The signed-in session the tests start from. */
export const SIGNED_IN = 'e2e/.signed-in.json';
