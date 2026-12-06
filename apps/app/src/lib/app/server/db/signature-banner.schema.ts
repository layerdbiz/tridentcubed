// The Banner library (#625; Justin, 2026-12-03): the banners an Admin uploads and names in the app, one row each. A
// banner sits in one folder (`banner`, `campaign` or `yearly`) under the file name the app builds from its event date,
// name and version (signature.banner.ts), with its default link. `source` is what its picture is made from, the upload
// kept untouched (`upload:<file>`); `copied_from` is the Google Drive file a copied one came from, by the name the
// Sheet's banner tab gives it, so each approved copy is made once; `made` is its made PNG in the store's signatures
// folder, which `/email/banners/<folder>/<file>` answers. A library file is never replaced: a new version is a new row.
//
// The go address names no organization, so a folder and file name are one row's in the whole table (the unique
// index). Two policies, as `signature_live` has: the organization reads and writes its own rows, and anyone reads a
// row (`signature_banner read by anyone`), since a reader's mail app asks for the picture signed out and the public
// route reads its row as nobody through the claims helper (lib/app/server/banner.ts). Added whole, nothing renamed or
// removed, so dev.app reads the database as before.
import { sql } from 'drizzle-orm';
import { integer, pgPolicy, pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core';
import { appRole, organizationPolicy } from './policy';
import { rowColumns } from './rows';

export const signatureBanner = pgTable(
	'signature_banner',
	{
		...rowColumns(),
		/** `banner`, `campaign` or `yearly`. */
		folder: text('folder').notNull(),
		/** The name as the Admin typed it. */
		name: text('name').notNull(),
		/** The event's date: `YYYY-MM-DD` for a campaign banner, `MM-DD` for a yearly one, none for a general one. */
		eventDate: text('event_date'),
		version: integer('version').default(1).notNull(),
		/** The file name built from the rest, `2026-06-16_breakbulk-europe.png`. */
		file: text('file').notNull(),
		link: text('link').default('').notNull(),
		/** What its picture is made from: the kept upload, `upload:<file>`. */
		source: text('source').notNull(),
		/** The Google Drive file a copied banner came from, by its Sheet name; none for an upload. */
		copiedFrom: text('copied_from'),
		/** Its made PNG's file in the store's signatures folder. */
		made: text('made').notNull()
	},
	(table) => [
		uniqueIndex('signature_banner_file_idx').on(table.folder, table.file),
		uniqueIndex('signature_banner_copied_idx')
			.on(table.organizationId, table.copiedFrom)
			.where(sql`copied_from is not null`),
		organizationPolicy('signature_banner'),
		pgPolicy('signature_banner read by anyone', { for: 'select', to: appRole, using: sql`true` })
	]
).enableRLS();
