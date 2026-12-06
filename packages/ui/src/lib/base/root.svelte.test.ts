// Which layout snippets a piece was given, and where each goes (#681). A piece can be given any of 7,020 spellings
// of 49 positions (`left`, `a2`, `leftCC`, `a1c3`, `tl`...), and looking them up is the one step every layout
// snippet costs. These pin the answer, so the lookup can change and the answer cannot.
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vite-plus/test';
import {
	baseSnippetNames,
	getFamily,
	getPlacementMode,
	getSnippetCandidates,
	hasRenderableValue,
	hasSnippet,
	resolvableSourceKeys,
	resolveItems,
	toClassName,
	type ResolvedItem
} from '@layerd/ui';

const words = createRawSnippet(() => ({ render: () => '<b>Words</b>' }));

// The answer as it was worked out before #681, kept as the known-good answer: every position in turn, each of its
// spellings in turn, and the first one given wins.
function toKnownAnswer(
	sources: Record<string, unknown>,
	mode: unknown,
	ratio: unknown,
	grid: unknown
) {
	const items: ResolvedItem[] = [];
	for (const base of baseSnippetNames) {
		const family = getFamily(base);
		for (const candidate of getSnippetCandidates(base)) {
			const value = sources[candidate.key];
			if (!hasSnippet(value) && !hasRenderableValue(value)) continue;
			const placementMode = getPlacementMode(candidate.is_canonical, family, mode, ratio, grid);
			items.push({
				base,
				key: candidate.place_modifier ? base + candidate.place_modifier : base,
				label: candidate.key,
				...(hasSnippet(value) ? { snippet: value } : { value: value as string }),
				className: toClassName(candidate.place_modifier, family, placementMode),
				place_modifier: candidate.place_modifier,
				placement_mode: placementMode,
				is_canonical: candidate.is_canonical,
				family
			} as ResolvedItem);
			break;
		}
	}
	return items;
}

// A fixed sequence, so a failure can be run again.
function createPicker(seed: number) {
	let state = seed;
	return function pick<T>(list: readonly T[]): T {
		state = (state * 1103515245 + 12345) % 2 ** 31;
		return list[state % list.length];
	};
}

const KEYS = [...resolvableSourceKeys];
const MODES = ['auto', 'fit', 'fill', 'grid', 'compact', undefined];
const RATIOS = ['', 'auto', '16/9', undefined];
const GRIDS = ['full', 'rails', 'inline', undefined];
const VALUES = [words, 'words', 12, 0, '', true, false, null, undefined];

describe('resolveItems', () => {
	it('finds every spelling at the position it names', () => {
		for (const base of baseSnippetNames) {
			for (const candidate of getSnippetCandidates(base)) {
				const item = resolveItems({ [candidate.key]: words }, 'auto', '', 'full').find(
					(found) => found.base === base
				);
				expect(item, candidate.key).toMatchObject({
					label: candidate.key,
					place_modifier: candidate.place_modifier,
					is_canonical: candidate.is_canonical
				});
			}
		}
	});

	it('lets the position’s own name win over another spelling of it', () => {
		const items = resolveItems({ left: 'alias', a2: 'own' }, 'auto', '', 'full');

		expect(items).toHaveLength(1);
		expect(items[0]).toMatchObject({ base: 'a2', label: 'a2', value: 'own', is_canonical: true });
	});

	it('lets a placed spelling win over the bare one', () => {
		const items = resolveItems({ a2: 'bare', a2CC: 'placed' }, 'auto', '', 'full');

		expect(items).toHaveLength(1);
		expect(items[0]).toMatchObject({ key: 'a2CC', label: 'a2CC', value: 'placed' });
	});

	it('skips a spelling given nothing to draw, and takes the next one', () => {
		const items = resolveItems({ a2: '', left: 'words' }, 'auto', '', 'full');

		expect(items).toHaveLength(1);
		expect(items[0]).toMatchObject({ base: 'a2', label: 'left', value: 'words' });
	});

	it('gives the positions in the grid’s order, whatever order they were given in', () => {
		const items = resolveItems({ fg: 'f', c3: 'c', a1: 'a', row2: 'r' }, 'auto', '', 'full');

		expect(items.map((item) => item.base)).toEqual(['a1', 'c3', 'row2', 'fg']);
	});

	it('gives the known answer for every kind of value, mode, ratio and grid', () => {
		const pick = createPicker(681);
		const cases: Array<[Record<string, unknown>, unknown, unknown, unknown]> = [];
		for (let i = 0; i < 300; i++) cases.push([{ [pick(KEYS)]: pick(VALUES) }, 'auto', '', 'full']);
		for (let i = 0; i < 300; i++)
			cases.push([{ [pick(KEYS)]: words }, pick(MODES), pick(RATIOS), pick(GRIDS)]);
		for (let i = 0; i < 300; i++) {
			const sources: Record<string, unknown> = { label: 'x', class: 'y' };
			for (let n = 0; n < 1 + (i % 6); n++) sources[pick(KEYS)] = pick(VALUES);
			cases.push([sources, pick(MODES), pick(RATIOS), pick(GRIDS)]);
		}
		for (const base of baseSnippetNames) {
			const spellings = getSnippetCandidates(base).map((candidate) => candidate.key);
			for (let i = 0; i < 4; i++)
				cases.push([{ [pick(spellings)]: words, [pick(spellings)]: 'w' }, 'auto', '', 'full']);
		}

		for (const [sources, mode, ratio, grid] of cases) {
			expect(resolveItems(sources as never, mode, ratio, grid)).toStrictEqual(
				toKnownAnswer(sources, mode, ratio, grid)
			);
		}
	}, 60_000);
});
