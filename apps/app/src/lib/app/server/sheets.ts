// The signature Sheets (#354): the Google Sheets the website's signatures are kept in, read whole through Sheetari.
// They fill in what the app does not hold yet (the shared addresses under a person, the company's social links) and
// give the shared mailboxes and the Google Drive photos and banners to pick from.
import { SHEETS } from '#lib/app/signature/signature.constants.js';
import { NO_SHEETS, type SheetsType, toSheets } from '#lib/app/signature/signature.utils.js';

// The Sheets change rarely and are read whole, so one read serves every signature for a few minutes; a failed read
// is tried again sooner.
const SHEETS_MS = 5 * 60 * 1000;
const FAILED_SHEETS_MS = 30 * 1000;
const FETCH_TIMEOUT_MS = 8000;
let kept: { at: number; ms: number; sheets: Promise<SheetsType> } | undefined;

async function readSheet(send: typeof fetch, sheet: string, tab: string) {
	const response = await send(`${SHEETS.api}/${sheet}/${tab}`, {
		signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
	});
	if (!response.ok) throw new Error(`Sheetari answered ${response.status} for ${tab}.`);
	return response.json() as Promise<unknown>;
}

/**
 * Whether the Sheets were read: a read that failed gives nothing from them (`NO_SHEETS` itself), so whoever keeps
 * something the Sheets list, such as the shared mailboxes a campaign names, can tell "none" from "not known just now".
 */
export function isSheetsRead(sheets: SheetsType) {
	return sheets !== NO_SHEETS;
}

/** The signature Sheets, read whole; nothing from them when they cannot be read. */
export function readSheets(send: typeof fetch, now = Date.now()): Promise<SheetsType> {
	if (kept && now - kept.at < kept.ms) return kept.sheets;
	const entry = { at: now, ms: SHEETS_MS, sheets: Promise.resolve(NO_SHEETS) };
	entry.sheets = Promise.all([
		readSheet(send, SHEETS.people, 'person'),
		readSheet(send, SHEETS.people, 'group'),
		readSheet(send, SHEETS.people, 'banner'),
		readSheet(send, SHEETS.people, 'profile'),
		readSheet(send, SHEETS.social, 'social')
	]).then(
		([people, mailboxes, banners, profiles, social]) =>
			toSheets({ people, mailboxes, banners, profiles, social }),
		() => {
			entry.ms = FAILED_SHEETS_MS;
			return NO_SHEETS;
		}
	);
	kept = entry;
	return entry.sheets;
}
