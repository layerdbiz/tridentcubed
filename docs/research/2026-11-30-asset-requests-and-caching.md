# Asset requests and caching (#568)

Research for Justin, 2026-11-30. Nothing built or changed. The primary-source facts about Vercel, Cloudflare,
Supabase, service workers and enhanced-img, each with its link, are in
[2026-11-30-asset-caching-sources.md](./2026-11-30-asset-caching-sources.md); this file is what we measured and what it
means for us.

## The short answer

1. **The app is not downloading everything after every update.** The 255,000 requests next.app made in the week of
   2026-11-23 were **216,000 (93%) in two hours**, 2026-11-26 07:00 to 09:00 UTC (1 to 3 AM Central): the old-version
   bug #401 fixed that same morning. Open apps retried an update that could never install, and What's New asked for its
   history about fifteen times a second. The 404s stopped at 08:15 UTC and the history loop at 08:45 UTC. Since then
   next.app makes **about 2,300 to 6,300 requests a day**, and the PDF font files about 10 a day.
2. **The real limit risk is the website.** The whole Vercel team made 1,570,921 requests in November. The website made
   **1,208,760 (77%)**, mostly email signature pictures, their redirects and their "has it changed?" checks. The app
   made 280,658, and 216,000 of those were the one loop; without it the app made about 65,000.
3. **What Pro includes.** Vercel's Pro docs say 1 million CDN requests and 1 TB a month are included; its pricing page
   says 10 million. Above that it costs about $2 per extra million, or Vercel moves the team to its $20-a-month tier
   (10 million) from the next month. Treat 1 million as the safe number: the website alone is past it.

So nothing is on fire and the bill is small. The loop showed that one bug can multiply requests a hundred times in an
hour, and the app has no habit yet of keeping files on purpose. The plan makes "download each file once" a rule.

## What we measured

Numbers from Vercel observability, team `layerdbusiness`, projects `tridentcubed-dev-app` (next.app, dev.app) and
`tridentcubed` (the website).

### next.app, week of 2026-11-23

| What | Requests | Of them on 11-26 (Central day) |
| --- | ---: | ---: |
| `/api/history.json` (What's New history) | 73,310 | 72,620 |
| PDF character maps (`*.bcmap`) | 84,976 | 84,561 |
| Old-version files answering 404 | 28,670 | 28,304 |
| `/service-worker.js` | 28,328 | 28,128 |
| Everything | 232,615 | 215,860 in 07:00 to 09:00 UTC |

Per day (Central), next.app: 11-25 2,771 · **11-26 219,615** · 11-27 6,319 · 11-28 2,505 · 11-29 2,898 · 11-30 2,349
(to 17:00).

### Steady state, both apps, 2026-11-27 06:00 to 11-30 18:00 UTC (3.5 days)

| What | Requests | Why |
| --- | ---: | --- |
| `/_app/remote` (data refresh) | 6,623 | each open app takes in others' changes once a minute |
| `/files/<id>` (private photos) | 2,144 | one per photo per device, then kept (#481) |
| `/_app/version.json` | 2,000 | each open app asks "new version?" once a minute |
| `/start/...` | 1,105 | the starting files |
| `/api/history.json` | 943 | once a minute **after** a new version is found, until Reload; 172 KB each |
| `/service-worker.js` | 276 | the browser checks for a new worker |
| install icons, logos, favicon | about 90 each | no keep time, so asked again |

### Why "after every update" can still happen

- next gets 19 to 46 new versions a day (release tags, 11-27 to 11-30). Production will get one only when Justin
  promotes.
- On every new version the service worker stores **all 227 built files, 13.3 MB** (counted from next.app's
  `service-worker.js` on 2026-11-30). 55 of them, **4.6 MB**, are PDF reading files (34 character maps, 14 fonts, 6
  decoders and the PDF worker) that only a PDF ever needs.
- Its install asks for each file (`apps/app/src/service-worker/index.ts`, `install`). The browser answers a hash-named
  file from its own cache when it still holds it, which is why steady state is about 10 a day. Nothing guarantees it
  still does: a cleared cache, a new device or Safari tidying up means all 13.3 MB again, every version.
- After it finds a new version, an open app downloads the whole 172 KB history every minute (`whats-new.svelte`,
  `CHECK_EVERY = 60_000`, `cache: 'no-store'`) until the person reloads. On next that can be all day. SvelteKit's own
  default is to check once an hour and whenever the app comes back into view.

### The website, same week

- About 198,000 requests (www and the bare name). **78,300 are redirects** from `tridentcubed.com` to `www` and
  **56,092 are "has it changed?" checks (304)**: 68% of the website's requests carry no picture at all. Most come from
  email signatures pasted from the website; the signature plan (#354 follow-up) handles them.
- Shared files with no keep time: every static file without a hashed name (logos, icons, website pictures) is sent
  with `Cache-Control: public, max-age=0, must-revalidate`, so each view asks again. Only `apps/site/vercel.json` sets
  longer times, for `/emails/`, `/team/*-email.png` and `/branding/*.png`.
- Big pictures: one services picture is 1.8 MB and was sent about 500 times (0.9 GB); the email banner is 1.1 MB (0.9
  GB).

### Stored files (Supabase `trident-dev`, one private bucket `files`)

677 pictures (207 MB), 14 PDFs (19 MB), 6 videos (18 MB). Every object stored with `max-age=31536000`.

## How the three services fit

- **Supabase Storage** is the locked warehouse. It holds the team's uploads in one private bucket; nothing opens
  without a pass the server signs. Its own cache (Smart CDN) keys a private file by its pass, so a fresh 10-minute pass
  each time never hits it. Its addresses are `*.supabase.co`, which we do not hand out.
- **Vercel** is the shop front. It runs the app and the website and hands out the app's own files from its CDN. It
  counts every request, even one answered from its cache.
- **Cloudflare** today only answers the phone book (DNS) for `tridentcubed.com`. A name switched to the orange cloud
  goes through Cloudflare first: it keeps copies of public files and answers them itself, so Vercel never sees those
  requests. Vercel prefers its own names stay grey (DNS only), so the orange cloud goes on one extra name only
  (`go`), never on the app or the website.
- **The device** (phone, computer, mail app) is the best cache of all: a file it keeps is a request nobody makes.

Two limits from the terms: Cloudflare's free cache may not serve **video** (that needs its paid Stream or R2), and it
may limit a site serving "a disproportionate percentage of pictures". So videos stay off the free cache, and if public
pictures ever grow large, Cloudflare R2 is the allowed route.

The rule this gives: keep on the device first; public pictures through Cloudflare; private files through the app's
file door, kept on the device; nothing ever on a `supabase.co` or `vercel.app` address.

## What enhanced-img (#483) covered

Only pictures that live in the code, at build time: the six big page covers in the app's look records
(`LIGHTER_COPIES`, 15.1 MB to 1.03 MB). It cannot touch uploaded photos, which do not exist when the app is built;
those are made small on the phone before upload (#517, 1K) and kept on the phone (#481). The website's own pictures and
the email pictures were left alone.

## Public and private files

- **Public**: anything a person outside the team may see without signing in. Website pictures, email signature
  pictures, the company logo. One public address, kept long, its name changing when the file changes.
- **Private**: everything uploaded to a project or record. Only the app's file door (`/files/<id>`) sends it, after
  checking who asks; the device keeps it (`private`), never Cloudflare or Vercel's shared cache.
- A private file becomes public only as a **public copy** (as signature pictures are made today), never by opening the
  original.

What this needs from roles and permissions (#67, the roles table in the "GRILLING: Client Feedback" thread):

1. One server rule "may this person see this record", which the file door asks too. Today the door lets any staff
   member of the organization see every file; "Employees see only assigned projects" must reach files as well.
2. What happens to files already kept on a phone when someone loses access: keep until Log Out (today), keep 30 days,
   or clear on the next open.
3. Who may publish a public copy: today each person their own signature pictures; Admin for anyone?
4. Later: whether a customer gets a share link to a report. That would be a third kind, shared by an expiring link.

## Recommended plan

**A (recommended): keep, then share through Cloudflare.** In order of what it saves:

1. Public pictures: build the signature plan (`go.tridentcubed.com` behind Cloudflare's free cache), then move the
   website's other pictures and logos onto it. Shared files without hashed names get a keep time; the website's big
   pictures get lighter copies. Videos stay on Vercel.
2. A watch: lower Vercel's spend alert (it starts at $200 on Pro and only notifies) so a runaway like 11-26 is seen the
   same day.
3. App files: download only what changed. The service worker carries unchanged files over from the last version and
   leaves the PDF reading files out of the install; they arrive the first time a PDF needs them and stay across
   updates. No timer asks for a new version: SvelteKit's own check runs when the app opens, when it comes back into
   view and once an hour, and the history is downloaded once per new version. Later, a new build can tell open apps
   itself over the live-updates connection.

**Picked: A** (Justin, 2026-12-01, after asking for no timer and no re-downloading). Spec #570 "Download each file
once and keep it"; built first: #571 (an update downloads only the files that changed; the PDF reading files kept on
first use; each version's store named from its own files, since SvelteKit's `version` read as `undefined` in the
service worker and every version had shared one store) and #572 (no timer).

**The public address is `go.tridentcubed.com`** (Justin, 2026-12-02, on the signature thread; first planned as `img`).
It also carries stable links whose destination can change (`go.tridentcubed.com/linkedin`, a temporary redirect sent
with `no-store`). A fixed picture has its content's hash in its name and is kept a year, unchanged; a live picture (a
signature photo or banner) keeps one address that Cloudflare caches and the app purges on a swap. No version or time
goes on an asset's address. The service worker answers only the app's own address, so nothing on `go` reaches it, and
the download-once rule of #571 stays as it is.
4. Private files: `/files/<id>` stays the only door. PDFs and videos are kept on the device under that address like
   photos, and the door asks the roles rule once it exists.

**B: public files on Cloudflare R2.** Cloudflare's own storage, free downloads, video allowed: Vercel never sees a
public file. Costs a second storage to keep in step, a payment card on Cloudflare and an upload key. Worth it only if
public traffic grows large.

**C: app files only, now.** Step 3 alone; public files wait for the signature decision. Cheapest today, but the
website keeps the team over the included million.

## Sources

- Vercel observability queries (team `layerdbusiness`), 2026-11-30: request count by project, host, route, path,
  status and cache result; Fast Data Transfer by route; function invocations, November.
- Response headers read with `curl -I` on next.app and www on 2026-11-30.
- Supabase `trident-dev`: `storage.objects` grouped by bucket and type, 2026-11-30.
- Code on `next` at `3b29504`: `apps/app/src/service-worker/`, `apps/app/src/lib/releases/`,
  `apps/app/src/lib/pdf/pdf.constants.ts`, `apps/app/src/lib/server/files.ts`, `apps/site/vercel.json`.
- Vercel, Cloudflare, Supabase, Workbox and SvelteKit documentation: the companion sources file.
- Earlier work: #401, #481, #483, #517, and the signature plan
  (`/mnt/project-files/354-email-signatures/signature-pictures-caching-plan.md`, project files).
