// Any address on the screens (#584; Justin, 2026-12-02: "put in the URL of what I wanted to test, and it would bring
// it up in the light mode screens and the dark mode screens"). The menu's box takes what is typed, this turns it into
// an address a frame can load, and `/site?url=<address>` shows it like any other page of play (#653; Justin,
// 2026-12-05, `/open?u=` before). A page on play's own address is dressed and moves with its other frames like every
// other. A public site on https is passed through play (`site/site.through.ts`), so it is measured like one of play's
// own pages; any other (the viewer's own computer) is drawn as it is sent, since a browser lets no page reach into one
// from elsewhere.
import type { EntryType } from '../catalog/catalog';
import { toThrough } from '../site/site.through';

/** The page of play that shows an address. */
export const SITE_PAGE = '/site';

/**
 * What was typed, as an address to load: `/docs/colors` stays on play, `localhost:5173` is the viewer's own
 * computer, and a bare name (`next.app.tridentcubed.com/projects`) is a site reached safely. Null when it is not
 * an address a page can be loaded from.
 */
export function toAddress(text: string, origin: string): string | null {
	const typed = text.trim();
	if (!typed || /\s/.test(typed)) return null;
	if (typed.startsWith('/')) return typed.startsWith('//') ? null : typed;

	const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(typed);
	const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(typed);
	let url: URL;
	try {
		url = new URL(hasScheme ? typed : `${isLocal ? 'http' : 'https'}://${typed}`);
	} catch {
		return null;
	}
	if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
	if (!url.hostname.includes('.') && url.hostname !== 'localhost') return null;
	// A page of play itself is kept as its path, so it is one of play's own pages again.
	if (url.origin === origin) return `${url.pathname}${url.search}${url.hash}`;
	return url.href;
}

/** True for an address on another site: the frame shows it, and nothing from play reaches into it. */
export function isOutside(address: string): boolean {
	return /^https?:\/\//i.test(address);
}

/** The address as the menu and a device's bar say it: no `https://`, no slash at the end. */
export function toAddressLabel(address: string): string {
	return address.replace(/^https?:\/\//i, '').replace(/\/$/, '') || '/';
}

/** The page of play that shows `address`, said as it is typed: `/site?url=tridentcubed.com/about`. */
export function toSiteHref(address: string): string {
	const short = address.replace(/^https:\/\//i, '').replace(/(.)\/$/, '$1');
	const said = encodeURIComponent(short).replace(/%2F/g, '/').replace(/%3A/g, ':');
	return `${SITE_PAGE}?url=${said}`;
}

/** The address as an entry the board shows: one page, with no versions, passed through play when it can be. */
export function toAddressEntry(address: string): EntryType {
	return {
		kind: 'address',
		slug: address,
		label: toAddressLabel(address),
		path: [],
		href: toSiteHref(address),
		options: [{ slug: 'main', label: 'Main', url: toThrough(address) ?? address }]
	};
}

/** The addresses opened before, the newest first, with the one just opened put at the front. */
export function toRecent(recent: string[], address: string, most = 5): string[] {
	return [address, ...recent.filter((each) => each !== address)].slice(0, most);
}
