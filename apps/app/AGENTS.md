# apps/app (Report Generator)

Product vocabulary: `docs/trident/GLOSSARY.md`, via `GLOSSARY-MAP.md`.
Roadmap: `docs/trident/roadmap.md`. Shared conventions: root `AGENTS.md`.
Layout confirmed against SvelteKit docs on #42
(`docs/research/2026-09-26-sveltekit-app-layout.md`).

## Layout

```text
src/env.ts                     the settings the app reads (Kit 3 defineEnvVars), all optional
src/hooks.server.ts            session and actor into event.locals, Better Auth's /api/auth/*, the guard
src/lib/app/server/            server-only code: db/ (Drizzle schema, schema.sql, clients, claims.ts the
                               claims helper, policy.ts its SQL, triggers.ts what the database does by
                               itself, seed.ts the one seed and its SQL),
                               auth.ts, server.ts (the one claims helper + auth, and `requireStaff` /
                               `requireSignedIn`, the check every remote function starts with),
                               access.ts (the sign-in rule), permission.ts (the one permission check),
                               settings.ts, guard.ts, signin.ts, email.ts, testing.ts (test helpers),
                               rows.ts (the save command's work and the queries' reads), files.ts
                               (upload addresses and file links), store.ts (the file store: Supabase
                               Storage or a local folder), convert.ts (a picture the device could not
                               read, converted on the server and swapped in, #294), export.ts (the PDF
                               export: who may ask, the print document, the file name), pdf-browser.ts
                               (the export browser), activity.ts (the Activity's read, and what the
                               app records itself, #306)
scripts/seed-sql.ts            prints the one seed as SQL (`pnpm --silent --filter app db:seed-sql`)
src/lib/app/rows/              saving: rows.schema.ts (the row registry), rows.remote.ts (`saveRows`,
                               `fetchLists`), rows.utils.ts (the difference), rows.state.svelte.ts (the rows
                               state, #497: the one copy of the rows every screen reads and edits, who is
                               signed in, and its sync loop, rows.sync.svelte.ts)
src/lib/app/files/             files: files.schema.ts (the upload and convert requests, the picture sizes and
                               the types the server converts, what kind an attachment is and its icon),
                               files.remote.ts (`askUpload`), files.utils.ts (shrink, or send untouched, on the
                               device), files.state.svelte.ts (the upload helper: `Upload`, `startUpload`, and
                               `AttachmentUpload` for a PDF or video and the picture made of it, #327)
src/lib/app/pdf/               PDFs in photo groups (#327): pdf.utils.ts (PDF.js on the device: a PDF's pages
                               counted and drawn, once), pdf.constants.ts (the decoders, fonts and character
                               maps PDF.js reads for some PDFs, served with the app), pdf.state.svelte.ts (a
                               stored PDF's page count read from the PDF itself, for an Items PDF, #295)
src/lib/app/video/             videos in photo groups (#327): video.utils.ts (the length and the Thumbnail
                               made on the device, the app address that plays one)
src/lib/app/metadata/          metadata.utils.ts: every metadata field of a picture carried byte for byte into
                               the shrunk copy, the original's field list for the File row (#292), and the
                               time and place the file says; the test pictures in fixtures/ (drawn, no
                               client data)
src/lib/app/start/             the starting files the seed's rows point at, served at /start/... (routes/start)
src/routes/login/              the login page (server-rendered; emailed code, then Google/Microsoft)
src/routes/waiting/            Waiting for access, where a Guest is kept (server-rendered)
src/routes/(app)/              the signed-in app, drawn on the device (ssr off in its +layout.ts); its
                               +layout.svelte makes the one rows state, with its sync loop, and the one look
                               state, and starts them (#460, #497), and every piece inside reads them
                               (`getRows()`, `getLook()`; the loop is `getRows().sync`); it also
                               makes the Loading screen (#486, lib/components/), which a piece on the first screen
                               holds until it is whole (`getLoadingScreen().hold()`: the list, the map, a project's rows),
                               and draws the app, lib/app/shell/shell-app.svelte, once for every screen (#498)
src/routes/(app)/[[list=list]]/ the Dashboard at `/` and each list at its own address (`/customers`, #498); its
                               page draws nothing, since the layout draws every list
src/routes/(app)/projects/[project]/[[tab=tab]]/
                               a project at its own address, its Page, `/edit` and `/preview` (#499): its page
                               hands the id to the project query (lib/app/project/project.open.ts) and holds the
                               Loading screen for its rows; the layout draws the project over the Dashboard
src/params.ts                  the names a route's parameter may take (Kit 3 `defineParams`): `list` is one of the
                               Dashboard's lists (lib/app/dashboard/dashboard.utils.ts), `tab` a project's Edit or
                               Preview (lib/app/project/project.utils.ts)
e2e/                           the browser test (#498, Playwright, `playwright.config.ts`): a build served by
                               `vp preview` with the in-process database, signed in with the code the server
                               logs; `pnpm --filter app exec vp build`, then `pnpm test:e2e` from the root (a
                               Chromium that is not Playwright's own is named in CHROMIUM_PATH); CI runs it on dev
src/routes/api/                server routes the app calls: export/pdf, places, convert (#294)
src/routes/files/[id]/         the app's address of a file: checks the member, then sends a picture (#481) or a
                               PDF (#573) of 4 MB or less itself, kept on the device for good, or anything else,
                               a video too, on to a signed link
src/routes/video/[id]/         plays a stored video: what a video's Thumbnail links to in the PDF (#327)
src/routes/local-files/        the local folder store's signed addresses (no Supabase settings only)
src/routes/report/             a report's link, /report/<project>/<page>: what a report page's QR code
                               holds; sends the browser on to that project's Preview (behind sign-in)
src/lib/app/report/            the report (#468): its Preview (report-preview.svelte) and pages (pages/), a stored
                               PDF's page in its spot (report-pdf-page.svelte), the trip line, the zoom bar,
                               the page strip, presenting, the PDF download and how a panel flows into pages
                               (report.flow.ts); and the report link: report.utils.ts builds it and the app
                               address it opens
src/lib/app/activity/          the Activity (#306): activity.remote.ts (`fetchActivity`, an Admin's only;
                               `recordActivity`, a project opened or its PDF downloaded), activity.note.ts
                               (`noteActivity`, which loads that command when first used), activity.types.ts
                               and activity.utils.ts (the Grouped view's runs); its pieces (#465): the log
                               (activity-log.svelte, drawn in Settings, and its rows, activity-list.svelte),
                               the phone's sheet (activity-sheet.svelte) and the bell with its state
                               (activity-bell.svelte, activity.bell.svelte.ts)
src/lib/app/signature/         Email Signature (#354): signature.utils.ts (a signature from the Team record, the
                               signature Sheets filling in the rest), .types.ts, .constants.ts, and the
                               editor's state, signature.state.svelte.ts (#464); the server's
                               work is lib/app/server/signature.ts (who may open which), its pictures made with
                               sharp in lib/app/server/picture.ts and the Sheets read in lib/app/server/sheets.ts,
                               asked at routes/api/signature (its own Vercel function);
                               routes/signature/[file] answers a signature's pictures to anyone, since every
                               reader's mail app loads them signed out (`/signature/<hash>.png`, kept for
                               emails already sent); everything a copied signature holds is on the go
                               address (#604, lib/app/server/go.ts: GO_ORIGIN, else the app's own address; on the
                               go host nothing else answers), at clean names with no code in them (#624): its
                               photo and banner are Live pictures (#605), routes/team/[name]/[file]
                               answering `/team/<name>/signature.png`, `banner.png` and `banner` (the link of
                               the banner showing now) from the signature's live record (lib/app/server/live.ts,
                               the `signature_live` table, read by name with no one signed in; a group's
                               addresses, `/email/groups/<name>/`, are built but answered only with #616);
                               the name is the Team record's name, or a group's short name, in kebab-case
                               (signature.name.ts), made once, every earlier name still answering; its email
                               icons and BBB logo are the shared static folder's `emails/` files, answered
                               byte for byte by routes/email/[file], and its logo is the folder's
                               `/branding/logo-dark-horizontal.png`; signature.live.ts builds the addresses
                               and says which banner shows now and how long an answer is kept, and
                               lib/app/server/purge.ts resets a changed one on Cloudflare under every name; the company
                               banner (#606) is the banner every signature with none of its own shows, the
                               `default` row of the `signature_campaign` table an Admin sets
                               (lib/app/server/campaign.ts, its plain rules in signature.campaign.ts), drawn for
                               an Admin as the Campaigns list under the banner panel
                               (signature-campaigns.svelte, its window signature-campaign.svelte); the Banner
                               library (#625) is the `signature_banner` table (lib/app/server/banner.ts, its plain rules
                               and file names in signature.banner.ts), its banners in three folders answering at
                               `/email/banners/<folder>/<file>` to anyone (routes/email/banners, `answerBanner`),
                               offered before the Drive banners in every banner picker as `library:<id>` and made
                               from their kept upload, drawn for an Admin under the Campaigns list
                               (signature-library.svelte, its window signature-banner.svelte), the approved Drive
                               banners copied in once when an Admin's Banners are read (`fillBanners`); the
                               scheduled Campaigns (#607) are that table's `once` and `yearly` rows, listed
                               above it in the order they win: a save rewrites the campaigns of every live
                               record (`rewriteLive`) and resets, in one go, the signatures whose banner or
                               next switch changed, and whoever a running one covers reads its note (#608,
                               signature-running.svelte, the answer's `running`) in their Banners and under
                               their Preview's page; the screen is the Team member's
                               own record: its Edit holds lib/app/signature/signature-edit.svelte (the photo
                               and banner panels, lib/app/photo/photo-panel.svelte, and the group emails), its Preview
                               lib/app/signature/signature-canvas.svelte (the report's canvas, Copy in the zoom bar)
src/lib/app/start/files.server.ts the starting files' built addresses, for routes/start and the signature pictures;
                               server-only, so the app's barrel leaves its pictures out of what an installed app keeps
src/lib/app/look/              the look state every signed-in screen reads (look.state.svelte.ts, made in
                               routes/(app)/+layout.svelte): where the User is, since #497, with the rows in
                               the rows state (lib/app/rows/); the shapes and helpers of what the screens show
                               (look.data.ts, look.records.ts, look.team.ts, the samples) and the mapper
                               between the rows state and the rows (mapper/) (#462)
src/lib/app/shell/             the signed-in app's frame (#475): shell-app.svelte, which routes/(app)/+layout.svelte
                               draws and which keeps the look state, the address and the rows state's sync loop going;
                               the shell around every screen (shell.svelte), its bar, the add and save sheets and the
                               confirm
src/lib/components/            the app's own reusable pieces, in the library's tiers (Justin, 2026-11-30): atoms/,
                               molecules/, organisms/, each piece in a same-name folder, built on the library's
                               base Component, its test beside it; the Spinner (atoms/spinner, the one turning
                               picture every place shares, spinner.gif) and the Loading screen
                               (molecules/loading-screen)
src/lib/<feature>/             code two or more routes share: <feature>.remote.ts, .types.ts, .schema.ts
src/lib/<place>/               the app's own pieces for one place, by place (Justin, 2026-11-29): its
                               components, utils, types and state together, every name starting with
                               the place (lib/app/page/page-detail.svelte, page.utils.ts); a piece many places
                               use gets a folder named for what it is (lib/app/photo/)
src/routes/<group>/<route>/    +page.svelte thin; <route>.svelte renders it; <route>.<role>.ts beside it
```

- A feature starts beside its route and moves to `src/lib/<feature>/` when
  a second route imports it.
- An app component is made only when no library component does the job as
  it is (root `CODING_STANDARDS.md`, "Library first"; the library itself
  changes only on Justin's yes). A reusable one lives in
  `src/lib/components/<atoms|molecules|organisms>/<name>/`, built on the
  base `Component`; one place's own lives in `src/lib/<place>/`, built on
  the piece it extends.
- Every export in `src/lib` lands in the one app barrel, so an exported
  name carries its place too, right after its `to`, `fetch` or `create`
  (`fetchActivity`, `toPanelTally`): two places' bare names clash there and
  svelte-check fails, as a panel's `toTally` did against the Activity's.
- Support modules are `<folder>.<role>.ts` with the roles `remote`, `types`,
  `utils`, `schema`, `state`, `constants`. A colocated module that must stay
  server-only takes `.server.ts`.
- Route-colocated components are kebab nouns (`photo-grid.svelte`).
  Route-local types end in `Type`.
- `src/lib` is split like Play's (#670, model #668; CODING_STANDARDS.md
  "Folders"): the app's places in `lib/app/<place>/`, its reusable pieces in
  `lib/components/<tier>/<name>/`, and `lib/prototypes/` once the app has a
  lettered copy. Each has its own generated barrel; there is no catch-all `#lib`.
- Imports: `@layerd/ui` for the library, `#lib/app` and `#lib/components` for
  the app's own pieces (Kit 3 replaced the `$lib` alias with
  `package.json#imports`). Decided 2026-11-29 (#430), built on #461:
  `apps/app/package.json` carries the library's `sideEffects` line, so the
  build leaves out what a page does not use, and a file outside `src/lib`
  imports the app's pieces from their folder's barrel,
  `import { PageDetail } from '#lib/app'`, `import { List } from '#lib/components'`,
  and so does a component inside it. A TypeScript module inside `src/lib`
  imports another by path (`./x`, `#lib/app/<place>/<file>.js`): the barrel imported from inside
  itself makes a loop, and a value a module builds as it loads came out
  empty when the file it reads had not run yet. Also by path: a lazy `import()`, what the barrel
  leaves out (`lib/app/server/`, `.server.ts`, tests), and the service worker,
  type-checked on its own. A module only the server uses is named
  `.server.ts`: in the barrel, the pictures it brings in would join the
  files the installed app keeps. A component test gets stand-ins for the
  remote functions the barrel brings in (`src/test-setup.ts`).
- Every app component is designed with `/codebase-design` (root
  `CODING_STANDARDS.md`).

## Data

- Report definitions (inputs, panels, pages) are code in `src/lib/app/definitions/`,
  imported directly (`#lib/app/definitions/index.js`); no remote function reads them (#48).
- Remote functions are the data layer: `fetchX` for `query`, `query.batch`
  and `query.live`; `getXData` for `prerender`; `submitX` for `form`.
  `command` naming is decided on the platform map with persistence.
- Remote functions are public endpoints: each `.remote.ts` checks
  `getRequestEvent().locals` and throws or redirects itself. A
  `+page.server.ts` guards the page, not the data; the hook guards many
  routes. `.remote.ts` files import `#lib/app/server/...` but never live under it.
- `load` remains for redirects only.

## Known exceptions

The signed-in app is the look prototype's screens (#161), carried across
whole by #180, and it is still drawn as one screen:
`routes/(app)/+layout.svelte` draws `src/lib/app/shell/shell-app.svelte` once
for the Dashboard and every list, each at its own address since #498, and
for every project tab, each at its own since #499 (its page opens the
project, the layout draws it), and the other screens open over them from
`?screen=`; every
piece reads the look state (`src/lib/app/look/look.state.svelte.ts`) for where
the User is and the rows state (`src/lib/app/rows/rows.state.svelte.ts`, #497)
for the rows, and several files run to 1,000 lines. How that goes was decided on #449
(2026-11-29): the dead looks the prototype selector used to switch were
cleaned out on #459, so each part draws the one look it shows;
`routes/(app)/+layout.svelte` makes the one look state and pieces read
it with `getLook()` (#460: no piece takes a `look` prop, and a test draws
one with `withLook`), and the same layout makes the one rows state, read
with `getRows()` and drawn in a test with `withRows` (#497); every file moved to its place folder in `src/lib/`
under the names in `docs/research/2026-11-29-look-folder-tree.md` and the
look folder is gone (#461 to #475). The big files the tree marks for
splitting come next, each with its own plan (its step 2). Every screen then gets its own route at the addresses in root
`CODING_STANDARDS.md`, "Every screen is its own route" (#476), and what
the look state holds moves into the address, remote functions and small
states of each place, until it is gone. The browser-only Report Generator they replaced is
in `.archive/apps/app`.

The look state, its data and the mapper moved first, to `src/lib/app/look/`
(#462). The mapper is split the same way in `src/lib/app/look/mapper/`:
`look.mapper.ts` and its parts named for what they map
(`look.mapper.lists.ts`, `look.mapper.trip.ts`, `look.mapper.photos.ts`),
with what they share in `look.mapper.utils.ts`. Each round trip test sits
beside the mapper as `look.mapper.<part>.test.ts`
(`look.mapper.projects.test.ts`, `look.mapper.team.test.ts`), even when no
`<part>.ts` exists.

## Saving to the database

Decided on "Sign in and save to the real database" (#179), 2026-11-12;
the why is in ADR 0002, 0003 and 0005.

- **The claims helper is the only way to the database.** App code never
  imports the Drizzle client or opens a query any other way: every read and
  write runs inside the claims helper's transaction, which sets the acting
  User's claims and switches to the restricted role so Row Level Security
  applies. A test fails the build when another path appears. The one
  permission check runs before it; Row Level Security is the net behind.
  Get it with `const { claims } = await getServer()` and run work as
  `claims.run(locals.actor, (tx) => ...)`; a new table's policy is
  `organizationPolicy('<table>')` from `db/policy.ts`, or `userPolicy('<table>')`
  for a table each User keeps for themselves (the menu's pins, `pinned`), whose
  `user_id` the save command sets.
- **One save command: `saveRows`** (`src/lib/app/rows/rows.remote.ts`). Every
  change to a row (records, projects, panels, stops, entries, photos, status,
  Trash, roles) goes to the server through it as a batch of row changes,
  `{ changes: [{ changeId, table, id, operation: 'put' | 'delete', values }] }`.
  The lists load through `fetchLists`; a project's own rows (registry
  scope `project`, plus every row carrying its `projectId`) through
  `fetchProject` as it opens, taken in with the sync loop's `merge`. Do not add a remote function for a
  new kind of row. A named `command` is for what is not a row only: an
  upload address, a place lookup, a PDF export.
- **One copy of the rows, edited in place (Justin, 2026-11-29, #476).**
  The screens read and edit one copy of the organization's rows, and the
  sync loop sends what changed through `saveRows`: typing never waits on
  the server, and Not saved retries by itself. The copy and its loop left
  the look state for the rows state in `src/lib/app/rows/` (#497), made once
  in `routes/(app)/+layout.svelte` with `fetchLists` and `fetchSelf` and
  read with `getRows()`; a test (`routes/(app)/layout.test.ts`) fails when
  another place makes one. A project's page hands its id to
  `fetchProject`. No screen saves through a
  `form` or `command` of its own. The offline spec (ADR 0006) later keeps
  this same copy on the phone.
- **Adding a table** is one entry in the row registry
  (`src/lib/app/rows/rows.schema.ts`: its columns with their Valibot checks, its
  parent, its scope), its Drizzle table (with `rowColumns()` and
  `organizationPolicy`) named in `DRIZZLE_TABLES` of `src/lib/app/server/rows.ts`, and a
  rule in the one permission check only if it has one of its own. Then
  teach the mapper (`src/lib/app/look/mapper/look.mapper.ts`) both directions (screen
  state to rows, rows to screen state) and add a round trip test at the save
  seam (`look.mapper.test.ts`): state through the mapper, the save command and
  the queries back to equal state, order included. The save command and the
  queries read the registry, so they need no change.
- **Ids are UUIDs made on the device**, and the server sets created and
  updated times. The screens keep naming records by name; only the mapper
  translates names to ids.
- **Files go to private storage, never into a row** (ADR 0004, #187). A
  picture column is declared with `PICTURE` in the registry and keeps the
  app's file address (`/files/<id>`). A picture field uploads through the
  upload helper when given its `target` (`{ table, column, id }`); the
  server's `createUpload` checks the column holds files and asks the one
  permission check before it hands out an upload address.
- **A picture the device cannot read goes untouched** (ADR 0004, #294): a
  HEIC in Chrome on Windows and Android, a TIFF (`CONVERTIBLE_TYPES`), or a
  photo whose own copy fell short (#292). The upload helper then asks
  `/api/convert`, its own Vercel function with sharp and libheif, and
  gives the row the file's address only once the server's copy is swapped
  in. Only the member who sent the file may convert it, and the kind of
  picture (photo or logo) comes from its column. The untouched file is deleted once the copy checks out; when it
  cannot (a TIFF), it stays beside the copy, named on the file row
  (`original_path`). Camera RAW is turned down on the device for now.
- **Schema changes** are Drizzle schema edits tested on the in-process
  Postgres. Vercel builds never migrate the Supabase database. A trigger,
  which drizzle-kit cannot write, goes in `db/triggers.ts`: the in-process
  Postgres runs it, and each Supabase database is given the same SQL by hand.

## Help ? on every input

- **Every input a person types or picks in shows a help ? (Justin,
  2026-11-28: "anytime that we have data that can be entered in by a user,
  there has to be a help icon next to it").** On a library `Input`,
  `Textarea` or `Select` it is `help={rows.helpOf('<where>.<input>')}`, with
  the first draft of its text in `src/lib/app/start/help.ts`; before sign-in,
  where there is no rows state, the text itself. A new key's row is also added to
  each database's `help_text` (the seed only fills a new one), and the SQL
  goes with the change, or the ? stays hidden. The help check
  (`packages/tools/src/checks/help.ts`, before every commit and in
  `pnpm check`) stops a library one without `help`. It cannot see a plain
  `<input>`, a Radio or Switch row, or a field built from other pieces: give
  those a `Help` beside their label (panel-body's Ratio), and a review asks
  for it.

## Releases and What's New

- **A release is a tag and a GitHub release, nothing else (#157).** Each
  push to dev runs `.github/workflows/release.yml`: it works the version
  out from the commit titles since the newest `v*` tag
  (`src/lib/app/releases/releases.utils.ts`, breaking = major, feat = minor,
  fix or perf = patch, else no release), tags dev's newest commit and
  publishes the GitHub release with notes shaped like What's New
  (`scripts/release.ts`, `--dry-run` previews, `--first` previews v1.0.0,
  `--head <tag>` writes an older one's notes again). Nothing is committed for a
  release, so dev stays a fast-forward of next. Never tag or publish by
  hand.
- **The version comes from the tags.** A build reads them from git
  (`src/lib/app/releases/releases.server.ts`; Vercel's copy has none, so it
  fetches them from the public repository) and writes the label into the
  app (`__APP_VERSION__`, `vite.config.ts`) and into What's New's history.
  On dev and main a build with something new is the release being made, so
  it shows `v1.2.0` before the workflow has made the tag.
- **Every push to next is a prerelease (Justin, 2026-11-27).** The same
  workflow tags next's newest commit `v1.0.0-next.1`, `-next.2` and on,
  whatever the push holds, and publishes a GitHub release named that and
  nothing more: no Pre-release badge, never Latest, made from next
  (`--target next`) and saying so in its first line, with what came since
  the one before. The count leads to the release to come: v1.0.0 before the
  first, then the version next's changes since the last release make
  (`v1.1.0-next.1`). next.app shows its version, and its build names it
  before the tag exists. Each one ends a What's New section, like a release.
- **The first release is made (Justin, 2026-11-27).** `IS_RELEASING` in
  `releases.utils.ts` is on: the push that brought next into dev made
  v1.0.0. Each later push to dev with a feature or a fix makes the next
  version, and dev still takes next only on Justin's word.
- **What's New is the one update prompt (Justin, 2026-11-27).** It opens
  by itself the moment a new version is out, and when the app is opened on
  something new; its button reloads onto the newest version. There is no
  "New version, tap to update" note on any branch.
- **A dev release is told in its highlights (Justin, 2026-11-28).**
  next.app lists every commit's `What's New:` line, his view as the
  developer. People on dev.app get each release in its own words instead,
  `src/lib/app/releases/highlights.ts`, keyed by version: under Features, each
  feature a short bold title in the dark text with one to three short
  highlights on light green bullets, then Fixes the same way on blue.
  dev.app's What's New and the release's GitHub notes show them in place of
  the lines, and each release on dev writes the GitHub notes of the ones
  before it again, so every page reads as `highlights.ts` has it now. They
  are written as the work lands, not at the end:
  1. **Every change rewrites them in the same pull request (Justin,
     2026-11-28: "in the same breath").** A change people on dev.app will
     notice writes its `What's New:` lines, then rereads the whole of the
     version next leads to (the base of next's version: `v1.2.0-next.19`
     leads to `1.2.0`; `node apps/app/scripts/release.ts --branch dev
     --head origin/next --dry-run` names it) and rewrites it so it tells
     each feature in its **final form**: edit, merge or remove what is
     there, and add a feature only for something new. A big feature (the
     photo editor, notifications) always keeps its place; how it was built,
     round by round, stays in Next, every change. A fix is only for a problem
     people on dev.app had; one made and mended on next never reached
     them. A change seen only on next.app leaves them alone. A released
     version's highlights change only on Justin's word.

     **Plain words (Justin, 2026-11-28).** Write for someone who is not
     technical, in words an eighth grader reads easily. A title names the
     feature in a few words, to the point: `Email signatures in the app`,
     `Better photo editor`. Each point says what the feature does for
     people, and what they should do about it when that matters (`Team
     members: please set up your signature here soon. The old Google Sheet
     is going away.`). `src/lib/app/releases/highlights.test.ts` holds the
     shape: titles of five words at most, one to three points of 25 words at
     most, and none of the words of the work behind the app.
  2. **next.app shows them as they stand.** Its What's New has two tabs,
     named for the app each tells (Justin, 2026-11-30): Dev, the release
     notes, with them on top as "Coming to dev", exactly as dev.app will
     show them, then each release on dev; and Next, every change, every
     line. Justin reads Coming to dev there.
  3. **Before next moves to dev, on his word,** check them against every
     `What's New:` line since the last release (`git log
     v<last>..origin/next`); if they miss something, land the fix on next
     and have him read Coming to dev again. Then next moves to dev.
  A release without its highlights is not made: dev's build stops (dev.app
  stays on the version before) and so does the release workflow, each
  naming the missing version. A prerelease needs none.
- **A dev release is one section, dated the day it reached dev (Justin,
  2026-11-27).** However many days its work took on next, a release made
  on dev is one What's New section and one `## <date>` in its GitHub notes,
  dated by its tag (the workflow tags it the moment the push lands), or
  today for the one being made. next.app keeps a section per prerelease
  and per day.
- **What's New always opens on its glow (Justin, 2026-11-27).** It is a
  full library `Dialog` (`variant="full"`): on a phone it fills the whole
  screen, with no grab handle, and its list fades out under the head and
  above the button as it scrolls (`fade="y"`, the library `Scroller`). Its
  head is the library `Glow` from edge to edge, ending on the library's wave
  `Divider`, which takes its own room under padded words and hangs a pixel
  past the glow's edge so no line shows; the X is at the top right. It
  names the release in view, with what it brought under it: its
  features, fixes and cleanups, each count after its kind's icon in the
  words' own colour, centred (Justin, 2026-11-30), and not its day or
  time, which its section's title gives. As the list scrolls down it moves from
  v1.0.0-next.6 to next.5, next.4 and on, each in its own pair of theme
  colours (`toReleaseGlow`), the light easing from one to the next. The
  newest says "New release" when it holds something the person has not
  seen, else "Latest release"; older ones "Earlier release". next.app's
  Dev tab says "Coming to dev", then "On dev now" and "Earlier
  release". Every section
  is open, and every line looks alike: nothing is marked new line by line.
- **The scroll opens the section it reaches (Justin, 2026-11-30).** The
  head names the section crossing a thin band a fifth of the way down the
  list, or the first one at the list's very top, which the band never
  meets while it is shut. With Auto Open on (the switch on the left of the
  row under the glow, plain on the white with its name beside it,
  next.app's two tabs on its right) that
  section slides open where it stands, with no glide to the top, which
  jolts a list being scrolled; a tap opens one in place too. The open one
  below it shuts at once, which moves nothing above it; one above it
  shuts only once the scrolling stops, the list held still by what it
  took away. Shut while the list moves, it shifted the list under the
  finger, and a phone ignores any correction made mid-swipe, so the
  section just reached jumped open instead of sliding. With Auto Open
  off, a tap glides its section to the top, as before. Each section is watched by the
  base component's IntersectionObserver (`observe`, wrapped round the
  Accordion, which keeps its own to itself), and the library's scroll
  helper (`ScrollClass`) says when the list is at its top and when it
  stops, never reading the scroll by hand. It answers only the person's scrolling, never the sections it opens
  and shuts. Both tabs, and dev.app when next moves there; each device
  keeps the switch's pick, on to start. It is the start of the feature
  videos: the section the scroll opens is the one whose video will play.
- **next.app's every change says when, and where from (Justin,
  2026-11-30).** Each section's title gives the time it reached next beside
  its day, right after an @ and smaller, with no space before its am or
  pm, so the day leads (`2026-11-29 @10:30pm`), and its list ends with
  Sources, in grey bullet points, each whole line a link: `Ticket #498` for
  each ticket a title or a `Closes`/`Refs` line names (by its number, not
  its title), `PR #545` for each pull request that brought the work (read
  at build time from the public repository's list of pull requests, `git
  ls-remote`), and `Claude chat #498` for each Claude Code chat its commits
  name in their `Claude-Session:` line, so keep that line on every commit. The release notes, Coming to dev and dev.app show
  neither.
- **What's New is plain (Justin, 2026-11-27).** It lists each day under
  its date in bold (`2026-11-27`, the team's clock), and in it the
  Features and Fixes people notice, in everyday words, then on next.app
  the housekeeping, under Cleanup on a purple dot, apart from the grey
  Sources (Justin, 2026-11-29; named and coloured 2026-11-30). Every release also
  ends a section, so each section is one release's day, naming its version
  and linking its GitHub notes.
  The days and the notes written from them live in
  `src/lib/app/releases/history.utils.ts`.
- **Every commit says what it did, in plain words (Justin, 2026-11-29).**
  Its message body carries one line per thing it did: `What's New: Pin
  anything to the menu.` Short, everyday words an eighth grader reads
  easily, 25 at most, no code names, no ticket numbers (the notes add
  those). A `feat`, `fix` or `perf` is only for what people will notice; its
  lines show as Features or Fixes. Every other kind (`refactor`, `docs`,
  `test`, `ci`, `chore`) is housekeeping, the work nobody sees, and its
  lines show on next.app and in next's GitHub notes under Cleanup, so
  no version says nothing of its work: say what was done and why it
  matters (`Every screen tells a phone from a desktop the same way. Nothing
  looks different.`). Housekeeping never changes a release's version and
  never reaches dev.app, whose releases are told in their highlights. The
  commit-msg hook (`.vite-hooks/commit-msg`, `toCommitProblem` in
  `history.utils.ts`) stops a commit without a line, merges, reverts and
  fixups excepted. A version whose commits still carry none lists their
  titles. A feature or fix with no line goes under the GitHub notes'
  folded Other changes. The commits made before this rule have their words
  in `src/lib/app/releases/notes.ts`, keyed by their title words, with the
  housekeeping of the versions that said only "Behind the scenes"; never
  add to it, write the line instead. The repository and its releases are
  public: no client names, data or screenshots in either.

## The installed app

Decided on "Install the app on phones" (#199), 2026-11-17; the why is in
ADR 0007. Working with no signal is the offline spec's (ADR 0006): none of
it belongs here.

```text
src/routes/manifest.webmanifest/   the manifest: a server route, with its builder and test beside it
src/app.html                       the page head's links to the manifest and the Apple touch icon
packages/ui/static/install/        the icons (shared static files)
scripts/icons.ts                   remakes the icons from the dark logo on black (`pnpm --filter app icons`)
src/service-worker/                the service worker: index.ts, its own tsconfig, and
                                   service-worker.utils.ts, what it stores and what a request gets, as
                                   plain tested functions
src/routes/offline/                the Needs Internet screen the service worker shows
src/lib/app/install/               Install App: install.constants.ts, install.state.svelte.ts (it starts
                                   hearing the browser in src/hooks.client.ts) and install-how-to.svelte; used by
                                   lib/app/menu/menu-account.svelte and routes/login/login.svelte
src/lib/app/update/                the update rule What's New's button follows, its test and the
                                   service worker's words; in lib because the service worker reads its
                                   one message (update.constants.ts) too
```

- **Data always comes from the server.** The service worker never stores
  or answers data. It answers this version's built files, the named
  static files (`KEPT_STATIC`) and the PDF reader's files from the device,
  and gives a page request that fails the Needs Internet screen. Every
  other request goes to the network untouched: remote functions, server
  routes, file addresses and anything that is not a plain read. That rule
  is the one tested function beside `index.ts`; change what a request gets
  there, test first.
- **The service worker keeps a named list.** On install it stores this
  version's built files, the Needs Internet screen and `KEPT_STATIC`,
  nothing else. Every app serves the same static folder
  (`packages/ui/static`, 99 MB with the Website's videos and photos), so a
  static file the installed app needs is added to `KEPT_STATIC` by name.
- **Each file is downloaded once (#571, Justin, 2026-12-01: "we should
  not be re-downloading everything").** A built file's name changes
  whenever the file does, so an install copies every built file an older
  version's store holds and asks the network only for new names; the
  Needs Internet screen and `KEPT_STATIC` keep their names when they
  change, so they are always asked for. The PDF reader's files (character
  maps, fonts, decoders and its worker: 53 files, 4.1 MB only a PDF needs) are
  left out of the install: each is kept the first time a page asks for
  it, in the lasting store (`trident-lasting`), which no update empties;
  a new version removes from it only the files it no longer reads. They
  are named in `service-worker.utils.ts` by pdfjs-dist's names, and its
  test fails when `lib/app/pdf/pdf.constants.ts` lists one it misses.
- **The app answers the manifest; it is not a static file.** A file in the
  shared static folder would be the Website's manifest too. The name
  follows the address the manifest was asked on: `app.tridentcubed.com`
  gives "Trident Cubed" and "Trident", any other address gives "Trident
  Cubed Dev" and "Trident Dev". No setting and no environment variable.
- **Addresses and icon names are written once,** in
  `src/lib/app/install/install.constants.ts` (`MANIFEST_PATH`, `OFFLINE_PATH`,
  `WORKER_PATH`, the icon URLs, `LOGO`, `KEPT_STATIC`, `BLACK`). Import
  them. The sign-in guard (`src/lib/app/server/guard.ts`) opens those paths
  and files, each by its one address, to a signed-out browser, which asks
  for the manifest, the icons and the service worker with no session.
- **The Needs Internet screen works alone.** The service worker answers
  with it at whatever address was asked for, so it is prerendered and
  starts no SvelteKit router, which would try to draw the asked-for route.
  Try Again and the browser's `online` event are a plain reload.
- **Updates use the default handover.** A new service worker waits until
  the app is closed; it does not call `skipWaiting()` on install. A tap on
  What's New's button asks the waiting worker to take over and reloads, and
  the tap waits while the Save state is Saving or Not saved.
  SvelteKit's own version check (`updated` of `$app/state`) is the only
  thing that says a new version exists: as the app opens, whenever it comes
  back into view and once an hour. Nothing asks on a timer of its own
  (#572), and What's New reads the history once per new version, the
  browser keeping its copy (`cache: 'no-cache'`). What's New then asks the browser to
  fetch the new service worker, since an open app loads no page and the
  browser looks for one only then. When to switch is the update rule
  (`src/lib/app/update/update.state.svelte.ts`); change it there, test first.
- **Each request names its version (#401).** Vercel's Skew Protection
  keeps a browser on the deployment it started with by a cookie
  (`__vdpl`), and a request sent from a service worker is no page load to
  Vercel, so the cookie holds it on that deployment. So the service worker
  names the deployment itself: its install asks for its own files with
  `x-deployment-id` set to the deployment it was built in
  (`__DEPLOYMENT_ID__`, written in by `vite.config.ts`), and a page load
  is asked of the newest one (`x-deployment-id` empty, `cache:
  'no-store'`). The server sets the cookie to the deployment that served
  each page and marks the page `no-store` (`src/lib/app/server/pin.ts`), so
  the page's files come from the same one. Navigation preload stays off:
  the page is asked for here, and preload would ask a second time. Before
  #401 an install asked for the new files under the old cookie, got 404s
  and never finished, so Reload had nothing to switch to.
- **Nobody stays on an old version (Justin, 2026-11-26).** With a newer
  version out, What's New's X, a tap outside and Escape do what its button
  does. A reload made for the newest version that still brings an older
  page clears the service worker and its caches and reloads once per
  version and tab (`src/lib/app/update/rescue.ts`).
- **Ask the browser what it can do.** Install App knows three things, each
  asked of the browser: whether the app runs installed, whether a one-tap
  install was offered, whether an install just happened. Nothing reads the
  user agent or the platform; the User picks iPhone or Android in the
  how-to.
- **Run it on a production build.** The service worker is registered from
  a build only: `pnpm exec vp build`, then
  `pnpm exec vp preview --host --port 4174`. SvelteKit 3 would register it
  from the dev server too; the shared config (`packages/config/vite`) turns
  that off, so a dev page is never answered from stored files.
- **Pages link their files from the root** (`paths: { relative: false }` in
  `vite.config.ts`), because the Needs Internet screen is shown at addresses
  it was not made for.
- Labels are Title Case: "Install App", "Needs Internet", "Try Again".
