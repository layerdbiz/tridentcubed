# Play

The vocabulary of Play (play.tridentcubed.com), the playground where Justin and the team look at prototypes, the
UI library's components and test pages before they are built into the apps. The reusable UI words (base component,
props, tiers) are in `packages/ui/GLOSSARY.md`; Play only adds its own.

## Language

### What Play shows

**Section**:
One of the four groups in Play's menu: Docs, Prototypes, Components and Demos. Each is found from files, so adding
one is adding a file.

**Docs page**:
A page that explains Play or the library's look, written as a route at `routes/(app)/docs/<name>/`.

**Prototype**:
An idea to try before it is built, with its versions. Either a lettered copy of a real piece in `lib/prototypes/`,
or a hand-written HTML file in `lib/prototypes/+html/` until it becomes Svelte.
_Avoid_: mock-up, draft

**Real piece**:
The code a prototype copies: a component in `lib/components/` or a place in `lib/app/`. Only the real piece is used by
Play itself.

**Version**:
One file of a prototype. **Main** is the one agreed on, **Next** the agreed change being made, and **A, B, C…** ideas
that may not be wanted. **A1, A2…** are versions of idea A, each trying one more change to it (Justin, 2026-12-05: "A1
would be prototype A version 1"). A Svelte prototype's Main has the real piece's name (`app-bar.svelte`), each idea
adds its letter (`app-bar-a.svelte`), and each version of an idea its number (`app-bar-a1.svelte`, `app-bar-a2.svelte`).
A version is always named for the prototype, even when what it changes is one of its parts.
_Avoid_: a part named for an idea (`app-bar-group-a.svelte`)

**Winner**:
The version Justin picks. A Svelte winner replaces the real piece's file. Two winners both worth keeping become a
`variant` prop on the real piece (`<AppBar variant="a" />`).

**Canvas view**:
The view that lays a component's every value straight onto the zoomable canvas, each in a bare frame at its own
size, a row for each prop, or with Every combination each appearance in every colour (`view=canvas`).
_Avoid_: Matrix, Grid view

**Story**:
One way to draw a component (Justin, 2026-12-08): as it is used, or once for each value of the props it names,
read from the component's own types. `<Story>` (`lib/components/molecules/story/`) takes `base` for the base
component's props (`['size', 'color']`) and `props` for the component's own (`['variant']`), either alone meaning
every prop with a short list of values; each prop is a row of its values, or with `combine` every combination. A
component's menu entries (Main, Color, Size…) are its stories, and `/render` draws each with `<Story>`.

**Stories file**:
A file beside a Svelte prototype (`button.story.svelte`) of `<Story>`s that draw whichever version is shown, handed
to it as `component`. It replaces the older example file (`app-bar.example.svelte`, handed the version as `piece`),
which the App Bar keeps until it moves over.
_Avoid_: Example, Piece

**Component**:
A piece of the UI library, read from the library itself and drawn live, with its Props panel.

**Demo**:
A test page of Justin's, a real route at `routes/(app)/demos/<name>/` that may do anything, the server-drawn ones
included. Nothing in it is finished work.
_Avoid_: Playground page (the old name)

### Play's own parts

**App Bar**:
The black bar at the bottom of every page in Play, with the eight icons of the Controls. Its choices slide up in the
grey bar behind it.
_Avoid_: controls bar, bottom bar

**App Bar Group**:
One control's row of choices in the App Bar's grey bar, each an icon with its name under it.
_Avoid_: picks

**Chrome theme**:
The theme Play's own frame wears (its menu, the App Bar, its floating buttons): the library's theme variables set for
Play's frame only, never for the pages Play shows, which wear the library as it is.
_Avoid_: Play's styles, overrides

**Frame**:
The box inside Play's page that holds the page being shown. A docs page or a demo is framed at its own address with
`?frame=on`, which draws only the page.

### How Play's code is laid out

**Split lib**:
An app's `src/lib` with only three folders, each with its own generated barrel: `app/` (the app's own places,
imported as `#lib/app`), `components/` (its shared pieces, `#lib/components`) and `prototypes/` (`#lib/prototypes`).
Play is the first; every app moves to it.

**Place**:
One part of the app, a folder in `lib/app/` whose pieces are all named for it (`lib/app/menu/menu-sidebar.svelte`).

## Relationships

- A **Prototype** has one or more **Versions**; a Svelte one copies one **Real piece** and may have an **Example**.
- A **Winner** replaces its **Real piece**; nothing but `lib/prototypes` imports a **Prototype**.
- The **App Bar** holds one **App Bar Group** per control.
- A **Docs page** and a **Demo** are each shown in a **Frame** at their own address.

## Flagged ambiguities

- "Playground" is Play's name on its logo and in page titles. The section of test pages is **Demos**.
