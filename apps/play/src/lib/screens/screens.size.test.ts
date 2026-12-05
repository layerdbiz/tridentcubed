import { describe, expect, test } from 'vite-plus/test';
import { toPageSize, type ProbeType } from './screens.size';

const PHONE = { width: 393, height: 793 };

/** A thing that measures as a page would: it fills the width it is given and is 3000 tall. */
const page: ProbeType = {
	found: 'page',
	right: 393,
	measure: () => ({ bottom: 3000, full: 3000 })
};

/** A button: 120 by 40, whatever the width. */
const button: ProbeType = {
	found: 'component',
	right: 120,
	measure: () => ({ bottom: 40, full: 793 })
};

describe('toPageSize', () => {
	test('a page found by itself starts on the device width with its whole height', () => {
		expect(toPageSize(PHONE, 'auto', 'auto', page)).toEqual({
			width: 393,
			height: 3000,
			found: 'page'
		});
	});

	test('a component found by itself starts on its own width and height', () => {
		expect(toPageSize(PHONE, 'auto', 'auto', button)).toEqual({
			width: 120,
			height: 40,
			found: 'component'
		});
	});

	test('what the viewer picks wins over what was found', () => {
		expect(toPageSize(PHONE, 'device', 'device', button)).toMatchObject({
			width: 393,
			height: 793
		});
		expect(toPageSize(PHONE, 'fit', 'full', button)).toMatchObject({ width: 120, height: 793 });
		expect(toPageSize(PHONE, 640, 'fit', page)).toMatchObject({ width: 640, height: 3000 });
	});

	test('the height is measured at the width the thing is shown at', () => {
		const widths: number[] = [];
		const probe: ProbeType = {
			...button,
			measure: (width) => {
				widths.push(width);
				return { bottom: 40, full: 793 };
			}
		};
		toPageSize(PHONE, 'fit', 'fit', probe);
		expect(widths).toEqual([120]);
	});

	test('with nothing measured (another site, or not drawn yet) it keeps the device size, or the typed width', () => {
		expect(toPageSize(PHONE, 'auto', 'auto', null)).toEqual({ ...PHONE, found: null });
		expect(toPageSize(PHONE, 'fit', 'full', null)).toEqual({ ...PHONE, found: null });
		expect(toPageSize(PHONE, 500, 'fit', null)).toEqual({ width: 500, height: 793, found: null });
	});

	test('nothing drawn yet measures as nothing, so the device size holds', () => {
		const empty: ProbeType = {
			found: null,
			right: 0,
			measure: () => ({ bottom: 0, full: 793 })
		};
		expect(toPageSize(PHONE, 'auto', 'auto', empty)).toEqual({ ...PHONE, found: null });
		expect(toPageSize(PHONE, 'fit', 'fit', empty)).toMatchObject(PHONE);
	});
});
