// Live records (#603, #605; Justin, 2026-12-02): what each email signature's Live pictures show, one row per
// signature opened in the app, a person's (`team:<Team record id>`) or a shared mailbox's (`mailbox:<slug>`). Its id
// is the `<signature>` in the go addresses a pasted signature keeps (`/live/<id>/photo.png`, `/live/<id>/banner.png`,
// `/visit/<id>`), so it is made once and never changes. It holds only what every email already shows: the made
// photo's file name, its own banner's file and link (null: it follows the company banner), the company banner
// (`company`) and the Campaigns that cover it, in the order they win (`campaigns`).
//
// Two policies. The organization reads and writes its own rows, like any table. And anyone reads a row
// (`signature_live read by anyone`): a reader's mail app asks for the pictures signed out, so the public routes read
// one row by its id as nobody, through the claims helper with no organization (lib/server/live.ts). Postgres lets a
// row through when either policy does, so a read meant for one organization names it itself.
// Added whole, nothing renamed or removed, so dev.app reads the database as before.
import { sql } from 'drizzle-orm';
import { jsonb, pgPolicy, pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core';
import type { LiveBannerType, LiveCampaignType } from '#lib/signature/signature.types.js';
import { appRole, organizationPolicy } from './policy';
import { rowColumns } from './rows';

export const signatureLive = pgTable(
	'signature_live',
	{
		...rowColumns(),
		/** Whose signature: `team:<Team record id>` or `mailbox:<slug>`. */
		owner: text('owner').notNull(),
		/** The made photo's file in the store's signatures folder. */
		photo: text('photo'),
		banner: jsonb('banner').$type<LiveBannerType>(),
		/**
		 * The company banner, as the glossary names it. Its column keeps the name it was made with, `fallback`:
		 * dev.app reads the same database, where nothing is renamed, so only the code calls it `company`.
		 */
		company: jsonb('fallback').$type<LiveBannerType>(),
		campaigns: jsonb('campaigns').$type<LiveCampaignType[]>().default([]).notNull()
	},
	(table) => [
		uniqueIndex('signature_live_owner_idx').on(table.organizationId, table.owner),
		organizationPolicy('signature_live'),
		pgPolicy('signature_live read by anyone', { for: 'select', to: appRole, using: sql`true` })
	]
).enableRLS();
