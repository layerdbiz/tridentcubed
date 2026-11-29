# Faster app, the Svelte way first

Ticket #448 "🔎 app: Find the right ways to make the app faster", 2026-11-29.

Research only: nothing in the app changed. Svelte facts come from the official
Svelte MCP server, called from this container, the changelogs and the installed
packages; browser support from MDN's compatibility data 8.1.11; code from
`22ebec8`; timings from #439 ([the speed check](2026-11-29-next-app-speed-check.md)).

## The short answer

The slow spots have plain causes, and Svelte and SvelteKit already have the
tools for most of them. Nothing custom is needed first.

1. **Each list is drawn too many times.** On a phone, every list is drawn
   twice: once as the phone list and once as the desktop table, which is then
   hidden. A swipe draws the new list again, twice more. Drawing it once is
   the biggest, cheapest win. After that, a list that only draws the rows you
   can see (a "virtual list") would be a new piece in our own library, built
   on a small, well-kept package.
2. **Heavy parts start too early.** The map and every other screen (a project,
   a record, Settings) load with the dashboard. Svelte can load a part only
   when it is first needed. Start the map just after the list shows.
3. **Photos are bigger than lists need, and get downloaded again.** Keep full
   photos for reports, make a small copy on the phone when a photo is added,
   and let photos below the screen wait until you scroll to them. Photo links
   change every few minutes, so the phone fetches the same photo again; a
   steady address stops that.
4. **Keep the dashboard one screen.** Making each list its own page fights the
   swipe. The app already changes the address the way SvelteKit means for this.
5. **Update Svelte and SvelteKit.** Small and safe, mostly bug fixes, not a big
   speed jump.

## 1. Svelte and SvelteKit's own speed tools

| Tool | What the docs say | For Trident |
| --- | --- | --- |
| Code splitting | "only the code you need for the current page is loaded" ([performance](https://svelte.dev/docs/kit/performance)) | Per route. The app is one route, and `look/shell.svelte` imports the project page, record page, Settings, account page, report preview and phone workspace at the top, so all of them load with the dashboard. |
| Loading a part later | "use the dynamic `import(...)` form to selectively lazy-load the component" ([performance](https://svelte.dev/docs/kit/performance#Reducing-code-size-Selective-loading)); `{#await import('./Component.svelte') then { default: Component }}` ([await block](https://svelte.dev/docs/svelte/await)) | The no-route way to split code, and what "Load only what is used" already asks. |
| Link preloading | `data-sveltekit-preload-data` / `-preload-code`, `preloadData`, `preloadCode` ([link options](https://svelte.dev/docs/kit/link-options), [$app/navigation](https://svelte.dev/docs/kit/$app-navigation#preloadData)); `preloadData` calls the page's `load` functions | Only for moves between routes. The app moves with `goto(url, { shallow: true })` (`look/look.svelte:173`), so these do nothing today. `experimental.forkPreloads` ("forked preloading feature using Svelte's fork API", [config](https://svelte.dev/docs/kit/@sveltejs-kit-vite#experimental)) serves the same route preloads. |
| `query` | "Multiple identical invocations of a query all point to the same instance"; "Once nothing is using it, the cached value is released" ([remote functions](https://svelte.dev/docs/kit/remote-functions#query-Deduplication)) | `fetchLists` stays alive while the app uses it. |
| `query.batch` | "batches requests that happen within the same macrotask. This solves the so-called n+1 problem" ([query.batch](https://svelte.dev/docs/kit/remote-functions#query.batch)) | Fits the Projects screen, which asks for every project one by one (section 7). |
| Single-flight mutations | a `command` can refresh queries "and pass their results back to the client in a single request" ([single-flight](https://svelte.dev/docs/kit/remote-functions#Single-flight-mutations)) | The sync loop saves, then asks `fetchLists().refresh()` separately. |
| `prerender` | "should not be used for private data" ([prerender](https://svelte.dev/docs/kit/remote-functions#prerender)) | Not for Trident's data. |
| Streaming | server `load` promises "stream in" ([performance](https://svelte.dev/docs/kit/performance#Navigation-Non-essential-data)) | Needs server rendering; the app has `ssr = false` (ADR 0007). |
| `$state.raw` | deep `$state` objects "must be proxied, which has performance overhead"; use `$state.raw` for "large objects that are only ever reassigned... API responses" ([best practices](https://svelte.dev/docs/svelte/best-practices#$state)) | `LookState` keeps every list as deep `$state` and edits rows in place. Moving to `$state.raw` means replacing arrays instead; worth it only if a measurement points there. |
| Keyed each, `{#key}` | keyed each inserts, moves and deletes items "rather than updating the DOM"; `{#key}` "can be very expensive — it unmounts every element/component inside each time" ([best practices](https://svelte.dev/docs/svelte/best-practices#key-block)) | Rows are keyed already. The pager wraps the list in `{#key look.dataset}` (`shell.svelte:595`), so each switch rebuilds it. |
| Snapshots | `snapshot()` keeps a value per history entry, saved to `sessionStorage` ([snapshots](https://svelte.dev/docs/kit/snapshots)) | Can keep a list's scroll place on Back; works with `ssr = false` since Kit 3.1.1. |
| Async | `<svelte:boundary>` `pending`, `settled()`, `$effect.pending()`, `fork()` ([await](https://svelte.dev/docs/svelte/await-expressions)) | Section 5. |

### Should we update, and what would it take

Installed: Svelte 5.57.1 (latest 5.59.2), SvelteKit 3.0.0 (3.4.1),
vite-plugin-svelte 7.3.1 (7.3.2), adapter-vercel 7.0.0 (7.0.5). SvelteKit says
"We recommend running the latest version of Svelte"
([performance](https://svelte.dev/docs/kit/performance#Reducing-code-size-Svelte-version)).
For speed, the changelogs hold:

- Svelte 5.59.2: "avoid quadratic work when flushing effects that write state"
  (#19395). The rest of 5.58 to 5.59 is async fixes, a custom renderer API and
  compiler or server work the app does not use
  ([changelog](https://github.com/sveltejs/svelte/blob/main/packages/svelte/CHANGELOG.md)).
- SvelteKit 3.4.1: "ship less client JavaScript when the app has no `reroute`
  hook" (#17817; the app has none), "preserve shallow state updates made during
  refreshes" (#17839); 3.1.1: "restore function snapshots on reload when SSR is
  disabled" ([changelog](https://github.com/sveltejs/kit/blob/main/packages/kit/CHANGELOG.md)).
- One break, Svelte 5.58.1: in async mode "`getAbortSignal()` must be called
  before an `await`". The app never calls it.

What it takes: every `package.json` range (`^5.56.4`, `^3.0.0`) already allows
both, so it is a lockfile update and a `pnpm check`. The catch: adapter-vercel
carries the repo's own patch (#397, `patches/@sveltejs__adapter-vercel@7.0.0.patch`),
pinned to 7.0.0, so it stays there or the patch is made again for 7.0.5. Expect
fixes, not a felt jump; the #439 probe shows the difference.

## 2. One screen or real routes

What SvelteKit offers: a code split per route; preloading; shallow routing,
which makes "history entries _without_ performing a full navigation"
([shallow routing](https://svelte.dev/docs/kit/shallow-routing)); snapshots;
`onNavigate`, whose returned promise lets you "use
`document.startViewTransition`" ([onNavigate](https://svelte.dev/docs/kit/$app-navigation#onNavigate)),
in iPhone Safari since 18 (MDN data); and layouts, which stay mounted while
their child page changes.

The trade-off for a swipe on a phone: a route shows one page at a time, and a
move between routes swaps the page. A swipe that follows the finger needs the
current list and the next one drawn side by side while the finger moves. A
view transition animates after the move, from pictures of the old and new
page, so it cannot follow a finger. As routes, the layout would still draw the
neighbour list itself: today's work plus route plumbing. The five lists also
share one query and one set of menus.

What it means for Trident: keep the dashboard one screen. The app already uses
shallow routing for its address, the tool the docs give for this, so reload
and Back work. Take the one real gain of routes, a smaller first download,
with dynamic `import()` of the screens not on show (project page, record page,
Settings, account page, report preview), warmed once the dashboard is drawn so
a tap still opens them at once; the service worker already keeps the files.

## 3. Long lists

**Built in:** nothing. Neither Svelte nor SvelteKit has a virtual list; the MCP
server's list of every doc section has none.

**Found in the code, before any library.** In the default Table view
(`look.state.svelte.ts:237`), `dashboard-list.svelte` draws the desktop
`<table>` inside `hidden md:block` (line 162) and the phone `<ul>` with
`md:hidden` (line 321). CSS hides one, but Svelte builds both, with every row's
menu, on every screen: Customers builds 252 rows, not 126. The swipe's
neighbour copy builds both too, and when the swipe ends `{#key}` builds the
list fresh: about 500 rows for one swipe to Customers. The library's `mq`
helper is the agreed way to pick phone or desktop
([CODING_STANDARDS.md](../../CODING_STANDARDS.md), "Library first"), so one
`{#if}` draws one. The shown page and the neighbour in one keyed `{#each}`,
instead of `{#key}` plus a copy, keeps the drawn neighbour when it becomes the
shown page ([each](https://svelte.dev/docs/svelte/each#Keyed-each-blocks)).
Not measured; it removes about three of every four rows built on a swipe.

**Maintained Svelte 5 options** (npm, 2026-11-29):

| Package | Latest | Fits Trident |
| --- | --- | --- |
| [virtua](https://github.com/inokawa/virtua) (`virtua/svelte`) | 0.56.0, 2026-11-25; `svelte >= 5.0` | `VList`, `Virtualizer`, `WindowVirtualizer`, `VGrid`, `VMasonry`. Measures each row itself (any height). `Virtualizer` takes `scrollRef`, an existing scroll box such as the library `Scroller`, `as`/`item` for `ul`/`li` or `tbody`/`tr`, and `cache` to restore the scroll place ([props](https://github.com/inokawa/virtua/blob/main/src/svelte/Virtualizer.type.ts)). README: handles "iOS support"; "components start from ~3kB gzipped". |
| [@tanstack/svelte-virtual](https://tanstack.com/virtual/latest/docs/framework/svelte/svelte-virtual) | 3.13.54, 2026-11-22; Svelte 3, 4 or 5 | Box or window scrolling; `measureElement` for any height. The Svelte adapter is built on `svelte/store`, not runes ([source](https://github.com/TanStack/virtual/blob/main/packages/svelte-virtual/src/index.ts)). On iOS WebKit it holds scroll corrections while "a finger is on screen, during momentum-scroll" ([API](https://github.com/TanStack/virtual/blob/main/docs/api/virtualizer.md)). About 10 kB gzipped (Bundlephobia). |
| [@humanspeak/svelte-virtual-list](https://github.com/humanspeak/svelte-virtual-list) | 0.5.15, 2026-10-06; Svelte 5 | Runes, measured heights. One small team. |
| [svelte-tiny-virtual-list](https://github.com/jonasgeiler/svelte-tiny-virtual-list) | 4.0.0, 2026-08-11; Svelte 5 | Heights must be given (number, list or function), not measured. |

With any of them, rows not drawn cannot be found with Find in Page,
`animate:flip` on rows will not carry over, and a picture in a row needs a fixed
size or the row jumps as it loads (virtua: "Item sizes are measured from the
DOM"). A virtual list is generic, so it goes in `@layerd/ui` on the Base
component, scrolling inside the library `Scroller`. Virtua fits best: made for
Svelte 5, measures rows itself, takes our own scroll box.

**No library: `content-visibility: auto`** with `contain-intrinsic-size`. The
browser "skips most rendering work, including styling and layout" off screen,
and `auto` keeps the last size ([web.dev](https://web.dev/articles/content-visibility)).
The elements still exist, so Svelte still builds every row, which is likely
where the time goes (not measured). iPhone Safari: `content-visibility` from
18, `auto` partial in 18.x ("Skipped content is not findable via
find-in-page"), full from 26; `contain-intrinsic-size` from 17.

## 4. Images

**Native tools.** `loading="lazy"` waits until the picture is "a calculated
distance from the viewport, as defined by the browser", and `width`/`height`
are "especially important" for lazy pictures
([MDN img](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/img));
the spec leaves the distance "implementation-defined"
([HTML](https://html.spec.whatwg.org/multipage/urls-and-fetching.html#lazy-loading-attributes)).
`decoding="async"` lets the next paint not wait for the picture;
`fetchpriority="high"` is for the one most important picture, which should not
be lazy ([Kit images](https://svelte.dev/docs/kit/images#Best-practices)).
iPhone Safari: `loading` 15.4, `decoding` 11.1, `fetchpriority` 17.2. `srcset`
with `sizes` lets the browser pick a small or a large copy. In the app, only
the project card and the release notes use `loading="lazy"`.

**`@sveltejs/enhanced-img`** (1.0.1) "can only optimize files located on your
machine during the build process" ([Kit images](https://svelte.dev/docs/kit/images#sveltejs-enhanced-img)):
the app's own pictures, never uploads.

**Vercel Image Optimization.** Hobby includes 5,000 transformations a month;
then $0.05 to $0.0812 per 1,000, plus cache reads and writes
([pricing](https://vercel.com/docs/image-optimization/limits-and-pricing),
updated 2026-11-12). The cache key is the source `url`, width, quality and
`Accept` header ([docs](https://vercel.com/docs/image-optimization)). Trident's
photos are private: `/files/[id]` checks the sign-in, then sends the browser to
a Supabase link signed for 10 minutes. Each new signed link is a new key, so a
new paid transformation, and the docs do not say the optimizer passes the
viewer's sign-in along. A copy cached by address would be open to anyone
holding the address (my reading; Vercel does not say). Not a fit.

**Supabase Storage transformations.** "Image Resizing is currently enabled for
Pro Plan and above"; 100 originals included, then "$5 per 1,000 origin images",
each counted once per billing cycle; widths 1 to 3000; works with signed links
(the size is part of the token); returns WebP
([transformations](https://supabase.com/docs/guides/storage/serving/image-transformations)).
Its CDN "treats each unique token as a separate cache key"
([Smart CDN](https://supabase.com/docs/guides/storage/cdn/smart-cdn)), which the
app's fresh links defeat. Trident's Supabase plan was not checked.

**A small copy made at upload.** The phone already makes the WebP with
`@jsquash/webp` (`files/files.utils.ts`; `MAX_PICTURE_SIDE` 2048, `QUALITY`
0.82), and the server converts what the phone could not (`server/convert.ts`).
One more encode at a small size (for example 480 to 640 px long side) gives
lists, cards and photo grids a picture a fraction of the size, with no plan to
buy and no fee per picture. It needs one new field on the file row (adding is
allowed on `next`) and a one-off pass for stored photos. The opened photo and
the PDF report keep the full copy. **1024 px instead of 2048** (earlier measured
at about 33% of the size) shrinks report pictures too; choose it only if a
printed report looks right at 1024.

**Found in the code: photos downloaded again.** `/files/[id]` answers with a
redirect the browser keeps for 5 minutes (`private, max-age=300`, half of
`LINK_SECONDS`) to a freshly signed link. The browser caches a file by its full
address, token included, so after 5 minutes the same photo comes from a new
address and downloads again, though Supabase stores it with
`max-age=31536000`. The service worker leaves `/files/` to the network
(`service-worker.utils.ts:50`). An address that changes only when the stored
file changes (the server's conversion writes a new path) would let the phone
keep each photo. Read from the code, not measured.

## 5. Heavy parts after first paint, without popping in

**The map.** `world-map.svelte` already loads maplibre with `import()`, but in
`onMount`, and the dashboard draws the map at once (`shell.svelte:399`), so its
~1 s of work lands at start. It can wait until the list is on screen. iPhone
Safari has no `requestIdleCallback` (a flag in the preview build only) and no
`scheduler.yield` (MDN data), so "after first paint" is a frame and a timer: a
small helper for the library.

**How to know a screen is ready.**

- `<svelte:boundary>` `pending` "will remain visible until all the await
  expressions inside the boundary have resolved", on first show only
  ([boundary](https://svelte.dev/docs/svelte/svelte-boundary#Properties-pending)).
- `settled()` "resolves once any state changes, and asynchronous work resulting
  from them, have resolved and the DOM has been updated"; `tick()` once
  "pending state changes have been applied" ([svelte](https://svelte.dev/docs/svelte/svelte#settled)).
- `img.decode()` "fulfills after loading and decoding are complete"
  ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/decode)).
- maplibre `load`: "after all necessary resources have been downloaded and the
  first visually complete rendering"; `idle` once tiles and fades are done
  ([maplibre](https://maplibre.org/maplibre-gl-js/docs/API/type-aliases/MapEventType/)).

**What it means for Trident.** A splash that waits for everything shows the
first screen later. `app.svelte` already shows a spinner until `fetchLists` and
`fetchSelf` answer. Keep it up until the first list is drawn and its visible
photos are decoded, with a time limit, then fade it. Give the map a placeholder
of its final size and fade it in on its own `load` rather than hold the app for
it; the map cannot sit inside a pending boundary, since it must be on the page
to measure its box (my reading of how maplibre sizes itself). Photos fade in as
each loads.

## 6. The Svelte MCP server and AI tools

The Svelte team ships an AGENTS.md prompt, the MCP server, skills
(`svelte-code-writer`, `svelte-core-bestpractices`, opt-in
`svelte-mcp-feedback`) and a `svelte-file-editor` subagent
([overview](https://svelte.dev/docs/ai/overview), [skills](https://svelte.dev/docs/ai/skills),
[subagent](https://svelte.dev/docs/ai/subagent)); the `sveltejs/ai-tools`
Claude Code plugin bundles a local server, the skills and the subagent
([plugin](https://svelte.dev/docs/ai/claude-plugin)).

The remote server answered from this container (server "Svelte MCP" 0.0.1,
protocol 2025-06-18) with four tools: `list-sections`, `get-documentation`,
`svelte-autofixer` (checks a component against the Svelte version in
`package.json`) and `playground-link` ([tools](https://svelte.dev/docs/ai/tools)).
"The Svelte team does not log, store, or inspect code sent to the remote
server" ([remote setup](https://svelte.dev/docs/ai/remote-setup)).

Sharing it in the repo, per Claude Code's docs ([MCP](https://code.claude.com/docs/en/mcp),
[permissions](https://code.claude.com/docs/en/permissions#mcp)):

- `.mcp.json` at the repo root:
  `{"mcpServers":{"svelte":{"type":"http","url":"https://mcp.svelte.dev/mcp"}}}`.
  Interactive sessions ask each person once; cloud sessions load it unasked.
- `.claude/settings.json`: `"enabledMcpjsonServers": ["svelte"]` approves it
  (ignored in a folder the person has not trusted), and `"mcp__svelte__*"` in
  `permissions.allow` lets its tools run without a prompt. Codex reads servers
  from each person's `~/.codex/config.toml` instead.

The repo's rules send skills through Justin's library only (AGENTS.md, "Skills
library"), so Svelte's skills and subagent would come through `/oneezy-skills`
("add sveltejs/ai-tools skills"), never copied here. The MCP server is a
setting, not a skill, so `.mcp.json` fits.

## 7. Anything else for an app this size

- **One request per project on Projects.** To count each project's photos,
  videos, PDFs and spreadsheets, `look.svelte` (lines 98 to 120) loads every
  project's rows with `fetchProject`, three at a time: one request per project,
  each about a dozen queries one after another. It grows with every project.
  `query.batch` makes it one request; a query returning only the counts and
  cover photos would make it small too.
- **`fetchLists` asks the database 16 times in a row** (`readScope`,
  `server/rows.ts:507`), one round trip each. Cheap while server and database
  sit together: the adapter's default region is `iad1`
  ([adapter](https://svelte.dev/docs/kit/adapter-vercel#Deployment-configuration)),
  and the frontend "should be located in the same data center as your backend"
  ([hosting](https://svelte.dev/docs/kit/performance#Hosting)). Trident's
  Supabase region was not checked. One statement for all tables would be one
  round trip.
- **Sleeping servers.** Vercel's bytecode caching "is only applied to
  production environments, and is not available in development or preview
  deployments", and pre-warming is "on production deployments"
  ([fluid compute](https://vercel.com/docs/fluid-compute)). next.app is built
  from a branch, so it is probably a preview deployment and gets neither,
  likely part of #439's 1.6 s first answer. Not verified.
- **The save watcher** (`look.svelte:76`) turns the whole state into rows on
  every change. That grows with the data; measure it before changing it.

## Choices for Justin

Ordered by how much people would feel it. "Plan first" means a plan in the
format of `docs/agents/component-plans.md` before building.

1. **Draw each list once**: one layout per screen size through `mq`, and keep
   the swiped-in list instead of building it again. Why: up to three of every
   four rows a swipe builds go. App change, plan first. **Pick: yes.**
2. **A list that draws only the rows on screen**, a new `@layerd/ui` piece on
   virtua inside the library `Scroller`. Why: lists stay quick at 500 rows as
   at 50. Library piece, plan first; after choice 1 and a new measurement.
   **Pick: yes.**
3. **Start the map after the list shows, and load other screens when first
   opened.** Why: first taps answer sooner (#439: busy 2.4 s, not 3.5 s, without
   the map). A small "after first paint" library helper, plan first. **Pick: yes.**
4. **Load the Projects counts in one request** (`query.batch` or a counts query).
   Why: Projects stops costing one request per project. Plan first. **Pick: yes.**
5. **Photos: lazy below the screen, a small copy made at upload, a steady photo
   address.** Why: lists and grids load a fraction of the bytes, and the phone
   stops fetching the same photo again. A new file field and a one-off pass for
   stored photos; the library image piece passes `loading`, `width` and
   `height`. Plan first. **Pick: yes.**
6. **A loading screen that waits for the first screen** (its list and visible
   photos, with a time limit), then fades; the map fades in when ready. Why: no
   popping in. Plan first, after choice 3. **Pick: yes.**
7. **Check that Vercel and Supabase share a region.** Why: if not, every start
   waits 16 times over. A look in two dashboards, no code. **Pick: yes.**
8. **Update Svelte to 5.59.2 and SvelteKit to 3.4.1**, adapter-vercel staying on
   its patched 7.0.0. Why: fixes, a little less code. Small plan. **Pick: yes.**
9. **Share the Svelte MCP server in the repo** (`.mcp.json` and settings). Why:
   agents read current Svelte docs and check components. **Pick: yes.**
10. **Add Svelte's skills and subagent** through `/oneezy-skills`. Why: the MCP
    server already gives the docs and the checker. **Pick: no for now.**
11. **`content-visibility: auto` on rows instead of choices 1 and 2.** Why: it
    skips drawing, not building, rows. **Pick: no.**
12. **Photos at 1024 px instead of 2048.** Why: shrinks report pictures too; the
    small copy gives lists the win. **Pick: no**, unless reports print well.
13. **Vercel Image Optimization or Supabase transformations.** Why: per-photo
    fees; fresh signed links defeat their caches; Supabase needs Pro. **Pick: no.**
14. **Make each dashboard list its own route.** Why: routes fight the swipe;
    `import()` gives the smaller download without them. **Pick: no.**

## Sources

Read 2026-11-29. Svelte docs through the Svelte MCP server.

- SvelteKit: [performance](https://svelte.dev/docs/kit/performance), [link options](https://svelte.dev/docs/kit/link-options), [$app/navigation](https://svelte.dev/docs/kit/$app-navigation), [remote functions](https://svelte.dev/docs/kit/remote-functions), [shallow routing](https://svelte.dev/docs/kit/shallow-routing), [snapshots](https://svelte.dev/docs/kit/snapshots), [images](https://svelte.dev/docs/kit/images), [adapter-vercel](https://svelte.dev/docs/kit/adapter-vercel), [configuration](https://svelte.dev/docs/kit/@sveltejs-kit-vite), [CHANGELOG](https://github.com/sveltejs/kit/blob/main/packages/kit/CHANGELOG.md), [kit#14793](https://github.com/sveltejs/kit/pull/14793)
- Svelte: [best practices](https://svelte.dev/docs/svelte/best-practices), [$state](https://svelte.dev/docs/svelte/$state), [each](https://svelte.dev/docs/svelte/each), [await block](https://svelte.dev/docs/svelte/await), [await expressions](https://svelte.dev/docs/svelte/await-expressions), [svelte:boundary](https://svelte.dev/docs/svelte/svelte-boundary), [svelte module](https://svelte.dev/docs/svelte/svelte), [CHANGELOG](https://github.com/sveltejs/svelte/blob/main/packages/svelte/CHANGELOG.md)
- Svelte AI: [overview](https://svelte.dev/docs/ai/overview), [AGENTS.md](https://svelte.dev/docs/ai/instructions), [remote setup](https://svelte.dev/docs/ai/remote-setup), [tools](https://svelte.dev/docs/ai/tools), [skills](https://svelte.dev/docs/ai/skills), [subagent](https://svelte.dev/docs/ai/subagent), [Claude Code plugin](https://svelte.dev/docs/ai/claude-plugin); the live server `https://mcp.svelte.dev/mcp`
- Claude Code: [MCP](https://code.claude.com/docs/en/mcp), [permissions](https://code.claude.com/docs/en/permissions#mcp)
- Browsers: [MDN img](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/img), [MDN decode()](https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/decode), [MDN compatibility data 8.1.11](https://github.com/mdn/browser-compat-data), [HTML lazy loading](https://html.spec.whatwg.org/multipage/urls-and-fetching.html#lazy-loading-attributes), [web.dev content-visibility](https://web.dev/articles/content-visibility)
- Lists: [virtua](https://github.com/inokawa/virtua), [its Svelte props](https://github.com/inokawa/virtua/blob/main/src/svelte/Virtualizer.type.ts), [TanStack Virtual for Svelte](https://tanstack.com/virtual/latest/docs/framework/svelte/svelte-virtual), [its adapter source](https://github.com/TanStack/virtual/blob/main/packages/svelte-virtual/src/index.ts), [its Virtualizer API](https://github.com/TanStack/virtual/blob/main/docs/api/virtualizer.md), [@humanspeak/svelte-virtual-list](https://github.com/humanspeak/svelte-virtual-list), [svelte-tiny-virtual-list](https://github.com/jonasgeiler/svelte-tiny-virtual-list), [Bundlephobia](https://bundlephobia.com/package/@tanstack/virtual-core); versions and dates from the npm registry
- Map and hosting: [maplibre map events](https://maplibre.org/maplibre-gl-js/docs/API/type-aliases/MapEventType/), [Vercel Image Optimization](https://vercel.com/docs/image-optimization), [its pricing](https://vercel.com/docs/image-optimization/limits-and-pricing), [fluid compute](https://vercel.com/docs/fluid-compute), [Supabase image transformations](https://supabase.com/docs/guides/storage/serving/image-transformations), [Supabase Smart CDN](https://supabase.com/docs/guides/storage/cdn/smart-cdn)

Not available or not checked: GitHub's API was closed to repos outside this
project, so GitHub files were read raw and pull requests as pages. TanStack's
docs page does not say what its Svelte functions return; the source does.
Vercel does not say whether its optimizer passes the viewer's sign-in. Not
checked: Trident's Supabase plan and region, and whether next.app is a preview
deployment. None of the suggested changes was measured here.
