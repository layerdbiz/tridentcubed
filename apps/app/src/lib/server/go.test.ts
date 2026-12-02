// The go address's answers (#604): a Fixed picture is the PNG the server made into the file store's signatures
// folder, answered to anyone at `/fixed/<name>.<hash>.png` and kept a year; any other name is "Not found".
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';
import { answerFixed } from './go';
import { createLocalStore, type LocalStoreType } from './store';

const MADE = '0123456789abcdef01234567';
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

let folder: string;
let store: LocalStoreType;

beforeAll(async () => {
	folder = await mkdtemp(join(tmpdir(), 'trident-go-'));
	store = createLocalStore({ folder, secret: 'go-test-secret-at-least-32-characters' });
	await store.write(`signatures/${MADE}.png`, PNG, 'image/png');
});

afterAll(async () => {
	await rm(folder, { recursive: true, force: true });
});

describe('a Fixed picture on the go address', () => {
	it('answers the made PNG to anyone, kept a year and never changed', async () => {
		const response = await answerFixed(store, `phone.${MADE}.png`);

		expect(response.status).toBe(200);
		expect(new Uint8Array(await response.arrayBuffer())).toEqual(PNG);
		expect(response.headers.get('content-type')).toBe('image/png');
		expect(response.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
		expect(response.headers.get('access-control-allow-origin')).toBe('*');
	});

	it('answers the same picture whatever name a person reads in its address', async () => {
		const response = await answerFixed(store, `logo.${MADE}.png`);

		expect(new Uint8Array(await response.arrayBuffer())).toEqual(PNG);
	});

	it('answers "Not found" for any other name, and kept by nobody', async () => {
		for (const file of [
			`${MADE}.png`,
			`Phone.${MADE}.png`,
			`phone2.${MADE}.png`,
			`phone.${MADE}.webp`,
			`phone.${MADE}.png.map`,
			`phone.${MADE.slice(1)}.png`,
			'phone.ffffffffffffffffffffffff.png',
			`phone..${MADE}.png`,
			'..%2Fuploads%2Fsecret.png'
		]) {
			const response = await answerFixed(store, file);

			expect(response.status, file).toBe(404);
			expect(await response.json()).toEqual({ message: 'Not found.' });
			expect(response.headers.get('cache-control')).toBe('no-store');
		}
	});

	it('answers "Not found" while the app has no file store', async () => {
		const response = await answerFixed(undefined, `phone.${MADE}.png`);

		expect(response.status).toBe(404);
	});
});
