// The Banner library (#625; Justin, 2026-12-03): the plain rules, tested beside. Banners live in the app in three
// folders: `banner` (general, any name, no date), `campaign` (one time, a full date) and `yearly` (every year, a month
// and day). An Admin gives a banner its folder, name, event date, version and default link, and the app builds its file
// name: lowercase, a dash between words, an underscore between parts, the event's own date first for a dated one, the
// first version with no ending (`2026-06-16_breakbulk-europe.png`, `12-25_christmas_v2.png`, `new-website.png`). The
// go address names no organization, so a folder and file name are one banner's in the whole table, and a name taken
// in its folder is refused. A library banner answers at `/email/banners/<folder>/<file>` (lib/app/server/go.ts), is picked
// as `library:<id>`, and its picture is made from its kept upload. The approved Google Drive banners are copied into it
// once (`BANNER_COPIES`, lib/app/server/banner.ts); Google Drive and the Sheet are still read as before.
import { LIBRARY, LIBRARY_PICTURES } from './signature.constants';
import { toLiveDate } from './signature.live';
import { toSignatureName } from './signature.name';
import type {
	BannerDraftType,
	BannerFolderType,
	ChoiceType,
	LibraryBannerType
} from './signature.types';
import { toSignatureLink } from './signature.utils';

/** The library's three folders in the order they are listed, each with its name and what goes in it. */
export const BANNER_FOLDERS: { folder: BannerFolderType; label: string; note: string }[] = [
	{ folder: 'banner', label: 'Banner', note: 'Any time, no date' },
	{ folder: 'campaign', label: 'Campaign', note: 'One time, on its event’s day' },
	{ folder: 'yearly', label: 'Yearly', note: 'Every year, on a month and day' }
];

/** The highest version a banner takes. */
const LAST_VERSION = 99;

/**
 * The Google Drive banners copied into the library once (Justin approved the names, 2026-12-03), by the file name the
 * Sheet's banner tab gives each: its folder, name, event date and version, which build its file name. Each keeps the
 * link the Sheet gives it. `tl-americas-miami.png`, the small copy of the Miami banner, is not copied.
 */
export const BANNER_COPIES: (Omit<BannerDraftType, 'link'> & { drive: string })[] = [
	{ drive: 'breakbulk-2026.png', folder: 'banner', name: 'breakbulk 2026', date: '', version: 1 },
	{ drive: 'new-website.png', folder: 'banner', name: 'new website', date: '', version: 1 },
	{
		drive: 'trident-cubed-map.png',
		folder: 'banner',
		name: 'trident cubed map',
		date: '',
		version: 1
	},
	{
		drive: 'tl-americas-miami-2x.png',
		folder: 'campaign',
		name: 'tl americas miami',
		date: '2025-11-11',
		version: 1
	},
	{
		drive: 'breakbulk-2026-middle-east.png',
		folder: 'campaign',
		name: 'breakbulk middle east',
		date: '2026-02-04',
		version: 1
	},
	{
		drive: 'joc-conf-nola.png',
		folder: 'campaign',
		name: 'joc conf nola',
		date: '2026-04-20',
		version: 1
	},
	{
		drive: 'breakbulk-2026-europe.png',
		folder: 'campaign',
		name: 'breakbulk europe',
		date: '2026-06-16',
		version: 1
	},
	{
		drive: '2026-breakbulk-europe.png',
		folder: 'campaign',
		name: 'breakbulk europe',
		date: '2026-06-16',
		version: 2
	},
	{
		drive: 'breakbulk-2026-americas.png',
		folder: 'campaign',
		name: 'breakbulk americas',
		date: '2026-09-22',
		version: 1
	},
	{
		drive: 'breakbulk-2026-asia.png',
		folder: 'campaign',
		name: 'breakbulk asia',
		date: '2026-11-18',
		version: 1
	}
];

function isFolder(folder: string): folder is BannerFolderType {
	return BANNER_FOLDERS.some((each) => each.folder === folder);
}

// A name's words as they go in a file name (`toSignatureName`'s kebab-case), or none when it has no letter or digit.
function toWords(name: string) {
	const plain = name.normalize('NFD').replace(/\p{M}/gu, '');
	return /[a-z0-9]/i.test(plain) ? toSignatureName(name) : '';
}

/**
 * A banner's event date as its folder keeps it: a campaign's full date (`2026-06-16`), a yearly one's month and day
 * (`12-25`, from either form, any year), none for a general banner or a date that is not a real one.
 */
export function toBannerDate({ folder, date }: Pick<BannerDraftType, 'folder' | 'date'>) {
	const day = date.trim();
	if (folder === 'campaign') return toLiveDate(day) ? day : null;
	if (folder !== 'yearly') return null;
	const monthDay = day.length === 10 ? day.slice(5) : day;
	// A leap year, so 02-29 is a real month and day.
	return toLiveDate(`2000-${monthDay}`) ? monthDay : null;
}

/**
 * The file name the app builds for a banner: its event date first for a dated one, then its name in lowercase with a
 * dash between words, then `_v<version>` from the second version on (`2026-06-16_breakbulk-europe_v2.png`). Nothing
 * until it has a name and, in a dated folder, a real date.
 */
export function toBannerFile(draft: Omit<BannerDraftType, 'link'>) {
	const words = toWords(draft.name);
	const date = toBannerDate(draft);
	if (!words || (draft.folder !== 'banner' && !date)) return '';
	const version = draft.version > 1 ? `_v${draft.version}` : '';
	return `${date ? `${date}_` : ''}${words}${version}.png`;
}

/**
 * Why a banner cannot be added as it is, in the order its window asks: its folder, its name, its event date for a
 * dated one, its version, its link, and a file name already taken in its folder (`taken`, the banners there are).
 * Nothing when it can.
 */
export function toBannerProblem(
	draft: BannerDraftType,
	taken: { folder: string; file: string }[] = []
) {
	if (!isFolder(draft.folder)) return 'Pick the banner’s folder.';
	if (!toWords(draft.name)) return 'Give the banner a name.';
	if (draft.folder !== 'banner' && !toBannerDate(draft)) {
		return draft.folder === 'yearly'
			? 'Pick the month and day of its event.'
			: 'Pick the day of its event.';
	}
	if (!Number.isInteger(draft.version) || draft.version < 1 || draft.version > LAST_VERSION) {
		return `The version is a whole number from 1 to ${LAST_VERSION}.`;
	}
	if (!draft.link.trim()) return 'Give the banner its link.';
	if (!toSignatureLink(draft.link)) return 'That banner link is not an address.';
	const file = toBannerFile(draft);
	if (taken.some((each) => each.folder === draft.folder && each.file === file)) {
		return `${file} is already in the ${draft.folder} folder. Give it another name or version.`;
	}
	return '';
}

/** How a library banner is named as a pick: `library:<id>`. */
export function toBannerPick(id: string) {
	return `${LIBRARY}${id}`;
}

/** The library banner a pick names, by its id; nothing for any other pick. */
export function toBannerId(source: string) {
	return source.startsWith(LIBRARY) ? source.slice(LIBRARY.length) : undefined;
}

/** Where a library banner answers, to anyone: `/email/banners/<folder>/<file>`. */
export function toBannerAddress(folder: BannerFolderType, file: string) {
	return `${LIBRARY_PICTURES}${folder}/${file}`;
}

/** A library banner as a banner to pick: by its file name, its small picture at its own address, and its link. */
export function toBannerChoice(banner: LibraryBannerType): ChoiceType {
	return {
		source: toBannerPick(banner.id),
		label: banner.file,
		preview: toBannerAddress(banner.folder, banner.file),
		link: banner.link
	};
}

/**
 * What a picked banner's picture is made from: a library banner's kept upload, any other pick itself. A library pick
 * that is not in `library` is left as it is, which no picture is made from.
 */
export function toBannerSource(source: string, library: LibraryBannerType[]) {
	const id = toBannerId(source);
	return (id && library.find((each) => each.id === id)?.source) || source;
}

/** The library as its list shows it: each folder in order, with its name and its banners by file name. */
export function toBannerFolders(library: LibraryBannerType[]) {
	return BANNER_FOLDERS.map(({ folder, label }) => ({
		folder,
		label,
		banners: library
			.filter((each) => each.folder === folder)
			.toSorted((left, right) => left.file.localeCompare(right.file))
	}));
}
