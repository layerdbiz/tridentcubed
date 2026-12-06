// Email signatures for the screen (#354). GET: one signature, the signed-in User's own, or for an Admin anyone's on
// the Team page or a shared mailbox's (`?person=<id>`, `?mailbox=<slug>`), with a person's photo and banners to edit;
// or a picture uploaded for one, as it came, for the editor (`?upload=<file>`). POST with JSON: keeps the photo and
// the one banner as edited, the photo and banner panels' order and edits, and the group emails (`{ person?, photo?,
// banner?, photos?, banners?, groupEmails?, addGroup? }`, each whole). POST with a picture
// (`?kind=photo|banner&person=<id>`): keeps an uploaded photo or banner at the end of its panel, as the one in use.
// Each answers the signature as it is now.
//
// An Admin's Campaigns (#606, #607) go through here too, since their banners are made here: POST with JSON
// `{ person?, campaign }` and answers the signature as it is now. The campaign is the company banner (`{ kind:
// 'default', banner, link }`), a Campaign added or, with its `id`, changed (`{ kind: 'once' | 'yearly', id?, name,
// banner, link, start, end, isEveryone, picked, leftOut, losesTo? }`), or one deleted (`{ kind: 'delete', id }`).
// POST with a picture and `?kind=banner&for=campaign` keeps a banner uploaded for a campaign and answers it as a
// banner to pick, in no one's panel.
//
// An Admin adds a banner to the Banner library (#625) with a picture and `?kind=banner&for=library&person=<id>`, with
// its `folder` (`banner`, `campaign`, `yearly`), `name`, `date` (`YYYY-MM-DD`, or empty), `version` and `link`; the
// app builds its file name, refuses one taken in its folder, and answers the signature as it is now.
//
// The work and who may ask are in #lib/app/server/signature.ts and #lib/app/server/campaign.ts, how the pictures are made in
// #lib/app/server/picture.ts. The sign-in guard refuses a signed-out visitor or a Guest before this runs; this checks
// again itself, as a remote function would.
import { json } from '@sveltejs/kit';
import * as v from 'valibot';
import { getServer } from '#lib/app/server/server.js';
import {
	CAMPAIGN_COMPANY,
	REPORT_CROP_RATIOS,
	MAX_LINK,
	MAX_UPLOAD_BYTES,
	toLiveOwnerParts
} from '#lib/app';
import { saveCampaign, uploadCampaign } from '#lib/app/server/campaign.js';
import { addBanner } from '#lib/app/server/banner.js';
import { readUpload, UPLOAD_TYPES } from '#lib/app/server/picture.js';
import { readSignature, saveSignature, uploadSignature } from '#lib/app/server/signature.js';
import type { RequestHandler } from './$types';

// Its own Vercel function: sharp loads only here, with time for a cold start and a few pictures made at once.
export const config = { maxDuration: 60, split: true };

const PERSON = v.optional(v.pipe(v.string(), v.uuid()));
// What a choice names: `drive:<id>`, `upload:<file>` or a website address.
const SOURCE = v.pipe(v.string(), v.maxLength(500));

const ASK = v.object({
	person: PERSON,
	mailbox: v.optional(v.pipe(v.string(), v.regex(/^[\w-]{1,80}$/)))
});

// A part of a picture, in parts of it.
const PART = v.pipe(v.number(), v.minValue(0), v.maxValue(1));

// How the editor left a picture (photo.edit.ts).
const EDIT = v.optional(
	v.object({
		turns: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(3))),
		isFlipped: v.optional(v.boolean()),
		tilt: v.optional(v.pipe(v.number(), v.minValue(-45), v.maxValue(45))),
		ratio: v.optional(v.picklist(REPORT_CROP_RATIOS)),
		frame: v.optional(
			v.object({
				x: PART,
				y: PART,
				w: v.pipe(PART, v.minValue(0.01)),
				h: v.pipe(PART, v.minValue(0.01))
			})
		)
	})
);

const LINK = v.pipe(v.string(), v.maxLength(MAX_LINK));

// A panel's pictures in their order, each with its edit: as many as are offered and uploaded, at most.
const LIST = v.optional(
	v.pipe(
		v.array(v.object({ source: v.pipe(SOURCE, v.minLength(1)), edit: EDIT })),
		v.maxLength(200)
	)
);

const SAVE = v.object({
	person: PERSON,
	photo: v.optional(
		v.nullable(v.object({ source: v.pipe(SOURCE, v.minLength(1)), edit: EDIT, link: LINK }))
	),
	banner: v.optional(
		v.nullable(
			v.object({
				id: v.pipe(v.string(), v.regex(/^[\w-]{1,64}$/)),
				source: v.pipe(SOURCE, v.minLength(1)),
				edit: EDIT,
				link: LINK
			})
		)
	),
	photos: LIST,
	banners: LIST,
	groupEmails: v.optional(
		v.nullable(v.pipe(v.array(v.pipe(v.string(), v.maxLength(320))), v.maxLength(50)))
	),
	addGroup: v.optional(
		v.object({
			email: v.pipe(v.string(), v.maxLength(320)),
			name: v.pipe(v.string(), v.maxLength(120))
		})
	)
});

// A campaign's own id, and the signatures it names: a person's (`team:<Team record id>`) or a shared mailbox's.
const CAMPAIGN_ID = v.pipe(v.string(), v.uuid());
const OWNERS = v.pipe(
	v.array(
		v.pipe(
			v.string(),
			v.check((owner) => Boolean(toLiveOwnerParts(owner)))
		)
	),
	v.maxLength(1000)
);
// A day as a date input gives it, or empty: the server says which day is missing or not a real one.
const DAY = v.pipe(v.string(), v.maxLength(10));

// An Admin's change to the Campaigns (#606, #607), from whichever signature they have open: the company banner, a
// Campaign added or changed, or one deleted.
const CAMPAIGN = v.object({
	person: PERSON,
	campaign: v.variant('kind', [
		v.object({
			kind: v.literal(CAMPAIGN_COMPANY),
			banner: v.pipe(SOURCE, v.minLength(1)),
			link: LINK
		}),
		v.object({
			kind: v.picklist(['once', 'yearly']),
			id: v.optional(CAMPAIGN_ID),
			name: v.pipe(v.string(), v.maxLength(120)),
			banner: SOURCE,
			link: LINK,
			start: DAY,
			end: DAY,
			isEveryone: v.boolean(),
			picked: OWNERS,
			leftOut: OWNERS,
			losesTo: v.optional(v.pipe(v.array(CAMPAIGN_ID), v.maxLength(200)))
		}),
		v.object({ kind: v.literal('delete'), id: CAMPAIGN_ID })
	])
});

// A picture for a person's signature, or, with `for=campaign`, a banner for a campaign, or, with `for=library`, a
// banner for the Banner library.
const UPLOAD = v.object({
	person: PERSON,
	kind: v.picklist(['photo', 'banner']),
	for: v.optional(v.picklist(['campaign', 'library']))
});

// A banner for the Banner library (#625), as its window sends it: the server checks each part in plain words.
const LIBRARY_BANNER = v.object({
	folder: v.picklist(['banner', 'campaign', 'yearly']),
	name: v.pipe(v.string(), v.maxLength(120)),
	date: DAY,
	version: v.pipe(
		v.string(),
		v.regex(/^\d{1,2}$/),
		v.transform((typed) => Number(typed))
	),
	link: LINK
});

const NO_STORE = { 'cache-control': 'private, no-store' };

function refuse(reason: string, status: number) {
	return json({ isAllowed: false, reason }, { status, headers: NO_STORE });
}

// The server's parts, and the request's for a signature (its go addresses built on the go address, #604, and a changed
// Live picture reset on Cloudflare with its settings, #605), or why signatures cannot be made here.
async function readParts(locals: App.Locals, url: URL) {
	if (!locals.actor?.organizationId) return refuse('Sign in first.', 401);
	const { settings, claims, store } = await getServer();
	if (!claims || !store) {
		return refuse('Signatures cannot be made yet: storage is not set up.', 503);
	}
	const asking = { origin: url.origin, go: settings.go, fetch };
	return { actor: locals.actor, server: { claims, store }, asking };
}

export const GET: RequestHandler = async ({ url, locals }) => {
	const parts = await readParts(locals, url);
	if (parts instanceof Response) return parts;
	const file = url.searchParams.get('upload');
	if (file) {
		const upload = await readUpload(parts.server.store, file);
		if (!upload) return refuse('That picture is not there.', 404);
		// Named by its bytes, so it never changes; kept by the browser alone.
		return new Response(upload.bytes, {
			headers: {
				'content-type': upload.type,
				'cache-control': 'private, max-age=31536000, immutable'
			}
		});
	}
	const asked = v.safeParse(ASK, {
		person: url.searchParams.get('person') ?? undefined,
		mailbox: url.searchParams.get('mailbox') ?? undefined
	});
	if (!asked.success) return refuse('Say whose signature.', 400);
	const answer = await readSignature(parts.server, parts.actor, asked.output, parts.asking);
	return json(answer, { headers: NO_STORE });
};

export const POST: RequestHandler = async ({ url, request, locals }) => {
	const parts = await readParts(locals, url);
	if (parts instanceof Response) return parts;
	const { asking } = parts;
	const type = request.headers.get('content-type')?.split(';')[0].trim() ?? '';

	if (type === 'application/json') {
		const body: unknown = await request.json().catch(() => undefined);
		const campaign = v.safeParse(CAMPAIGN, body);
		if (campaign.success) {
			const { person, campaign: save } = campaign.output;
			const verdict = await saveCampaign(parts.server, parts.actor, save, asking);
			const answer = verdict.isAllowed
				? await readSignature(parts.server, parts.actor, { person }, asking)
				: verdict;
			return json(answer, { headers: NO_STORE });
		}
		if (body && typeof body === 'object' && 'campaign' in body) {
			return refuse('That campaign cannot be saved as it is.', 400);
		}
		const saved = v.safeParse(SAVE, body);
		if (!saved.success) return refuse('Say which photo, banner or group emails.', 400);
		const answer = await saveSignature(parts.server, parts.actor, saved.output, asking);
		return json(answer, { headers: NO_STORE });
	}

	const asked = v.safeParse(UPLOAD, {
		person: url.searchParams.get('person') ?? undefined,
		kind: url.searchParams.get('kind') ?? undefined,
		for: url.searchParams.get('for') ?? undefined
	});
	if (!asked.success) return refuse('Say whether it is a photo or a banner.', 400);
	if (!UPLOAD_TYPES[type]) return refuse('Send a JPEG, PNG or WebP picture.', 415);
	if (Number(request.headers.get('content-length') ?? 0) > MAX_UPLOAD_BYTES) {
		return refuse('That picture is too big. Pick a smaller one.', 413);
	}
	const bytes = new Uint8Array(await request.arrayBuffer());
	if (asked.output.for === 'library') {
		const banner = v.safeParse(LIBRARY_BANNER, {
			folder: url.searchParams.get('folder') ?? undefined,
			name: url.searchParams.get('name') ?? '',
			date: url.searchParams.get('date') ?? '',
			version: url.searchParams.get('version') || '1',
			link: url.searchParams.get('link') ?? ''
		});
		if (!banner.success)
			return refuse('Say the banner’s folder, name, date, version and link.', 400);
		const added = await addBanner(parts.server, parts.actor, banner.output, { type, bytes });
		const answer = added.isAllowed
			? await readSignature(parts.server, parts.actor, { person: asked.output.person }, asking)
			: added;
		return json(answer, { headers: NO_STORE });
	}
	if (asked.output.for === 'campaign') {
		const answer = await uploadCampaign(parts.server, parts.actor, { type, bytes });
		return json(answer, { headers: NO_STORE });
	}
	const answer = await uploadSignature(
		parts.server,
		parts.actor,
		{ ...asked.output, type, bytes },
		asking
	);
	return json(answer, { headers: NO_STORE });
};
