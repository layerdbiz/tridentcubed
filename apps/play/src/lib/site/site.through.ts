// A page on another site passed through play (#653; Justin, 2026-12-05). A browser lets no page measure one from
// another site, and Justin wants no script added to his sites to measure them, so play's server fetches the page and
// sends it from play's own address (`/through/<host>/<path>`). The frame then holds a page of play's own, which play
// measures, sizes and moves like any other, at every width and after every link pressed inside it. Only a public
// site on https is passed through: the viewer's own computer, and a page that needs its sign-in, cannot be.
//
// The page is sent as the site sends it, with its addresses that start at the site's root (`/photos/a.webp`)
// written to start at its place on play. Pictures, video and documents are sent straight from the site, so play
// passes through only what the page needs to be read and measured: the page, its styles, its scripts and fonts.

/** Where play keeps the pages it passes through. */
export const THROUGH = '/through';

/** Files a page shows as they are, sent straight from their site rather than through play. */
const MEDIA = /\.(?:avif|bmp|gif|ico|jpe?g|png|svg|webp|mp4|m4v|mov|webm|mp3|ogg|wav|pdf)$/i;

/** A host that is a site on the internet: a name with a dot, never a number address or the viewer's own computer. */
export function isPublicHost(host: string): boolean {
	const name = host.toLowerCase();
	if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(name)) return false;
	if (/^\d+(\.\d+){3}$/.test(name)) return false;
	return !/(^|\.)(localhost|local|internal|lan|home|test|invalid|example)$/.test(name);
}

/** The address to load `address` from through play, or null when it is not a public site on https. */
export function toThrough(address: string): string | null {
	let url: URL;
	try {
		url = new URL(address);
	} catch {
		return null;
	}
	if (url.protocol !== 'https:' || url.port || !isPublicHost(url.hostname)) return null;
	return `${THROUGH}/${url.hostname}${url.pathname}${url.search}${url.hash}`;
}

/** The site's own address for a path of play's pass-through, or null when the path is not one. */
export function fromThrough(path: string): URL | null {
	const found = /^\/through\/([^/?#]+)(.*)$/.exec(path);
	if (!found || !isPublicHost(found[1])) return null;
	try {
		return new URL(`https://${found[1]}${found[2] || '/'}`);
	} catch {
		return null;
	}
}

/** True for a picture, video or document, which is sent straight from its site. */
export function isMedia(pathname: string): boolean {
	return MEDIA.test(pathname);
}

/** A page's addresses that start at its site's root, written to start at its place on play. */
export function toThroughHtml(html: string, host: string): string {
	const root = `${THROUGH}/${host}/`;
	return toThroughCss(
		html
			.replace(/(\s(?:href|src|action|poster)\s*=\s*)(["'])\/(?!\/)/gi, `$1$2${root}`)
			.replace(
				/(\ssrcset\s*=\s*)(["'])([^"']*)\2/gi,
				(_, name: string, quote: string, list: string) =>
					`${name}${quote}${list.replace(/(^|,\s*)\/(?!\/)/g, `$1${root}`)}${quote}`
			),
		host
	);
}

/** A style sheet's addresses that start at its site's root, written to start at its place on play. */
export function toThroughCss(css: string, host: string): string {
	const root = `${THROUGH}/${host}/`;
	return css
		.replace(/url\((\s*["']?)\/(?!\/)/gi, `url($1${root}`)
		.replace(/(@import\s+)(["'])\/(?!\/)/gi, `$1$2${root}`);
}

/** Where a link pressed in a passed-through page goes: on in the frame, or away in a new tab. */
export type ThroughLinkType = { href: string; isAway: boolean };

/**
 * Where a link in a page passed through play goes. A link on the same site (`/privacy`, the site's own full address,
 * or the same name with or without `www.`) stays in the frame, through play, so the next page is measured too; a link
 * to another site opens there in a new tab. Null leaves the press to the page: a link to a place on the same page, a
 * phone number or an email.
 */
export function toThroughLink(href: string, here: string): ThroughLinkType | null {
	let url: URL;
	let at: URL;
	try {
		at = new URL(here);
		url = new URL(href, at);
	} catch {
		return null;
	}
	if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
	const site = fromThrough(at.pathname);
	if (!site) return null;

	if (url.origin === at.origin) {
		if (url.pathname.startsWith(`${THROUGH}/`)) {
			const isSamePage = url.pathname === at.pathname && url.search === at.search;
			return isSamePage ? null : { href: `${url.pathname}${url.search}${url.hash}`, isAway: false };
		}
		return {
			href: `${THROUGH}/${site.hostname}${url.pathname}${url.search}${url.hash}`,
			isAway: false
		};
	}
	const through = isSameSite(url.hostname, site.hostname) ? toThrough(url.href) : null;
	return through ? { href: through, isAway: false } : { href: url.href, isAway: true };
}

/** The same site: the same name, with or without `www.` in front. */
function isSameSite(one: string, other: string): boolean {
	const bare = (host: string) => host.toLowerCase().replace(/^www\./, '');
	return bare(one) === bare(other);
}
