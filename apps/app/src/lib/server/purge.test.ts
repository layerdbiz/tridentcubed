// The reset of changed go addresses (#603, #605), with a stand-in for the network: Cloudflare is told to drop its
// copy of each address, 30 a call, only with the go address and both Cloudflare settings set, and a reset that fails
// never stops what asked for it.
import { describe, expect, it } from 'vite-plus/test';
import { resetGo } from './purge';

const GO = 'https://go.tridentcubed.com';
const SETTINGS = { origin: GO, purge: { zoneId: 'zone-1', token: 'secret-token' } };
const PHOTO = `${GO}/live/11111111-2222-4333-8444-555555555555/photo.png`;
const BANNER = `${GO}/live/11111111-2222-4333-8444-555555555555/banner.png`;

type SentType = { url: string; method?: string; headers: Headers; body: unknown };

// The network: keeps what was sent, and answers as Cloudflare does unless told otherwise.
function createNetwork(
	answer: () => Promise<Response> = async () => Response.json({ success: true })
) {
	const sent: SentType[] = [];
	const send: typeof fetch = async (input, init) => {
		sent.push({
			url: String(input),
			method: init?.method,
			headers: new Headers(init?.headers),
			body: JSON.parse(String(init?.body))
		});
		return answer();
	};
	return { sent, send };
}

describe('resetting changed go addresses', () => {
	it('tells Cloudflare to drop its copy of each address, in one call', async () => {
		const { sent, send } = createNetwork();

		await resetGo(SETTINGS, [PHOTO, BANNER], send);

		expect(sent).toHaveLength(1);
		expect(sent[0].url).toBe('https://api.cloudflare.com/client/v4/zones/zone-1/purge_cache');
		expect(sent[0].method).toBe('POST');
		expect(sent[0].headers.get('authorization')).toBe('Bearer secret-token');
		expect(sent[0].headers.get('content-type')).toBe('application/json');
		expect(sent[0].body).toEqual({ files: [PHOTO, BANNER] });
	});

	it('sends 30 addresses a call', async () => {
		const { sent, send } = createNetwork();
		const addresses = Array.from({ length: 65 }, (_, index) => `${GO}/live/${index}/photo.png`);

		await resetGo(SETTINGS, addresses, send);

		expect(sent.map((each) => (each.body as { files: string[] }).files.length)).toEqual([
			30, 30, 5
		]);
		expect(sent.flatMap((each) => (each.body as { files: string[] }).files)).toEqual(addresses);
	});

	it('sends nothing without the go address or without both Cloudflare settings', async () => {
		const { sent, send } = createNetwork();

		await resetGo(undefined, [PHOTO, BANNER], send);
		await resetGo({ origin: GO }, [PHOTO, BANNER], send);

		expect(sent).toEqual([]);
	});

	it('sends only addresses on the go address, and nothing when none is', async () => {
		const { sent, send } = createNetwork();
		const own = 'https://next.app.tridentcubed.com/live/1/photo.png';

		await resetGo(SETTINGS, [own, PHOTO, `${GO}.evil.example/live/1/photo.png`], send);
		await resetGo(SETTINGS, [own], send);
		await resetGo(SETTINGS, [], send);

		expect(sent.map((each) => each.body)).toEqual([{ files: [PHOTO] }]);
	});

	it('never throws: not when the network fails, nor when Cloudflare refuses', async () => {
		const down = createNetwork(async () => {
			throw new Error('The network is down.');
		});
		const refused = createNetwork(async () => new Response('Forbidden', { status: 403 }));

		await expect(resetGo(SETTINGS, [PHOTO, BANNER], down.send)).resolves.toBeUndefined();
		await expect(resetGo(SETTINGS, [PHOTO, BANNER], refused.send)).resolves.toBeUndefined();
		expect(down.sent).toHaveLength(1);
	});
});
