# apps/site (tridentcubed.com)

Shared conventions: root `AGENTS.md`. The app layout rules in
`../app/AGENTS.md` apply here too; this file holds what differs.

- `src/lib` is split like Play's (#671, model #668): the site's places in
  `lib/app/<place>/`, imported from the `#lib/app` barrel; `lib/components`
  and `lib/prototypes` come when first needed. There is no catch-all `#lib`.
- Data lives in `src/lib/app/<topic>/<topic>.remote.ts` (about, contact, email,
  faq, globe, icons, partners, sections, services, team, testimonials) and
  is imported from `#lib/app` (Kit 3's `package.json#imports`; `$lib`
  is gone). `prerender` for build-time
  content (`getXData`), `query` for Sheetari reads (`fetchX`), `form` for
  contact (`submitX`).
- Sheetari is read live; nothing reads a local snapshot.
- The globe component is a known hack: minimal changes until the Report
  Generator is done.

## Known exceptions

`home/home-page.svelte` (1,059 lines; moved out of the loose `HomePage.svelte`, #619) waits for "UI library
cleanup" (#33), not a mid-feature fix. Its `submitContactData.enhance` call
still uses the callback shape Kit 2.61 changed; the Kit 3 upgrade (#83)
left it alone. Whether the contact form still submits is checked by hand
on #15: it posts to a live Zapier hook, so never submit it from a test or
a session.
