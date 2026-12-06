# Coding standards

Read when reviewing a change (`/code-review` reads this file). What a check can
catch is a check, not a line here: this file holds the judgement calls the
checks cannot make. `AGENTS.md` points here.

## Design every component with `/codebase-design`

Justin's rule, 2026-11-29: every component, in the library and in an app,
is designed with Matt Pocock's `/codebase-design` before it is built or
changed. It is a deep module: a lot of behaviour behind a small set of
props, its inside split into small parts that are not part of those props.
The deletion test decides whether a piece earns its keep: if deleting it
only makes its code reappear in each place that used it, it does; if
nothing reappears, it was a pass-through and goes.

## Library first (the apps and the library)

Justin's rule, 2026-11-29: before writing anything by hand, reach for what
the library already has: a component, a helper, a theme colour. Don't repeat
yourself; the library's components and helpers exist so nothing is done
twice. Phone or desktop is the `mq` helper's answer, not the window width
read by hand; a colour is the theme's, not a palette colour typed in. Learn
how a library piece is meant to be used before using it: a piece used
wrongly is rework for Justin.

The library itself changes only on Justin's yes (2026-11-30,
`packages/ui/docs/adr/0003-the-library-changes-only-on-justins-yes.md`; a
check stops the commit). So each piece is one of three, in this order:

1. **The library piece as it is**, set from outside with its props.
2. **An app component in the app's `src/lib/components/`** (any app:
   `apps/app`, `apps/site`, `apps/play` and every new one) when the library
   does not give it: `<atoms|molecules|organisms>/<name>/<name>.svelte`,
   its test beside it, built on the base `Component` of `@layerd/ui` and
   held to the library's rules below (the look check covers it). A piece
   only one place uses lives in that place (`lib/<place>/`) and starts from
   the piece it builds on, as the app's Edit panel group adds its icon,
   tally and switch to the Accordion. When unsure, it is an app component.
3. **The library piece made more general**, a prop or a snippet any app
   could use, only once Justin says yes to that change. A library bug in
   the way is the same: tell him, and keep building in the app meanwhile.

**A piece is used through what it gives** (Justin, 2026-12-05, #674:
"everything is already built-in! so learn how to use it properly"), the
library's and the app's own alike, in this order:

1. **Its props**: `variant`, `size` (`xxs`), `color` and `appearance` or
   their shorthands (`base lite`, `neutral ghost`), `disabled`, and its own.
   Read the piece's props and its `<style>` block before using it.
2. **The app's theme file** (`apps/app/src/theme.css`; Play's Chrome theme,
   `apps/play/src/theme.css`) for anything the props leave: the library's
   theme variables and component theme variables
   (`--theme-button-p-xxs`, `--theme-lite-base-bg`). The library works out
   its own values (`--radius-button`, `--color-secondary-400`) once on the
   page's root, so a theme set lower down sets those too.
3. **A placing class**: its share of a row, `min-w-0`, a margin. Never a
   class aimed inside it (`[&_.btn-label]:truncate`,
   `[&>.accordion-head]:p-0`) or one setting a theme variable on it
   (`[--theme-button-p:7px]`).

When none of the three can do it, the piece lacks a knob: tell Justin, as a
library bug above. The reach check (`packages/tools/src/checks/reach.ts`)
stops a commit with a class that reaches inside; the files that had them
when it began are listed in `packages/tools/reach.json` and may only shrink.

An app component moves into the library only on Justin's word, as its own
ticket.

## Folders (every app)

Justin's rule, 2026-12-02: "Everything that we're settling on about how we
create apps needs to cross over to all of the other apps that we make."
Every app under `apps/`, today's and any new one, keeps its `src/lib` the
way the app's was settled (2026-11-29 and 2026-11-30):

- **One folder per place**, `lib/<place>/`, and every piece in it, or in a
  folder inside it, named for that place: `lib/shell/shell-app.svelte`,
  `lib/menu/menu.tree.ts`, never `lib/shell/board.svelte`. A piece many
  places use gets a folder named for what it is (`lib/window/window-head.svelte`).
- **Reusable pieces** the library lacks in
  `lib/components/<atoms|molecules|organisms>/<name>/<name>.svelte`, built on
  the base `Component`, as the library's are.
- **Nothing loose** in `src/lib` but the generated `index.ts`.

**Every app moves to the split lib** (Justin, 2026-12-05, #668: "This needs
to be done in every app"), one ticket each: Play first (#668), then
overview (#672), the site (#671) and the app (#670), so every app today is
split, and a new one starts split. Its `src/lib` holds only three folders, each with its own generated barrel, and no
catch-all `#lib`, so an import says where a piece comes from:

- `lib/app/<place>/`, the app's own places as above (`#lib/app`);
- `lib/components/<tier>/<name>/`, its reusable pieces (`#lib/components`);
- `lib/prototypes/`, ideas to try (`#lib/prototypes`), below.

The folders check (`packages/tools/src/checks/folders.ts`, #619) stops a
commit, and `pnpm check`, on a `.svelte` file that breaks these, reading
each app as it is: an app with `lib/app/` is held to the split rules. It
also stops any file outside `lib/prototypes` that imports a prototype.

### Prototypes are lettered copies

Justin, 2026-12-05 (`apps/play/docs/adr/0001-*.md`):

- A prototype of a real piece is an **exact copy** at the real piece's
  place under `lib/prototypes/`, with **the same name plus a letter**:
  `lib/components/organisms/app-bar/app-bar.svelte` is copied to
  `lib/prototypes/components/organisms/app-bar/app-bar.svelte` (Main) and
  `app-bar-a.svelte`, `app-bar-b.svelte` (ideas). Never a `variant` prop.
- **A1, A2… are versions of idea A** (Justin, 2026-12-05): each tries one
  more change to it, `app-bar-a1.svelte`, `app-bar-a2.svelte`. A version is
  named for the prototype even when it changes one of its parts: never
  `app-bar-group-a.svelte`.
- A whole page with no real piece yet is `lib/prototypes/pages/<topic>/`,
  and hand-written HTML waits in `lib/prototypes/+html/` until it becomes
  Svelte.
- **A winner replaces the real file.** Two winners both worth keeping
  become a `variant` prop on the real piece (`<AppBar variant="a" />`).
- **Only `lib/prototypes` imports a prototype**, so the real piece and a
  copy never meet on one page.

### Pieces to copy

What `/oneezy-component` copies in this repo, kind by kind:

| Kind | Copy | What it shows |
| --- | --- | --- |
| Foundation | `packages/ui/src/lib/base/component.svelte` | The base component every piece is built on; `packages/ui/docs/adr/0001-*.md` says how |
| Atom | `packages/ui/src/lib/components/atoms/chip/chip.svelte` | Props handed to the base component, which draws the one element; used in `apps/app/src/lib/record/record-labels.svelte` |
| Atom with several elements | `packages/ui/src/lib/components/atoms/button/button.svelte` | Its own markup, only because it is a button, a link or a checkbox with a label |
| Molecule | `packages/ui/src/lib/components/molecules/accordion/accordion.svelte` | Inner pieces are library pieces the caller sets through a prop (`deleteButton`) |
| Organism | none yet | The shared page shell becomes it once Justin approves it |
| App component | none yet | The first one Justin approves becomes it |

Where to look first: `packages/ui/src/lib/components/` and
`packages/ui/src/lib/base/helpers/`, then the app's `src/lib/components/`.

A colour is first a component's `color` prop (`primary`, `danger`), then a
theme class (`bg-surface`, `text-base-500`, or a pairing such as
`border-base-300-700`, which is one step in light mode and another in dark),
and never a palette name (`white`, `black`, `slate-500`), which skips the
theme and stays the same in dark mode (Justin, 2026-11-29).

## Load only what is used

Justin's rule, 2026-11-29, for every app and package: nothing is loaded for
a screen that does not use it. A big package (the Globe's three.js, the
charts' chart package) is loaded only when the piece that needs it is
drawn, with a dynamic `import()`, on the dev server as well as in the
built app.

## Generated barrels are never edited by hand

Justin's rule, 2026-11-29 (#497): never edit an `index.ts` or `index.js`
that the barrels generator writes (every `src/lib/index.ts` and the UI
package's sub-barrels), because whatever is edited there is overwritten.
Run `pnpm barrels` and commit what it writes. When a barrel is not written,
leaves out a file it should export, exports one it should not, or exports in
the wrong order, the fix goes in the barrel script
(`packages/tools/src/generators/barrels.ts`), never in the barrel. A plan
shows a barrel as regenerated, never with the pencil (✏️).

## Changing a component that is used

Justin's rule, 2026-11-29: before changing a component other screens or
apps already use (the site relies on library pieces too), find its blast
radius first, with pstack's `/blast-radius`: its exports, every caller, and
what could change for each. Then check the change everywhere it is used, on
a phone and a desktop, so every place stays the same, and show the before
and after pictures. Nothing changes for a caller unless Justin asked for it.

Moving files (`git mv`, only the import lines change) is proven without
pictures (Justin, 2026-11-29, #449): the build, the tests and the type check
pass, a script shows that every changed line is an import line, and the
built app is the same size before and after, so it cannot be slower.

Swapping a hand-made piece for a library piece can change a look, so it is
proven on every screen the piece is on (Justin, 2026-11-29, #449): tests
written first cover what the piece does, then one before and after picture
per screen on a phone and a desktop. Justin is told how many pictures
before they are taken. Where the piece repeats in a long list (a dashboard
row), the swipe and load times are measured before and after too.

## Every screen is its own route

Justin's rule, 2026-11-29 (#449): every screen a person opens, such as a
project, a customer or Settings, is its own SvelteKit route under `routes/`
with its own address, and so is each dashboard list (#448). Its
`+page.svelte` stays thin: it hands its `params` to the remote functions
that fetch the screen's data and draws the screen's component from the
app's place folder.

The addresses use the words on screen (Justin, 2026-11-29, #476): the list
as the menu names it, then one project or record under it, then the tab.

| Screen | Address |
|---|---|
| The Dashboard, where you land | `/` |
| A list | `/projects`, `/customers`, `/team`, `/transport`, `/facilities` |
| A project's Page, Edit, Preview | `/projects/<id>`, `/projects/<id>/edit`, `/projects/<id>/preview` |
| A record's Page and Edit | `/customers/koga`, `/customers/koga/edit` |
| A Team member's Email Signature | `/team/justin-oneill/signature` |
| Organization | `/organization` |
| Settings, each User's own | `/settings`, `/settings/activity`, `/settings/notifications` |

- **A record is named in kebab-case** (Justin, 2026-11-29): its name in
  lowercase, accents and apostrophes dropped, every other run of marks one
  hyphen, so `KOGA` is `/customers/koga` and `Justin O'Neill` is
  `/team/justin-oneill`. Two records on one list never share an address.
  A project is named by its id.
- **`/` stays `/`.** The Dashboard keeps its own address and never sends
  you on; until its map view is built it shows the Projects list.
- **The path names the screen, the record and the tab.** How the screen is
  set goes after the `?`: the view, range, chart, open panel, the photo in
  the photo editor, the report page a link asked for
  (`/customers?view=board`). A filter and a sheet stay out of the address.
- **Back.** A new screen, project or record adds a step; a tab, view,
  list, panel or range replaces the one there. The app's back arrow does
  what the phone's Back does, and goes up a level only when the screen was
  opened straight from a link. A sheet that covers the screen takes a Back
  step of its own through shallow routing, without changing the address;
  small popups such as menus take none.
- **One layout under every screen.** `routes/(app)/+layout.svelte` draws
  the menu and the Dashboard once and every screen over them, so changing
  lists or going back never draws the Dashboard again. A screen that must
  not sit over it gets a route group of its own.
- **Old addresses are not kept.** `?screen=` links stop working as their
  screens move; the report link in a QR code, `/report/<project>/<page>`,
  stays and opens the Preview.

The lists have their route (#498): `routes/(app)/[[list=list]]`, which
answers `/` and each list, its name checked by `src/params.ts`, so a link
built with `resolve('/(app)/[[list=list]]', { list })` fails the type check
when the list is mistyped. A project has its own (#499):
`routes/(app)/projects/[project]/[[tab=tab]]`, its tab `edit` or `preview`
checked the same way and its Page with none, whose page hands the id to the
project query; the layout still draws the project over the Dashboard.
Opening, changing or leaving a project goes through Kit's router, so its
page comes and goes; a list, tab, panel or photo changes the address alone
(shallow), since the router made the swipe slower (#498). The other screens
still open over the lists from `?screen=`, as the look prototype's one
screen was carried into the app whole (#180), a known exception in
`apps/app/AGENTS.md`; the tickets that follow #499 give each of them its
route.

## Library components (`packages/ui`)

Justin's rule, 2026-11-26: every component in the UI library is reusable, and
its look is set from outside. It is built the way the Button is, on the base
component, so it has everything the base component gives (the theme, `color`,
`appearance`, `size`, their shorthands such as `primary`, `lite` and `sm`,
`invert`, `unstyled`, `class`, and the base props). A component with a look
fixed inside it cannot be reused and means rework later. Every app component
in `apps/app/src/lib/components/` is held to this section too.

The look check (`packages/tools/src/checks/look.ts`, run before every commit
and by `pnpm check`) stops a component that does not render `<Component`, or
that names a palette colour (`slate`, `gray`, `white`...). A review checks
what it cannot see:

1. **Everything passes through.** The caller's props are spread on
   `<Component {...props}>`. A component that needs its own markup takes the
   root override (`{#snippet component({ props, layout })}`) and spreads
   `props` on the element that shows, as the Switch and the Accordion do.
2. **The look lands on what shows.** `color`, `appearance`, `size` and
   `class` style the box a person sees (the Dialog's sheet, not its
   invisible layer over the page).
3. **The look comes only from props and the theme.** Colours are the
   theme's: base, neutral, primary, secondary, accent, the status colours
   (info, success, warning, danger), surface, scrim, grab, shade and
   on-shade (the dark over a picture and what is drawn on it, black and
   white unless a theme says), and the label colours (`label-red`,
   `label-teal` and the rest, with Tailwind's steps: `text-label-red-400`)
   for what is told apart by colour alone, such as a board's columns or a
   chart's slices (Justin, 2026-11-29). A default look is a prop default
   (`color = 'primary'`), so a caller can change it. Every component has
   one: with no props it wears its theme default, and it is bare only where
   Justin chose that (today the Chip and the Accordion). When a library
   piece takes over from something on a screen, its colours are the theme
   colours that best match what the screen shows today, so nothing visibly
   changes (Justin, 2026-11-29).
4. **Pieces inside are library pieces, set from outside too.** A Delete
   inside is the library Button, and the caller reaches it through a prop
   (`deleteButton`, the Toggle's `button`); an icon is the library Icon.
5. **Size scales it.** Spacing in em, or a ladder on the size classes
   (`:global(.name:where(.sm))`), so `size` grows the whole piece.
6. **No look in CSS a caller cannot beat.** A scoped `<style>` rule is
   outside Tailwind's layers and wins over a caller's class; keep looks in
   classes and the theme, and wrap size ladders in `:where()`.
7. **The app's look stays in the app.** A screen that wants its own look
   passes it from outside (`apps/app` `lib/look/look.fold.ts`), and the library does
   not grow a screen's look.
8. **No exception without Justin.** "It repeats in every row" or "it was
   that way in the app" is not a reason to skip the base component or fix a
   colour: a component that asks for no layout takes the base component's
   light path, which keeps a list row quick. If it is still slow, measure
   it and bring him the numbers. An exception he agrees to
   is written in `packages/ui/look.json` with his name and the date.
9. **Empty, it shows its name.** A component given nothing to show draws
   its own name (`chip`, `footer`), set by a prop, so it can be seen while a
   screen is being scaffolded; any content replaces it (Justin, 2026-11-29).
10. **Many jobs, organised.** A component may do a lot behind a small set of
    props, the deep module of Matt Pocock's `/codebase-design` (one Views
    piece that switches between cards, list, table and board), as long as
    each job is its own file in the component's folder. One long file
    switching between unrelated jobs, as the Toggle's six modes do, is the
    mistake (Justin, 2026-11-29).
11. **Only what shows is drawn.** What is hidden is not drawn: the Accordion
    draws what it holds only while it is open.
