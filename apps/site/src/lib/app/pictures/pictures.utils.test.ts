// The website's heavy pictures as lighter copies (#574): what a Sheet names is shown as a copy of its own when the file
// weighs over 300 KB, and as the file itself when it is light. The folders the Sheets name pictures in are read as
// they are, so a heavy picture added to one without a copy fails here.
import { readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vite-plus/test';
import { toPicturesLighter } from './pictures.utils';

const STATIC = fileURLToPath(new URL('../../../../../../packages/ui/static/', import.meta.url));
const HEAVY_BYTES = 300 * 1024;

// Every WebP over 300 KB in the folders the services and team Sheets name pictures in, by its address on the site.
function readHeavy() {
	const heavy: string[] = [];
	for (const folder of ['services', 'team'])
		for (const name of readdirSync(`${STATIC}${folder}`))
			if (name.endsWith('.webp') && statSync(`${STATIC}${folder}/${name}`).size > HEAVY_BYTES)
				heavy.push(`/${folder}/${name}`);
	return heavy;
}

describe('toPicturesLighter', () => {
	it('shows each picture over 300 KB as a lighter copy of its own, never the file itself', () => {
		const heavy = readHeavy();
		expect(heavy).toContain('/services/ballast-water-testing.webp');
		expect(heavy).toContain('/team/hector-ramirez.webp');

		const shown = heavy.map((address) => toPicturesLighter(address));

		for (const address of shown) {
			expect(address).toBeTruthy();
			expect(address).not.toMatch(/^\/(services|team)\//);
		}
		expect(new Set(shown).size).toBe(heavy.length);
	});

	it('shows a light picture as the file itself', () => {
		expect(toPicturesLighter('/services/road-transport.webp')).toBe(
			'/services/road-transport.webp'
		);
		expect(toPicturesLighter('/team/duncan-cooke.webp')).toBe('/team/duncan-cooke.webp');
	});

	it('leaves an address it does not know as it is', () => {
		expect(toPicturesLighter('https://example.com/services/dunnage-removal.webp')).toBe(
			'https://example.com/services/dunnage-removal.webp'
		);
		expect(toPicturesLighter('')).toBe('');
	});
});
