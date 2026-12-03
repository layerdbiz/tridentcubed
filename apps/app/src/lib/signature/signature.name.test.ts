// The name in a signature's go addresses (#624): a person's Team record name, or a group's short name, in
// kebab-case (`Chris Fox` is `chris-fox`), made once and kept. A name another signature holds, now or before, gets
// `-2`, then `-3`; when the words it was made from change, a new name is made and the earlier ones are kept, so they
// keep answering, and are never given to another signature.
import { describe, expect, it } from 'vite-plus/test';
import { toSignatureName, toSignatureNames } from './signature.name';

describe('the name in a signature’s address', () => {
	it('is the words in lowercase, a dash between each', () => {
		expect(toSignatureName('Chris Fox')).toBe('chris-fox');
		expect(toSignatureName('Operations')).toBe('operations');
		expect(toSignatureName('South America')).toBe('south-america');
	});

	it('drops accents and apostrophes, as a record’s own address does', () => {
		expect(toSignatureName('José Peña')).toBe('jose-pena');
		expect(toSignatureName('Justin O’Neill')).toBe('justin-oneill');
		expect(toSignatureName("Justin O'Neill")).toBe('justin-oneill');
	});

	it('makes any run of other marks one dash, with none at either end', () => {
		expect(toSignatureName('  Ana   (Ops) / Sales! ')).toBe('ana-ops-sales');
		expect(toSignatureName('R&D_2026')).toBe('r-d-2026');
		expect(toSignatureName('--Ben--')).toBe('ben');
	});

	it('is “signature” when the words leave nothing, so an address always has a name', () => {
		expect(toSignatureName('')).toBe('signature');
		expect(toSignatureName('!!!')).toBe('signature');
		expect(toSignatureName('李')).toBe('signature');
	});

	it('is cut to 60 marks, never ending on a dash', () => {
		const long = toSignatureName(`${'a'.repeat(59)} b`);

		expect(long).toBe('a'.repeat(59));
		expect(toSignatureName('x'.repeat(80))).toHaveLength(60);
	});
});

describe('the names a signature keeps', () => {
	const none = { name: null, earlierNames: [] };

	it('are made the first time from its words', () => {
		expect(toSignatureNames(none, 'Chris Fox', new Set())).toEqual({
			name: 'chris-fox',
			earlierNames: []
		});
	});

	it('take -2, then -3, when another signature holds the name, now or before', () => {
		expect(toSignatureNames(none, 'Chris Fox', new Set(['chris-fox']))).toEqual({
			name: 'chris-fox-2',
			earlierNames: []
		});
		expect(toSignatureNames(none, 'Chris Fox', new Set(['chris-fox', 'chris-fox-2']))).toEqual({
			name: 'chris-fox-3',
			earlierNames: []
		});
	});

	it('stay as they are while the words give the same name, a -2 one too', () => {
		const kept = { name: 'chris-fox-2', earlierNames: ['christopher-fox'] };

		expect(toSignatureNames(kept, 'Chris Fox', new Set(['chris-fox']))).toBe(kept);
		expect(toSignatureNames(kept, 'chris fox', new Set())).toBe(kept);
	});

	it('get a new name when the words change, keeping every earlier one', () => {
		const kept = { name: 'chris-fox', earlierNames: ['christopher-fox'] };

		expect(toSignatureNames(kept, 'Chris Fox-Smith', new Set())).toEqual({
			name: 'chris-fox-smith',
			earlierNames: ['christopher-fox', 'chris-fox']
		});
	});

	it('take an earlier name of its own back, which no other signature can hold', () => {
		const kept = { name: 'chris-fox-smith', earlierNames: ['chris-fox'] };

		expect(toSignatureNames(kept, 'Chris Fox', new Set())).toEqual({
			name: 'chris-fox',
			earlierNames: ['chris-fox-smith']
		});
	});

	it('never take a name another signature held before, even one it no longer shows', () => {
		const kept = { name: 'ana-lee', earlierNames: [] };

		expect(toSignatureNames(kept, 'Chris Fox', new Set(['chris-fox']))).toEqual({
			name: 'chris-fox-2',
			earlierNames: ['ana-lee']
		});
	});
});
