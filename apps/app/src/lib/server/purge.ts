// The reset (#603, #605): Cloudflare sits in front of the go address and keeps each Live picture up to a day, so
// when what an address shows changes, Cloudflare is told to drop its copy of that address and the next email opened
// shows the new picture. It runs after the change is written, and it is only a speed-up: Cloudflare's copy runs out
// by itself within the day, so a reset that fails is let go and never stops the save that asked for it. With no go
// address, or without both Cloudflare settings (CLOUDFLARE_ZONE_ID, CLOUDFLARE_PURGE_TOKEN), nothing is sent: the
// pictures are then answered by the app itself, with no Cloudflare copy to drop.
import type { GoSettingsType } from './settings';

const CLOUDFLARE = 'https://api.cloudflare.com/client/v4/zones';
// Cloudflare takes 30 addresses in one call.
const A_CALL = 30;
const TIMEOUT_MS = 5000;

/** Tells Cloudflare to drop its copy of each of these go addresses; any on another host is left out. Never throws. */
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
		calls.map(async (call) =>
			send(`${CLOUDFLARE}/${purge.zoneId}/purge_cache`, {
				method: 'POST',
				headers: { authorization: `Bearer ${purge.token}`, 'content-type': 'application/json' },
				body: JSON.stringify({ files: call }),
				signal: AbortSignal.timeout(TIMEOUT_MS)
			})
		)
	);
}
