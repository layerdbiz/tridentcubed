// The settings the app reads (Kit 3 `defineEnvVars`, from the `sv create` scaffold; read through
// `$app/env/private`). Every one is optional, so the app builds and runs with none: `#lib/app/server/settings.ts`
// decides what a missing one means, and a production deployment names what it lacks on the login page.
// The names are the contract the setup wizard writes to Vercel (spec #179).
import { defineEnvVars } from '@sveltejs/kit/env';

const optional = (description: string) => ({
	description,
	schema: (value: string | undefined) => value || undefined
});

export const variables = defineEnvVars({
	DATABASE_URL: optional(
		'Supabase Postgres through its transaction pooler (port 6543). Unset outside production: the in-process database.'
	),
	BETTER_AUTH_SECRET: optional(
		'Signs sessions: 32 or more random characters. Unset outside production: a fixed development secret.'
	),
	BETTER_AUTH_URL: optional(
		"The app's own address, when Vercel's own variables do not give the right one."
	),
	RESEND_API_KEY: optional(
		'Sends sign-in codes from noreply@tridentcubed.com. Unset outside production: codes go to the server log.'
	),
	GOOGLE_CLIENT_ID: optional(
		"Continue with Google (#191), with the secret. The Google client's redirect URI is <app>/api/auth/callback/google."
	),
	GOOGLE_CLIENT_SECRET: optional('Continue with Google (#191), with the client ID.'),
	MICROSOFT_CLIENT_ID: optional(
		"Continue with Microsoft (#191), with the secret. The Entra app's redirect URI is <app>/api/auth/callback/microsoft; it needs the optional ID token claims email and xms_edov."
	),
	MICROSOFT_CLIENT_SECRET: optional('Continue with Microsoft (#191), with the client ID.'),
	GEOAPIFY_API_KEY: optional(
		'Looks new places up for the location field (#184). Unset: saved places still work, nothing new is looked up.'
	),
	SUPABASE_URL: optional(
		"Supabase's project address (https://<ref>.supabase.co), with the secret key: files go to its private bucket `files` (#187). Unset outside production: a local folder."
	),
	SUPABASE_SECRET_KEY: optional(
		"Supabase's secret key (sb_secret_...), kept on the server only: it signs the upload and download addresses of files."
	),
	GO_ORIGIN: optional(
		"The go address (#603), https://go.tridentcubed.com: where a signature's pictures and links are built. Unset: the app's own address."
	),
	CLOUDFLARE_ZONE_ID: optional(
		'With CLOUDFLARE_PURGE_TOKEN: the tridentcubed.com zone, whose copy of a changed signature picture on the go address is reset.'
	),
	CLOUDFLARE_PURGE_TOKEN: optional(
		"With CLOUDFLARE_ZONE_ID: a Cloudflare token that may only purge that zone's cache. Unset: nothing is reset."
	),
	DEV_SUPER_ADMIN_EMAIL: optional(
		'Outside production only, for the in-process database: this email signs in as an Admin and Super admin. A production deployment never reads it.'
	),
	DEV_SUPER_ADMIN_TEAM_EMAIL: optional(
		'With DEV_SUPER_ADMIN_EMAIL: the email of the Team record that Super admin signs in as, when it is not their own.'
	),
	VERCEL: optional('Set by Vercel: this is a deployment, so production rules apply.'),
	VERCEL_ENV: optional('Set by Vercel: production, preview or development.'),
	VERCEL_URL: optional("Set by Vercel: this deployment's own host."),
	VERCEL_BRANCH_URL: optional("Set by Vercel: the branch's host."),
	VERCEL_PROJECT_PRODUCTION_URL: optional("Set by Vercel: the project's production host.")
});
