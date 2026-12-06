import { describe, expect, it } from 'vite-plus/test';
import {
	createFollower,
	columnsFitOf,
	reportColumnsOf,
	contentLinesOf,
	flowOf,
	heightOf,
	lineSizeOf,
	markOf,
	paginate,
	partSpansOf,
	photoPagesOf,
	sheetsOf,
	rangeOf,
	spanOf,
	stageNumbersOf,
	targetOf
} from './report.flow';
import { spotsOf } from '#lib/app/photo/photo.attachments.js';

describe('paginate', () => {
	it('keeps everything on one page while it fits', () => {
		expect(paginate([100, 200, 300], 600)).toEqual([[0, 1, 2]]);
	});

	it('starts another page with the block that would not fit', () => {
		expect(paginate([300, 200, 200, 100], 600)).toEqual([
			[0, 1],
			[2, 3]
		]);
	});

	it('gives a block taller than a page a page of its own', () => {
		expect(paginate([100, 900, 100], 600)).toEqual([[0], [1], [2]]);
	});

	it('moves a heading on with the block after it, so it never ends a page', () => {
		const heights = [500, 40, 200];

		expect(paginate(heights, 600, [false, true, false])).toEqual([[0], [1, 2]]);
	});

	it('makes one empty page for a section with nothing in it', () => {
		expect(paginate([], 600)).toEqual([[]]);
	});

	it('leaves room for what a block says again when it opens a page (a table row under its headings)', () => {
		// Four rows of 200 fit three to a page of 600; with 100 of headings said again, the second page holds two.
		const heights = [200, 200, 200, 200, 200, 200];
		const leads = [0, 100, 100, 100, 100, 100];

		expect(paginate(heights, 600)).toEqual([
			[0, 1, 2],
			[3, 4, 5]
		]);
		expect(paginate(heights, 600, [], leads)).toEqual([[0, 1, 2], [3, 4], [5]]);
	});
});

// Justin, 2026-11-19: the Project Report's Cargo Description began at a page's foot and left only its totals on
// the next page. A part that would run over starts on a new page.
describe('paginate, with parts that stay whole', () => {
	// A heading of 40 opens each part: one of 300, one of 200, one of three rows of 100.
	const heights = [40, 260, 40, 160, 40, 100, 100, 100];
	const starts = [true, false, true, false, true, false, false, false];
	const glued = [true, false, true, false, true, false, false, false];

	it('moves a part that would run over to a new page, whole', () => {
		expect(paginate(heights, 700, glued, [], starts)).toEqual([
			[0, 1, 2, 3],
			[4, 5, 6, 7]
		]);
		// Without parts, the last rows ran over.
		expect(paginate(heights, 700, glued)).toEqual([
			[0, 1, 2, 3, 4, 5],
			[6, 7]
		]);
	});

	it('leaves the parts together on one page when they all fit', () => {
		expect(paginate(heights, 900, glued, [], starts)).toEqual([[0, 1, 2, 3, 4, 5, 6, 7]]);
	});

	it('does not leave a page empty before a part that opens the section', () => {
		expect(paginate([40, 400, 400], 600, [true], [], [true])).toEqual([[0, 1], [2]]);
	});

	it('starts a part longer than a page on a new page, and lets it run on from there', () => {
		const long = [200, 40, 300, 300, 300];

		expect(paginate(long, 600, [false, true], [], [false, true])).toEqual([[0], [1, 2], [3, 4]]);
	});

	it('counts what comes before the first part as the page it shares', () => {
		// An opening paragraph of 100, then two parts of 300 on a page of 600: the second moves on.
		expect(
			paginate([100, 40, 260, 40, 260], 600, [], [], [false, true, false, true, false])
		).toEqual([
			[0, 1, 2],
			[3, 4]
		]);
	});
});

// Justin, 2026-11-23: the Disclaimer's points in two columns, "We need to not allow this white space gap here."
describe('reportColumnsOf', () => {
	it('shares the points out so both columns end as level as they can, each in its own order', () => {
		const [left, right] = reportColumnsOf([40, 10, 10, 20, 20]);

		expect(left).toEqual([0, 1]);
		expect(right).toEqual([2, 3, 4]);
	});

	it('may move a point to the other side to level them', () => {
		// In order, the closest cut is 30 against 50; taking the third point left and the second right makes 40 and 40.
		const [left, right] = reportColumnsOf([30, 30, 10, 10]);

		expect(left).toEqual([0, 2]);
		expect(right).toEqual([1, 3]);
	});

	it('always opens the left column with the first point', () => {
		expect(reportColumnsOf([10, 50])[0]).toEqual([0]);
		expect(reportColumnsOf([10])).toEqual([[0], []]);
		expect(reportColumnsOf([])).toEqual([[], []]);
	});

	it('cuts a very long list in its own order', () => {
		const heights = Array.from({ length: 20 }, () => 10);

		expect(reportColumnsOf(heights)).toEqual([
			heights.slice(0, 10).map((_, index) => index),
			heights.slice(10).map((_, index) => index + 10)
		]);
	});
});

// Justin, 2026-11-19: "the disclaimer page is the only page that you absolutely cannot by any means make into two
// pages"; 2026-11-22: only the bullets shrink to fit.
describe('columnsFitOf', () => {
	it('leaves points that fit at their own size', () => {
		expect(columnsFitOf(() => [100, 100, 100, 100], 200)).toBe(1);
	});

	it('draws them just small enough for the taller column to fit', () => {
		const fit = columnsFitOf(() => [100, 100, 100, 100], 150);

		expect(fit).toBeLessThanOrEqual(0.75);
		expect(fit).toBeGreaterThan(0.749);
	});

	it('counts the points rewrapping shorter when drawn smaller', () => {
		// Each point is a line shorter at three quarters of its size, so the columns fit sooner than size alone says.
		const fit = columnsFitOf(
			(at) => [100, 100, 100, 100].map((each) => (at < 1 ? each - 20 : each)),
			150
		);

		expect(fit).toBeGreaterThan(0.9);
		expect(fit * 160).toBeLessThanOrEqual(150);
	});
});

// Justin, 2026-11-22: the thank-you on one line, its font grown so the text fills its box.
describe('lineSizeOf', () => {
	it('sets the line just inside the room it has', () => {
		const size = lineSizeOf(5000, 500)!;

		expect(size).toBeCloseTo(9.92, 5);
		expect((5000 * size) / 100).toBeLessThanOrEqual(500);
	});

	it('never grows a short line past the largest size', () => {
		expect(lineSizeOf(500, 500)).toBe(14);
	});

	it('gives no size to a line too long to read on one line, or one not measured', () => {
		expect(lineSizeOf(10000, 500)).toBeUndefined();
		expect(lineSizeOf(0, 500)).toBeUndefined();
	});
});

// Justin, 2026-11-19: each stage of the Operations panel wears its number, in the panel and in the Preview, and
// "whenever the order of that changes ... it will automatically update the number".
describe('stageNumbersOf', () => {
	const stage = (isEnabled = true) => ({ isEnabled });

	it('counts the stages in the order they are in: the first is 1, the second 2', () => {
		expect(stageNumbersOf([stage(), stage(), stage()])).toEqual([1, 2, 3]);
	});

	it('gives a stage left out of the report no number, so the report never skips one', () => {
		expect(stageNumbersOf([stage(), stage(false), stage(), stage(false), stage()])).toEqual([
			1,
			undefined,
			2,
			undefined,
			3
		]);
	});

	it('has none for a panel with no stages', () => {
		expect(stageNumbersOf([])).toEqual([]);
	});
});

describe('heightOf', () => {
	it('adds up the blocks on a page', () => {
		expect(heightOf([100, 200, 300], [1, 2])).toBe(500);
	});
});

describe('photoPagesOf', () => {
	const group = (photos: number, layout = 4, isEnabled = true) => ({
		isEnabled,
		layout,
		photos: Array.from({ length: photos })
	});

	it('titles only the first page of the panel; every later page is continued', () => {
		// Two stages: ten photos at four to a page, then three.
		expect(photoPagesOf([group(10), group(3)])).toEqual([
			{ group: 0, part: 0, parts: 3, isContinued: false },
			{ group: 0, part: 1, parts: 3, isContinued: true },
			{ group: 0, part: 2, parts: 3, isContinued: true },
			{ group: 1, part: 0, parts: 1, isContinued: true }
		]);
	});

	it('counts each page of a PDF as a photo, so a long PDF runs on over pages (#327)', () => {
		// A photo, then a three-page PDF, then a video, at four to a page: five spots on two pages.
		const photos = [{}, { kind: 'pdf', pageCount: 3 }, { kind: 'video', duration: 12 }];
		expect(photoPagesOf([{ isEnabled: true, layout: 4, photos }])).toEqual([
			{ group: 0, part: 0, parts: 2, isContinued: false },
			{ group: 0, part: 1, parts: 2, isContinued: true }
		]);
	});

	it('gives a group with no photos yet one page', () => {
		expect(photoPagesOf([group(0)])).toEqual([{ group: 0, part: 0, parts: 1, isContinued: false }]);
	});

	it('leaves out a group that is switched off, so the next one opens the panel', () => {
		expect(photoPagesOf([group(6, 6, false), group(1), group(2, 1)])).toEqual([
			{ group: 1, part: 0, parts: 1, isContinued: false },
			{ group: 2, part: 0, parts: 2, isContinued: true },
			{ group: 2, part: 1, parts: 2, isContinued: true }
		]);
	});

	it('tells every page of a group how many pages the group has (#259)', () => {
		// Michael's Loading Operations on MSC Susanna: twelve photos at six to a page.
		expect(photoPagesOf([group(12, 6)]).map((page) => [page.part, page.parts])).toEqual([
			[0, 2],
			[1, 2]
		]);
	});

	it('prints nothing for a panel with every group switched off', () => {
		expect(photoPagesOf([group(4, 4, false)])).toEqual([]);
	});
});

describe('markOf', () => {
	// Justin, 2026-11-21: two pages both headed "Loading Operations" read the same.
	it('says which of its own pages a group is on, when it has more than one', () => {
		expect(markOf(0, 2)).toBe('(1 of 2)');
		expect(markOf(1, 2)).toBe('(2 of 2)');
		expect(markOf(2, 3)).toBe('(3 of 3)');
	});

	it('says nothing for a group on one page', () => {
		expect(markOf(0, 1)).toBe('');
	});
});

describe('the pages a contents entry covers', () => {
	// The report Justin was looking at: Cover, Table of Contents, Project Report on 3 and 4, then Operations
	// from 7 to 12 with Loading Operations on 8 and 9.
	const pages = [
		{ key: 'cover' },
		{ key: 'contents' },
		{ key: 'report' },
		{ key: 'report' },
		{ key: 'transport' },
		{ key: 'timelog' },
		{ key: 'photos', group: 0 },
		{ key: 'photos', group: 1 },
		{ key: 'photos', group: 1 },
		{ key: 'photos', group: 3 },
		{ key: 'photos', group: 4 },
		{ key: 'photos', group: 5 },
		{ key: 'disclaimer' }
	];

	it('runs from the first page of a section to its last', () => {
		expect(spanOf(pages, (page) => page.key === 'report')).toEqual({ first: 3, last: 4 });
		expect(spanOf(pages, (page) => page.key === 'photos')).toEqual({ first: 7, last: 12 });
		expect(spanOf(pages, (page) => page.key === 'transport')).toEqual({ first: 5, last: 5 });
	});

	it('runs over the pages of one group of a photo panel', () => {
		expect(spanOf(pages, (page) => page.key === 'photos' && page.group === 1)).toEqual({
			first: 8,
			last: 9
		});
	});

	it('has none for something that is on no page', () => {
		expect(spanOf(pages, (page) => page.key === 'damages')).toBeUndefined();
	});

	it('prints as one number on one page, and as where it starts and ends on more', () => {
		expect(rangeOf({ first: 5, last: 5 })).toBe('5');
		expect(rangeOf({ first: 3, last: 4 })).toBe('3-4');
		expect(rangeOf({ first: 7, last: 12 })).toBe('7-12');
	});
});

describe('partSpansOf', () => {
	// A section's pages, each as its blocks: a heading by its words, anything else as nothing.
	const INTRO = undefined;
	const BLOCK = undefined;

	it('gives each headed part the page its heading is on when the section is one page', () => {
		const spans = partSpansOf([[INTRO, 'Personnel', BLOCK, 'Transport', BLOCK, 'Cargo', BLOCK]], 3);
		expect(spans).toEqual({
			Personnel: { first: 3, last: 3 },
			Transport: { first: 3, last: 3 },
			Cargo: { first: 3, last: 3 }
		});
	});

	it('runs a part on to the last page it has anything on', () => {
		// The cargo list starts on the first page and fills the next two.
		const spans = partSpansOf(
			[[INTRO, 'Personnel', BLOCK, 'Transport', BLOCK, 'Cargo', BLOCK], [BLOCK, BLOCK], [BLOCK]],
			3
		);
		expect(spans.Personnel).toEqual({ first: 3, last: 3 });
		expect(spans.Transport).toEqual({ first: 3, last: 3 });
		expect(spans.Cargo).toEqual({ first: 3, last: 5 });
	});

	it('ends a part on the page before, when the next part opens a page', () => {
		const spans = partSpansOf(
			[
				[INTRO, 'Personnel', BLOCK],
				[BLOCK, 'Transport', BLOCK],
				['Cargo', BLOCK]
			],
			3
		);
		expect(spans.Personnel).toEqual({ first: 3, last: 4 });
		expect(spans.Transport).toEqual({ first: 4, last: 4 });
		expect(spans.Cargo).toEqual({ first: 5, last: 5 });
	});

	it('has no part for a section with no heading', () => {
		expect(partSpansOf([[BLOCK, BLOCK]], 3)).toEqual({});
	});
});

describe('targetOf', () => {
	it('opens at the open panel’s page', () => {
		expect(targetOf(3, 0, 9)).toBe(3);
		expect(targetOf(3, 7, 9)).toBe(3);
	});

	it('opens at the page a report link asked for when no panel is open (#216)', () => {
		expect(targetOf(-1, 7, 9)).toBe(6);
	});

	it('holds a page asked for to the pages there are', () => {
		expect(targetOf(-1, 12, 9)).toBe(8);
		expect(targetOf(-1, 5, 0)).toBe(0);
	});

	it('opens at the first page when nothing is asked for', () => {
		expect(targetOf(-1, 0, 9)).toBe(0);
	});
});

describe('createFollower', () => {
	const first = { x: 0, y: 0 };

	it('leaves the pages where the User put them when the same target is worked out again (#234)', () => {
		const follow = createFollower();
		follow(0, first, 70);

		// Fresh rows arrived: the page list was rebuilt, the target is the one it was.
		expect(follow(0, { x: 0, y: 0 }, 70)).toBe('stay');
	});

	it('places the canvas the first time, and again when the header over it changes height', () => {
		const follow = createFollower();

		expect(follow(0, first, 0)).toBe('place');
		expect(follow(0, first, 70)).toBe('place');
		expect(follow(0, first, 70)).toBe('stay');
	});

	it('places the canvas again once the project’s own pages have arrived, so every page is fitted', () => {
		const follow = createFollower();
		follow(0, first, 0, false);

		expect(follow(0, first, 0, true)).toBe('place');
		expect(follow(0, first, 0, true)).toBe('stay');
	});

	it('glides when another panel opens or a report link asks for another page', () => {
		const follow = createFollower();
		follow(0, first, 70);

		expect(follow(3, { x: 0, y: 2670 }, 70)).toBe('glide');
		expect(follow(3, { x: 0, y: 2670 }, 70)).toBe('stay');
	});

	it('glides when the target page sits somewhere else, as when the pages are laid out another way', () => {
		const follow = createFollower();
		follow(3, { x: 0, y: 2670 }, 70);

		expect(follow(3, { x: 1929, y: 0 }, 70)).toBe('glide');
	});
});

describe('flowOf', () => {
	const flows = [
		{ key: 'report' },
		{ key: 'transport' },
		{ key: 'timelog' },
		{ key: 'disclaimer' }
	];
	// A panel's id is the database's (#196), never the section's key.
	const panel = (kind: string) => ({ id: '4a1caf0e-7f2f-4191-b370-83033b081a20', kind });

	it('finds the Time Log’s section by what the panel is, not by its id (#223)', () => {
		expect(flowOf(panel('timelog'), flows)).toEqual({ key: 'timelog' });
	});

	it('finds none for a Time Log with nothing to print', () => {
		expect(flowOf(panel('timelog'), [{ key: 'report' }, { key: 'disclaimer' }])).toBeUndefined();
	});

	it('finds Transport Mode’s section the same way (#225)', () => {
		expect(flowOf(panel('transport'), flows)).toEqual({ key: 'transport' });
	});

	it('finds none for a Transport Mode with no flowing section', () => {
		expect(flowOf(panel('transport'), [{ key: 'report' }, { key: 'timelog' }])).toBeUndefined();
	});

	it('finds none for the panels that print pages of their own', () => {
		expect(flowOf(panel('photos'), flows)).toBeUndefined();
		expect(flowOf(panel('project'), flows)).toBeUndefined();
	});
});

// Justin, 2026-11-24 (#277): the Table of Contents runs on to a continued page, a section and its parts never split.
describe('contentLinesOf', () => {
	const entries = [
		{ title: 'Cover', page: '1', subs: [] },
		{ title: 'Table of Contents', page: '2-3', subs: [] },
		{
			title: 'Damages / Cosmetics',
			page: '22',
			subs: [
				{ title: 'Pre-Cargo Condition', page: '22' },
				{ title: 'Hatch 2', page: '23' }
			]
		}
	];

	it('numbers each section and its parts like an ordered list, one line each', () => {
		expect(contentLinesOf(entries)).toEqual([
			{ number: '1.', title: 'Cover', page: '1', to: 1, isSub: false },
			{ number: '2.', title: 'Table of Contents', page: '2-3', to: 2, isSub: false },
			{ number: '3.', title: 'Damages / Cosmetics', page: '22', to: 22, isSub: false },
			{ number: '3.1', title: 'Pre-Cargo Condition', page: '22', to: 22, isSub: true },
			{ number: '3.2', title: 'Hatch 2', page: '23', to: 23, isSub: true }
		]);
	});

	// #301: a line is a link to its page, in the PDF and in the Preview. One that runs over pages opens the first.
	it('opens the page each line names, the first of a span', () => {
		expect(contentLinesOf(entries).map((line) => line.to)).toEqual([1, 2, 22, 22, 23]);
	});

	it('opens no page from a line that names none', () => {
		expect(contentLinesOf([{ title: 'Ships Particulars', page: '', subs: [] }])[0].to).toBe(0);
	});

	it('moves a section that would not fit whole on to the next page, its parts with it', () => {
		const lines = contentLinesOf(entries);
		const heights = lines.map((line) => (line.isSub ? 20 : 30));

		expect(
			paginate(
				heights,
				120,
				[],
				[],
				lines.map((line) => !line.isSub)
			)
		).toEqual([
			[0, 1],
			[2, 3, 4]
		]);
	});
});

describe('spotsOf', () => {
	it('lays a PDF out as one spot per page, between the photos and videos around it (#327)', () => {
		const photos = [
			{ id: 'a' },
			{ id: 'b', kind: 'pdf', pageCount: 3 },
			{ id: 'c', kind: 'video' },
			// A PDF whose pages are not counted yet still holds one spot.
			{ id: 'd', kind: 'pdf', pageCount: 0 }
		];
		expect(spotsOf(photos).map(({ key, page }) => [key, page])).toEqual([
			['a:1', 1],
			['b:1', 1],
			['b:2', 2],
			['b:3', 3],
			['c:1', 1],
			['d:1', 1]
		]);
	});
});

describe('sheetsOf: an Items PDF as report pages (#295)', () => {
	it('prints a three-page PDF at four to a page on one report page', () => {
		expect(sheetsOf(3, 4)).toEqual([[1, 2, 3]]);
	});

	it('runs a longer PDF on over as many report pages as its layout needs', () => {
		expect(sheetsOf(9, 4)).toEqual([[1, 2, 3, 4], [5, 6, 7, 8], [9]]);
		expect(sheetsOf(3, 1)).toEqual([[1], [2], [3]]);
		expect(sheetsOf(8, 8)).toEqual([[1, 2, 3, 4, 5, 6, 7, 8]]);
	});

	it('has no sheet for a PDF with no pages read', () => {
		expect(sheetsOf(0, 4)).toEqual([]);
	});
});

describe('paginate, with blocks that always open a page (#295)', () => {
	it('puts a PDF sheet that carries on from another on a page of its own, though it would fit', () => {
		// Five pages at four to a page: a full sheet, then a short one that would fit under it. No report page
		// holds more of its pages than its layout.
		expect(paginate([50, 400, 150], 606, [], [], [], [false, false, true])).toEqual([[0, 1], [2]]);
	});

	it('does not leave the first page empty when it opens the section', () => {
		expect(paginate([400, 150], 606, [], [], [], [true, true])).toEqual([[0], [1]]);
	});
});
