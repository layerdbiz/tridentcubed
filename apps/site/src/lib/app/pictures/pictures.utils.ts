// The website's heavy pictures as lighter copies (#574). SvelteKit's image tool, enhanced-img, makes a WebP of each at
// most 1,200 pixels wide when the site is built, a tenth of the bytes or less, with its name hashed so a browser keeps
// it a year; #483 did the same for the app's covers. The files themselves stay as they are, for the app and the emails
// that name them. A Sheet names a picture by its address on the site (`/services/dunnage-removal.webp`): every WebP
// over 300 KB in the folders the Sheets name pictures in is here, and the test fails when one is missing. The others
// are light already; a copy of them would save little, so they are shown as they are.
const LIGHTER_COPIES = new Map(
	Object.entries(
		import.meta.glob<string>(
			'@layerd/ui/static/{services/ballast-water-testing.webp,services/digital-reporting.webp,services/dunnage-removal.webp,services/project-cargo.webp,team/hector-ramirez.webp}',
			{ eager: true, import: 'default', query: { w: 1200, format: 'webp' } }
		)
	).map(([path, address]) => [path.slice(path.lastIndexOf('/static/') + '/static'.length), address])
);

/** A picture's address as the website shows it: its lighter copy when it has one, else the address itself. */
export function toPicturesLighter(address: string) {
	return LIGHTER_COPIES.get(address) ?? address;
}
