// Where a record is (#320): its one Location keeps the whole place, and views read only its city and state, from the
// saved place's own parts when it was picked, else from the text.
import { describe, expect, it } from 'vite-plus/test';
import type { AddressPartsType } from '@layerd/ui';
import { cityStateOf, knowPlaces, partsOf, whereOf } from './look.location';

describe('cityStateOf', () => {
	it('shows a whole address typed by hand as its city and state', () => {
		expect(cityStateOf('14035 Industrial Road, Houston, TX 77015, United States of America')).toBe(
			'Houston, TX'
		);
		expect(cityStateOf('La Porte, TX')).toBe('La Porte, TX');
		expect(cityStateOf('')).toBe('');
	});

	it('reads a picked place from the parts its lookup kept, not from its text', () => {
		const name = 'Suite 1, Level 10, 360 Collins Street, Melbourne, Victoria 3000, Australia';
		knowPlaces([
			{
				name,
				lat: -37.81,
				lng: 144.97,
				parts: {
					zip: '3000',
					city: 'Melbourne',
					state: 'VIC',
					street: '360 Collins Street',
					country: 'Australia'
				}
			}
		]);

		expect(cityStateOf(name)).toBe('Melbourne, Australia');
		expect(partsOf(` ${name.toUpperCase()} `).zip).toBe('3000');
	});

	it('leaves a place saved before parts were kept to the text reader', () => {
		knowPlaces([{ name: 'Beaumont, TX', lat: 30.08, lng: -94.1 }]);

		expect(partsOf('Beaumont, TX')).toMatchObject({ city: 'Beaumont', state: 'TX' });
	});
});

// One short line for every place in the world (#548): the locality written out, the region as its short code, the
// country by its common English name, USA and UK the two exceptions. Never the street.
describe('whereOf', () => {
	it('shows a place in each country as its locality, region and country', () => {
		expect(whereOf('14035 Industrial Road, Houston, TX 77015, United States of America')).toBe(
			'Houston, TX, USA'
		);
		expect(whereOf('2100 Avenue Reverchon, Suite 100, Dorval, QC H9P 2S7, Canada')).toBe(
			'Dorval, QC, Canada'
		);
		expect(
			whereOf(
				'Avenida Presidente Juscelino Kubitschek, 360, Vila Nova Conceição, São Paulo, SP 04543-000, Brazil'
			)
		).toBe('São Paulo, SP, Brazil');
		expect(whereOf('20 Fenchurch Street, London EC3M 3AW, United Kingdom')).toBe('London, UK');
	});

	it('takes a United States state alone as the United States', () => {
		expect(whereOf('Houston, TX')).toBe('Houston, TX, USA');
		expect(whereOf('1225 Main St, Beaumont, TX 77701')).toBe('Beaumont, TX, USA');
	});

	it('gives every spelling of a country its one common name', () => {
		expect(whereOf('Tower 8, 7 Jong-ro 5-gil, Jongno-gu, Seoul 03157, Republic of Korea')).toBe(
			'Seoul, South Korea'
		);
		expect(whereOf('Hamburg, Deutschland')).toBe('Hamburg, Germany');
		expect(whereOf('Lagos, Atlantis')).toBe('Lagos, Atlantis');
	});

	it('uses the parts a picked place kept, with its region code, and drops a region that is no code', () => {
		knowPlaces([
			place('Am Sandtorkai 29, 20457 Hamburg, Germany', {
				city: 'Hamburg',
				state: 'HH',
				country: 'Germany'
			}),
			place('Kanalen 1, 6700 Esbjerg, Denmark', {
				city: 'Esbjerg',
				state: 'Region of Southern Denmark',
				country: 'Denmark'
			}),
			place('87B Amoy Street, Singapore 069906', { city: 'Singapore', country: 'Singapore' }),
			place('Seoul, South Korea', { city: 'Seoul', state: '11', country: 'South Korea' })
		]);

		expect(whereOf('Am Sandtorkai 29, 20457 Hamburg, Germany')).toBe('Hamburg, Germany');
		expect(whereOf('Kanalen 1, 6700 Esbjerg, Denmark')).toBe('Esbjerg, Denmark');
		expect(whereOf('87B Amoy Street, Singapore 069906')).toBe('Singapore');
		expect(whereOf('Seoul, South Korea')).toBe('Seoul, South Korea');
	});

	it('reads the locality from the text when the lookup kept none', () => {
		// Geoapify gave no city for this port (it named Altamira only as the municipality).
		knowPlaces([
			place('Puerto de Altamira, Altamira, Mexico', { state: 'TAM', country: 'Mexico' })
		]);

		expect(whereOf('Puerto de Altamira, Altamira, Mexico')).toBe('Altamira, TAM, Mexico');
	});

	it('reads a zip and locality typed after a street with no country', () => {
		expect(whereOf('José María Morelos y Pavón 5, Zona Portuaria, 91899 Veracruz,')).toBe(
			'Veracruz'
		);
		expect(whereOf('8301 Scenic Hwy.')).toBe('');
	});

	it('shows the country alone when that is all it knows, and nothing for nothing', () => {
		expect(whereOf('Mexico')).toBe('Mexico');
		expect(whereOf('United States of America')).toBe('USA');
		expect(whereOf('')).toBe('');
	});
});

function place(name: string, parts: Partial<AddressPartsType>) {
	return {
		name,
		lat: 0,
		lng: 0,
		parts: { zip: '', city: '', state: '', street: '', country: '', ...parts }
	};
}
