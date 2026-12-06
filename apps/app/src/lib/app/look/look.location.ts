// Where a record is, read from its one Location (#320). A record keeps the place exactly as it was picked or typed,
// street and all, so its pin sits on the real spot; every view shows only `whereOf` it, "Houston, TX, USA" (#548),
// and only a facility's or a company's own record and its stop page print the whole address. A person's address
// shows nowhere. The parts come from the saved place when the text was picked (the lookup read them once,
// `place.parts`), and anything the lookup left empty is read from the text; text typed by hand is read by the
// library's address reader, which remembers each line. Either way a view only reads.
import { toAddressParts, toCityState, type AddressPartsType } from '@layerd/ui';
import { SvelteMap } from 'svelte/reactivity';
import type { MapPlaceType } from '#lib/app/map/map.data.js';

// The parts of every saved place that has them, by its name in lower case.
const KNOWN = new SvelteMap<string, AddressPartsType>();

// A zip and its locality on the last line, after a street, with no country after them: "91899 Veracruz".
const ZIP_LOCALITY = /^(\d[\d-]{3,9})\s+(\D.*)$/;
// A region shows only as a short letter code: "TX", "QC", "TAM". A name ("Region of Southern Denmark") or a number
// ("11" for Seoul) means nothing on a line this short, so it is left out.
const REGION_CODE = /^[A-Z]{1,3}$/;
const UNITED_STATES = 'US';
// The two countries shown by their short name; every other country by its common English name.
const SHORT_NAMES: Record<string, string> = { US: 'USA', GB: 'UK' };
// Regions that are one city, so the city already says it: Hamburg, Berlin and Bremen.
const CITY_REGIONS = new Set(['DE-HH', 'DE-BE', 'DE-HB']);
// The United States' states and DC, so "Houston, TX" typed with no country reads as the United States.
const US_STATES = new Set(
	'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(
		' '
	)
);
// Spellings of a country the browser's names do not give.
const ALIASES: Record<string, string> = {
	'united states of america': 'US',
	usa: 'US',
	'u.s.a.': 'US',
	'u.s.': 'US',
	uk: 'GB',
	'great britain': 'GB',
	england: 'GB',
	'republic of korea': 'KR',
	korea: 'KR'
};
// Codes no longer in use, whose names a current country now has: East Germany's "Germany", and others.
const RETIRED = new Set(['BU', 'CS', 'DD', 'FX', 'NT', 'SU', 'TP', 'YD', 'YU', 'ZR']);
// The languages whose country names are known, so "Deutschland" and "México" read as their country too.
const LANGUAGES = ['en', 'es', 'de', 'fr', 'pt', 'nl', 'da', 'it'];

let codes: Map<string, string> | undefined;

function keyOf(text: string) {
	return text.trim().toLowerCase();
}

// Every country's name in the known languages, by its two-letter code: built once, on first use.
function toCodes() {
	const found = new Map<string, string>(Object.entries(ALIASES));
	const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
	for (const language of LANGUAGES) {
		const names = new Intl.DisplayNames([language], { type: 'region', fallback: 'none' });
		for (const first of letters)
			for (const second of letters) {
				const code = `${first}${second}`;
				const name = RETIRED.has(code) ? undefined : names.of(code);
				if (name && !found.has(keyOf(name))) found.set(keyOf(name), code);
			}
	}
	return found;
}

/** A country's two-letter code from any of its names ("United States of America", "México"), or '' when unknown. */
export function countryCodeOf(country: string) {
	if (!country.trim()) return '';
	codes ??= toCodes();
	return codes.get(keyOf(country)) ?? '';
}

// A country's name from its code: its common English name, USA and UK for those two.
function toCountryName(code: string) {
	return SHORT_NAMES[code] ?? new Intl.DisplayNames(['en'], { type: 'region' }).of(code) ?? code;
}

/** A country as every view writes it: its common English name, USA and UK for those two. */
export function countryNameOf(country: string) {
	const code = countryCodeOf(country);
	return code ? toCountryName(code) : country.trim();
}

// The parts read from the text, with the last line read as a zip and its locality when nothing else gave one.
function readOf(text: string): AddressPartsType {
	const parts = toAddressParts(text);
	// A line that is only a country's name ("Mexico") is the country, not a locality.
	if (parts.city && !parts.state && !parts.country && countryCodeOf(parts.city))
		return { ...parts, city: '', country: parts.city };
	if (parts.city) return parts;
	const lines = text
		.split(',')
		.map((line) => line.trim())
		.filter(Boolean);
	const match = lines.length >= 2 ? (lines.at(-1) ?? '').match(ZIP_LOCALITY) : null;
	if (!match) return parts;
	return {
		...parts,
		zip: parts.zip || match[1],
		city: match[2],
		street: lines.slice(0, -1).join(', ')
	};
}

/** Remembers the parts of saved places, as they load or one is picked. */
export function knowPlaces(places: MapPlaceType[]) {
	for (const place of places) if (place.parts) KNOWN.set(keyOf(place.name), place.parts);
}

/** Every part of a location: the saved place's where it has them, the rest read from the text. */
export function partsOf(text: string): AddressPartsType {
	const read = readOf(text ?? '');
	const saved = KNOWN.get(keyOf(text ?? ''));
	if (!saved) return read;
	return {
		zip: saved.zip || read.zip,
		city: saved.city || read.city,
		state: saved.state || read.state,
		street: saved.street || read.street,
		country: saved.country || read.country
	};
}

/**
 * What every view shows of a location (#548): its locality written out, its region as a short code and its country,
 * "Houston, TX, USA", "Altamira, TAM, Mexico", "London, UK". Never the street.
 */
export function whereOf(text: string) {
	const { city, state, country } = partsOf(text ?? '');
	const region = state.trim().toUpperCase();
	const code = countryCodeOf(country) || (US_STATES.has(region) ? UNITED_STATES : '');
	const name = code ? toCountryName(code) : country.trim();
	const isRegionShown =
		REGION_CODE.test(region) &&
		region !== city.trim().toUpperCase() &&
		!CITY_REGIONS.has(`${code}-${region}`) &&
		code !== 'GB';
	const isNameShown = Boolean(name) && keyOf(name) !== keyOf(city);
	return [city.trim(), isRegionShown ? region : '', isNameShown ? name : '']
		.filter(Boolean)
		.join(', ');
}

/**
 * The older short form, "Houston, TX" or "London, United Kingdom", which is how the places saved before #320 are
 * named; it finds a hand-typed address its city's pin. Views show `whereOf`.
 */
export function cityStateOf(text: string) {
	return toCityState(partsOf(text ?? ''));
}
