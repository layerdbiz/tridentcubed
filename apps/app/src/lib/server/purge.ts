// The reset (#603, #605): Cloudflare sits in front of the go address and keeps each Live picture up to a day, so
// when what an address shows changes, Cloudflare is told to drop its copy of that address and the next email opened
// shows the new picture. It runs after the change is written, and it is only a speed-up: Cloudflare's copy runs out
// by itself within the day, so a reset that fails is let go and never stops the save that asked for it; it leaves
// one plain line in the server's log, so a wrong key or zone is seen there and not only as banners a day late. With
// no go address, or without both Cloudflare settings (CLOUDFLARE_ZONE_ID, CLOUDFLARE_PURGE_TOKEN), nothing is sent:
// the pictures are then answered by the app itself, with no Cloudflare copy to drop.
import type { GoSettingsType } from './settings';

const CLOUDFLARE = 'https://api.cloudflare.com/client/v4/zones';
// Cloudflare takes 30 addresses in one call.
const A_CALL = 30;
const TIMEOUT_MS = 5000;

// Why a call to Cloudflare did not go through, in plain words: what it answered, or why it was not reached.
function toFailure(error: unknown) {
	return error instanceof Error ? error.message : String(error);
}

/**
 * Tells Cloudflare to drop its copy of each of these go addresses; any on another host is left out. Never throws: a
 * call that fails is said in the server's log, with how many addresses it left as they were.
 */
export async function resetGo(
	go: GoSettingsType | undefined,
	addresses: string[],
	send: typeof fetch = fetch
): Promise<void> {
	const purge = go?.purge;
	if (!purge) return;
	const files = addresses.filter((address) => address.startsWith(`${go.origin}/`));
	const calls: string[][] = [];
	for (let start = 0; start < files.length; start += A_CALL) {
		calls.push(files.slice(start, start + A_CALL));
	}
	await Promise.allSettled(
		calls.map(async (call) => {
			const failure = await send(`${CLOUDFLARE}/${purge.zoneId}/purge_cache`, {
				method: 'POST',
				headers: { authorization: `Bearer ${purge.token}`, 'content-type': 'application/json' },
				body: JSON.stringify({ files: call }),
				signal: AbortSignal.timeout(TIMEOUT_MS)
			}).then((response) => (response.ok ? '' : `it answered ${response.status}.`), toFailure);
			if (!failure) return;
			const addresses = call.length === 1 ? '1 address' : `${call.length} addresses`;
			console.warn(`[go] Cloudflare did not reset ${addresses}: ${failure}`);
		})
	);
}
