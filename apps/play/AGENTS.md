# apps/play

The playground and the sole exception zone (#4): demos may break every
rule in the root and UI `AGENTS.md`. Nothing here is a template for the
library or the production apps. The MQ and rails demo routes under
`src/routes/(play)/demo/` are the working reference that ADR 0002 cites;
keep those running.

## The play shell (#342, #584)

play.tridentcubed.com is a Svelte shell, like Storybook: a menu lists
everything, and each entry opens in the page beside it. The shell's code is
`src/lib/shell/`; its pages are `src/routes/(shell)/`; the pages it frames
are `src/routes/(bare)/`. Justin set its shape on 2026-12-02 (#584).

### What it lists

Four kinds, each found from files at build time (`catalog.ts`,
`entries.ts`), so adding one is adding a file:

- **Docs**: `src/routes/(bare)/pages/<name>/+page.svelte`. Welcome is the
  first page (`/`); Colors and Typography open at `/docs/<name>`. Written
  with library pieces and theme classes, in plain words.
- **Prototypes**: whole screens written by hand, one HTML file per version
  at `src/prototypes/<topic>/<version>.html`, opened at
  `/prototype/<topic>`. The versions work like the branches (Justin,
  2026-12-01): `main.html` is the one agreed on, `next.html` the agreed
  change being made, and `a.html`, `b.html`, `c.html`… ideas to try that may
  not be wanted. An idea becomes Next, and Next becomes Main, only on his
  word (git history keeps the old one). Any other name stops the build. New
  prototype work is a new letter unless he says it is the agreed change.
  Topics may sit in folders (`src/prototypes/report/cover/main.html` opens
  at `/prototype/report/cover`), and a file on its own
  (`src/prototypes/x.html`) is a topic with only Main.
- **Components**: every component in the UI library, read from the library
  itself. See "Components from the library" below. Nothing is written by
  hand here and nothing is copied.
- **Playground**: the play app's own Svelte test pages
  (`src/routes/(play)` and `(mq)`), each opened at `/playground/<path>`; the
  pages themselves still work at their old addresses.

### A prototype is a plain page

A prototype fills whatever screen it is given, like a real app: no zoom, no
canvas and no buttons of its own. Start from `src/prototypes/kit/main.html`
(a screen) or `src/prototypes/paper/main.html` (a page made to be printed,
Letter size, seen on the Paper screen). The rules are in the kit's first
comment: lay out with the page's own width and height, read
`data-theme="light|dark"` on `<html>`, one file with nothing loaded from
elsewhere, made-up names and numbers only. For the Container control a
prototype marks the box its container queries measure with `data-container`
(otherwise the body is used). `src/prototypes/workflow/main.html` is an older
poster with a zoom of its own and is sent to the client: leave it byte for
byte unless Justin asks.

Every prototype file also opens on its own, with nothing of play around it,
at a short address: `/workflow` for Main, `/workflow/next`, `/workflow/a`
(`src/routes/[...path]/+server.ts`, built once into plain pages). These are
the links to send people; "Copy client link" in the Controls copies one. The
build stops if two files want one address or one starts like a play page
(`/prototype`, `/component`, `/docs`...).

### The menu (`sidebar.svelte`, `tree.ts`)

The library's Logo ("Playground"), a search Input, then four sections that
fold away like the app's menu sections (they keep the small arrow).
Everything under them is a folder with at least a Main, drawn with the
library's Accordion and a folder icon, shut or open (Justin, 2026-12-02): a
press on a folder's name opens its Main and unfolds it, and the menu stays
open on a phone so the viewer can go on down into it; the folder icon only
folds. A press on a file's name opens it in the normal view and shuts the
menu on a phone; the small device icon at the far right of the row opens the
same file on the devices. The open file's whole row is lit as one piece.
Folders start shut but for the one the page is in; what the viewer folds by
hand is kept on the device (`play:v3:menu`).

Atoms, Molecules and Organisms are pages too: `/component/atoms` shows every
piece of that folder at once, each in a card that opens it (`catalog.ts`
adds the entry, `/render#all=atoms` draws it).

### No top bar: two floating buttons

`float.svelte` draws the only two things play puts over a page: the menu's
button top left (`shell.svelte`) and the Controls' button top right
(`board.svelte`). There is no bar, no strip behind them and no zoom buttons:
the page or the devices take the whole room (`canvas.top` keeps the fitted
devices clear of the buttons).

### The Controls (`board.svelte`, `settings.ts`, `dock.svelte`, `sheet.svelte`)

The same on every page, as his Storybook had them, kept small (Justin,
2026-12-02): no describing text, each choice a library Select dropdown, and
the long lists (Props, Container) folded away until opened.

- **Client link** (the page alone) and **Settings** (this page in play with
  every control as it is) copy a link.
- **Versions**: one, or several side by side.
- **Theme**: System, Light, Dark or Both. Components open on Both.
- **Direction**: across or down, for things shown side by side.
- **Background**: none, grid or checker, behind a component.
- **Colour theme**: Default, Dracula, Retro, Corporate, Cyberpunk, the
  library's own (`data-theme` in `css/6-themes/themes.css`). Not for
  prototypes, which bring their own colours.
- **Screens**: none is the normal view. Monitor 1920 × 1080, Laptop
  1470 × 956, Tablet 820 × 1180, Phone 393 × 852, Paper 816 × 1056 or
  Custom draw the page on each at its real size (`devices.ts`,
  `device.svelte`), packed to fill the page at one scale (`pack.ts`). The
  page inside a device has no zoom of its own; the canvas around them zooms
  (drag, scroll, Ctrl+wheel, pinch anywhere, #361). Names are generic, never
  a make or model.
- **Props**, for a component: see below.
- **Container**: holds the page's container to a width, for container
  queries.

Where they show (`dock.svelte`): on a desktop, a panel the whole height of
the page that slides in from the right and sits beside the page. On a phone,
a sheet that slides up from the bottom (`sheet.svelte`, play's own piece on
the base `Component`, since the library's Dialog always covers the page):
it opens at 40% of the screen, its grab bar slides it to three quarters or
the whole screen, and let go lower than a quarter it closes. Nothing is laid
over the page in either, so the page stays in use while they are open.

Every control is written into the address
(`#v=main.a&s=none&t=both&d=across&b=grid&k=dracula&w=600x800&c=0`), and an
address wins over what was kept. `s=none` is the normal view and `s=on` the
devices last shown: those are the menu's two links. What the viewer picks is
kept on the device for every page (`play:v4:controls`), and only what they
picked: a control never touched keeps each page's own start, so a component
still opens in both themes. Whether the Controls are open (`play:v4:dock`)
and how tall the phone's sheet is (`play:v4:sheet`) are kept too.

### Pages scroll up and down only

Nothing on play scrolls sideways (Justin, 2026-12-02): a docs page, a
drawing and a starter prototype each keep to their screen's width, and
something wider (a table, a line of code) scrolls inside its own box. In a
frame the Controls choose the theme: `page.svelte` puts back any change a
drawn piece makes to the page's theme (the library's Metadata does).

### Components from the library (`src/lib/library/`)

Justin's rule (2026-12-02): no job copies the library into play; SvelteKit
and the monorepo pull it in.

- **Reading.** `vite.config.ts` reads the library's own source files from
  `packages/ui/src/lib/components/{atoms,molecules,organisms}` when the
  build (or the dev server) starts, runs the reader `library.ts`
  (`toLibrary`), and hands play the result as the constant `__LIBRARY__`
  (`entries.ts` exports it as `library`). The reader finds each component's
  props from its TypeScript, follows `extends` into the base component, and
  reads Justin's notes (`@tags`, `@story`, `@props name (control) [Category]
  - description`, `@ignore`, `@enable`, `@layout`), the rules of his old
  Storybook generator. Pages and Templates are left out. A new library
  component shows up with nothing added here. The dev server reads once:
  restart it after adding a component or a prop.
- **Drawing.** `/render` (`src/routes/(bare)/render/+page.svelte`) draws one
  component live. Vite brings the component files in through the workspace
  link (`import.meta.glob('@layerd/ui/components/...')`) and loads one only
  when its page opens. Its address says what to draw after the `#`:
  `c=atoms/button&story=color&p=<props as JSON>&bg=grid`. The Props panel
  changes only that address, so nothing reloads. A component that needs more
  than the panel can give (a list, a snippet) says so in plain words instead
  of breaking the page. `#all=atoms` draws every piece of one folder, each in
  a card; one that opens over the whole page (the Dialog) is named there
  instead of drawn.
- **Stories** are a component's menu files: Main, then his `@story` notes,
  or else one for each prop that takes a short list of values (Color,
  Appearance, Size...), each value drawn side by side.
- **Props panel** groups the controls Content, Layout, Styles, States,
  Events (`toGroups`). An event shows how many times the component told it.
- Play builds from the `play` branch, which takes every push to `next` by
  itself (`.github/workflows/play-follows-next.yml`; Justin, 2026-12-02), so
  a component made on `next` shows here about two minutes later.

### Rules that stay

- **Colours are the UI library's.** Justin's rule (2026-11-26): the shell
  brings no colours of its own. Its chrome is `@layerd/ui` pieces (Logo,
  Button, Input, Select, Switch, Accordion, Component) and the theme's
  classes (`theme-base`, `theme-heavy`, `bg-base-200-800`...). The library is
  frozen (Justin, 2026-11-30): never change `packages/ui` without his yes; a
  piece it lacks is built in this app from the library's base `Component`
  (`float.svelte`, `sheet.svelte`), and a library piece is dressed from outside with classes
  (the menu's Accordion).
- The first link, `/kit/starter`, forwards to `/kit`, and the old
  `/library/...` addresses forward to `/playground/...` (`vercel.json`).
- The site is public and so is this repository: made-up sample data only,
  never client names, jobs, photos or documents. Search engines are kept out
  by `vercel.json` (X-Robots-Tag) and the robots meta in `src/app.html`.
- Push to the `play` branch: Vercel builds only this app, in about a minute,
  with no GitHub checks. The `play` branch changes only `apps/play`: a fix
  that belongs to the library, the app or anywhere else is made on `next`,
  and reaches play with that push (root `AGENTS.md`, "Where work lands"). A prototype becomes Svelte only when it wins and
  turns into real app code, which goes on `next`.
- Tests: `pnpm --filter play test` (logic in `src/lib/shell/*.test.ts` and
  `src/lib/library/*.test.ts`).
