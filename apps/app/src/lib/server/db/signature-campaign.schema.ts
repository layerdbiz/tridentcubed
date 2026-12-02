// Campaigns and the company banner (#603, #606; Justin, 2026-12-02): the banners an Admin sets for email
// signatures. A row is one of three kinds. `default` is the company banner: the banner and link every signature
// shows when it has no banner of its own, at most one row per organization that is not deleted; with none, the
// Trident Cubed map (`DEFAULT_BANNER`). `once` and `yearly` are Campaigns (#607): a banner that covers the
// signatures it is for from its first day to its last, once or every year.
//
// `banner` is what the picture is made from, as a choice names it: a company banner in the Email Banners folder
// (`drive:<file id>`) or a picture uploaded for it (`upload:<file>`). `starts_on` and `ends_on` are days,
// `YYYY-MM-DD` on the team's clock, empty for the company banner. A Campaign is for everyone but those left out
// (`is_everyone`, `left_out`) or only for those picked (`picked`), each named as a live record names its owner
// (`team:<Team record id>`, `mailbox:<slug>`); `rank` says which of two Campaigns of one kind wins where they clash,
// the higher. Removing one sets its deleted time. Only an Admin writes it (the one permission check,
// `checkSignature`); Row Level Security keeps the table to the acting organization.
// Added whole, nothing renamed or removed, so dev.app reads the database as before.
import { sql } from 'drizzle-orm';
import { boolean, integer, jsonb, pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core';
import { organizationPolicy } from './policy';
import { rowColumns } from './rows';

export const signatureCampaign = pgTable(
	'signature_campaign',
	{
		...rowColumns(),
		/** `default` for the company banner; `once` or `yearly` for a Campaign. */
		kind: text('kind').notNull(),
		name: text('name').default('').notNull(),
		/** What its picture is made from: `drive:<file id>` or `upload:<file>`. */
		banner: text('banner').notNull(),
		link: text('link').default('').notNull(),
		startsOn: text('starts_on'),
		endsOn: text('ends_on'),
		isEveryone: boolean('is_everyone').default(true).notNull(),
		picked: jsonb('picked').$type<string[]>().default([]).notNull(),
		leftOut: jsonb('left_out').$type<string[]>().default([]).notNull(),
		rank: integer('rank').default(0).notNull()
	},
	(table) => [
		uniqueIndex('signature_campaign_default_idx')
			.on(table.organizationId)
			.where(sql`kind = 'default' and deleted_at is null`),
		organizationPolicy('signature_campaign')
	]
).enableRLS();
