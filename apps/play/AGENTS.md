# apps/play

The playground. Two kinds of code live here, under different rules
(Justin, 2026-12-02: "Everything that we're settling on about how we create
apps needs to cross over to all of the other apps that we make"):

- **The Play app itself** (`src/lib`, `src/routes`) follows every rule the
  app follows: the root `AGENTS.md`, `CODING_STANDARDS.md` and the folder
  rules of `apps/app/AGENTS.md`. Its `src/lib` is split (#668, ADR
  `docs/adr/0001-*.md`): `lib/app/<place>/` holds Play's own places, each
  file named for its place (`app/menu/menu-sidebar.svelte`), `lib/components/`
  the pieces the library lacks, and `lib/prototypes/` the ideas to try. Each
  has its own generated barrel, imported as `#lib/app`, `#lib/components`
  and `#lib/prototypes`; there is no `#lib`. The root folders check stops a
  commit that breaks this. Words: `GLOSSARY.md`.
- **Prototypes and demos are loose**: a prototype's ideas, the hand-written
  HTML in `lib/prototypes/+html/` and the demo routes under
  `src/routes/(app)/demos/` may break any rule but the folders, since they
  are sketches. Nothing in them is a template for the library or the apps.
  The MQ and rails demos (`demos/mq/`, `demos/rails-*`, `demos/mq-*`) are the
  working reference that the library's ADR 0002 cites; keep those running.

### Where each part of Play lives (`src/lib`)

```
src/lib/
├─ app/
│  ├─ shell/      the frame around everything: shell, shell-float, what is kept
│  ├─ menu/       the left menu: menu-sidebar, the folder tree, addresses
│  ├─ catalog/    what the menu lists, found from files
│  ├─ board/      one entry: the page alone or on the screens, and its Controls
│  ├─ controls/   the Controls' settings, choice and amount
│  ├─ screens/    the devices on the canvas: stage, device, layout, direction, pinch
│  ├─ frame/      one page in a device: dressing it and moving frames together
│  ├─ present/    Presentation on the page view: slides, swipes, the strip of letters
│  ├─ render/     drawing library components: render, examples
│  └─ site/       a page on another site passed through play (#653)
├─ components/
│  ├─ molecules/story/     Story: one way to draw a component, in every value of its props
│  └─ organisms/app-bar/   the App Bar, its App Bar Group and its sheet
└─ prototypes/
   ├─ components/atoms/button/        Button Main (a copy), A to D, and its Stories
   ├─ components/organisms/app-bar/   App Bar Main (a copy), A and B, and its example
   └─ +html/      hand-written HTML prototypes, until each becomes Svelte
```

## The play shell (#342, #584)

play.tridentcubed.com is a Svelte shell, like Storybook: a menu lists
everything, and each entry opens in the page beside it. The shell's code is
`src/lib/` (see the tree above); its pages are `src/routes/(app)/`, where the docs and demos
are routes of their own that Play frames at the same address with `?frame=on`
(`(app)/+layout.svelte`); the frame that draws a component is `src/routes/render/`. Justin set its shape on 2026-12-02 (#584).

### What it lists

Four kinds, each found from files at build time (`app/catalog/catalog.ts`,
`app/catalog/catalog.entries.ts`), so adding one is adding a file:

- **Docs**: `src/routes/(app)/docs/<name>/+page.svelte`. Welcome is the
  first page (`/`); Colors and Typography open at `/docs/<name>`. Written
  with library pieces and theme classes, in plain words.
- **Prototypes**: ideas to try, opened at `/prototype/<topic>`, in two
  forms (#668, ADR `docs/adr/0001-*.md`). A **Svelte prototype** is an exact
  copy of a real piece at its place under `src/lib/prototypes/`, the same
  name plus a letter: `prototypes/components/organisms/app-bar/app-bar.svelte`
  is App Bar's Main, `app-bar-a.svelte` idea A, and `app-bar-a1.svelte`,
  `app-bar-a2.svelte` versions of idea A, each trying one more change to it
  (Justin, 2026-12-05), named for the prototype even when the change is to
  one of its parts (never `app-bar-group-a.svelte`). It is read from its file
  like a library component (`readFiles` in `packages/tools/src/files.ts`),
  drawn by `/render`, and a folder's `<name>.story.svelte` draws whichever
  version is shown (handed to it as `component`) in `<Story>`s: as the apps
  use it, and in every value of the props each Story names (the App Bar
  still has the older `app-bar.example.svelte`, handed the version as
  `piece`). A winner replaces the real file; two
  winners become a `variant` prop. Only `lib/prototypes` imports a prototype.
  An **HTML prototype**, written by hand, is one file per version at
  `src/lib/prototypes/+html/<topic>/<version>.html` until it becomes Svelte. The versions work like the branches (Justin,
  2026-12-01): `main.html` is the one agreed on, `next.html` the agreed
  change being made, `a.html`, `b.html`, `c.html`… ideas to try that may
  not be wanted, and `a1.html`, `a2.html`… versions of idea A. An idea becomes Next, and Next becomes Main, only on his
  word (git history keeps the old one). Any other name stops the build. New
  prototype work is a new letter unless he says it is the agreed change.
  Topics may sit in folders (`src/lib/prototypes/+html/report/cover/main.html` opens
  at `/prototype/report/cover`), and a file on its own
  (`+html/x.html`) is a topic with only Main.
- **Components**: every component in the UI library, read from the library
  itself. See "Components from the library" below. Nothing is written by
  hand here and nothing is copied.
- **Demos**: Justin's own Svelte test pages, each a real route at
  `src/routes/(app)/demos/<name>/+page.svelte` opened at `/demos/<name>`,
  free to do anything (`demos/mq/ssr` is drawn on the server). They have no
  menu of their own: Play's menu is the only one (Justin, 2026-12-05). Old
  `/playground/...` and demo addresses forward there (`vercel.json`).

### A prototype is a plain page

A prototype fills whatever screen it is given, like a real app: no zoom, no
canvas and no buttons of its own. Start from `src/lib/prototypes/+html/kit/main.html`
(a screen) or `src/lib/prototypes/+html/paper/main.html` (a page made to be printed,
Letter size, seen on the Paper screen). The rules are in the kit's first
comment: lay out with the page's own width and height, read
`data-theme="light|dark"` on `<html>`, one file with nothing loaded from
elsewhere, made-up names and numbers only. For the Container control a
prototype marks the box its container queries measure with `data-container`
(otherwise the body is used). `src/lib/prototypes/+html/workflow/main.html` is an older
poster with a zoom of its own and is sent to the client: leave it byte for
byte unless Justin asks.

### Views and addresses (#640, #641; Justin, 2026-12-05)

Everything play shows (prototypes, components, demos and docs pages, an
address opened from the menu) is shown in one of four views, named in its
address after a `?`, with every control as a word and no `#`:
`/prototype/permissions?view=screens&version=a,b&screens=laptop,phone&theme=both`.

- **Page** (`view=page`): the menu, the Controls, and the thing filling the
  room, usable as normal. Its **Presentation** switch (`present=on`, #642)
  turns it into a slideshow of the versions (a component's stories), one
  filling the room at a time, the app's own presentation mode copied
  (`app/present/`, from `apps/app/src/lib/report/report.presentation.svelte.ts`):
  a swipe on a touch screen or a drag with the mouse slides with the finger
  and turns when let go past a sixth of the way or flicked; the side arrow
  keys and a press on a letter turn at once. A strip at the bottom says
  each version by its letter (`toLetters` in `app/present/present.slides.ts`:
  Main M, Next N, an idea its own letter, a version of it A1, two that start the same a second
  letter, Appearance Ap), the one shown lit; **Show names** (`names=on`)
  adds the names. The slide shown stays a page in use: a press, a scroll, or
  a press that moves up or down first is the page's own, and only a press
  that moves sideways first turns (`app/present/present.swipe.ts`, followed in
  the frame's own page). The slide's frames move together, never with
  another version's (`group` in `app/frame/frame.svelte`). The version shown is
  `version=`. Both switches start off and are kept like the other controls;
  the Screens view is not changed by them. A group page such as
  `/component/atoms` has one version, so it shows no switch.
- **Screens** (`view=screens`): the zoomable board with the devices.
- **Canvas** (`view=canvas`, Justin, 2026-12-08: "I want to see all of the
  possible combinations on the canvas itself"): a component's every value
  laid straight onto the zoomable canvas, each in a bare frame of its own at
  its own size (Fit by Fit), with no device and no box holding them all
  (`app/screens/screens.drawings.ts`). Each version or story picked is cut
  into its values with Story's `toRows`, a row for each prop, the rows one
  under the other (`toLaidInRows` in `app/screens/screens.layout.ts`). Each
  frame draws one value through `/render`, its props after `with=` laid over
  the Props panel's, and a Svelte prototype's frame draws the piece alone,
  never its Stories file. More's Show card has **Every combination on the
  Canvas** (`combine=on`): each appearance in every colour, a row for each
  appearance, in place of the two look rows. The first frame of a row says
  the row's name; the rest say only their value. Canvas is dim on a page
  that is not a component. Many frames load at once, so it is slow on a dev
  server; a frame is measured again as its styles arrive (`watchSize` in
  `app/frame/frame.svelte`).
- **Standalone** (`view=standalone`): the first version alone, full screen,
  with nothing of play around it, not even the menu. This is the link to send
  people; "Client link" in the Controls copies it (with a component's props as
  `props=`). Never send Justin a Standalone link: his links are the Page view.

`version=` names the versions (a component's stories), commas between; a link
that names none shows every version, and Standalone the first, Main
(`fromLink`). A link with no view named opens where the Controls' **Opens
in** says (Page to start). The words are `toWords` and `fromAddress` in
`app/controls/controls.settings.ts`; an older link with letters after a `#`
(`#v=a&s=on`) still opens on the same view. There are no short addresses
(`/workflow/a`) any more.

### The menu (`app/menu/menu-sidebar.svelte`, `app/menu/menu.tree.ts`)

The library's Logo ("Playground"), a search Input, then four sections that
fold away like the app's menu sections (they keep the small arrow).
Everything under them is a folder with at least a Main, drawn with the
library's Accordion and a folder icon, shut or open, the icon's left edge in
line with the section's name (Justin, 2026-12-02). A folder works like an
accordion: a press anywhere on its row, icon or name, opens its Main and
unfolds it, and a press on an open one folds it again; the menu stays open on
a phone so the viewer can go on down into it. An open folder has a soft
background, no line beside it, and its icon in the theme's blue. A folder
that holds folders shows how many pages lie under it in a library Chip
(`count` in `app/menu/menu.tree.ts`), and lists no row for its own single page (`toRows`):
Atoms has no "All" row, its name opens that page. A file of the page that is
open has a small plus that shows it beside what is showing, on the same
screens, and a minus that takes it away again (`toBeside`). A press on a file's name opens it and shuts
the menu on a phone. Where a press opens a page is the Controls' "Opens in":
Page, or Screens on the devices last shown (`play:v4:open`, `opensScreens()`
in `app/menu/menu.side.svelte.ts`). The small arrow at the far right of a row
opens the same file Standalone, in a new tab; it always shows on a phone and only under the pointer on a
desktop. The open file's whole row is lit as one piece. Folders start shut
but for the one the page is in; what the viewer folds by hand is kept on the
device (`play:v3:menu`).

The menu closes from inside: a close button beside the Logo, on a phone and
on a desktop. The floating menu button shows only while the menu is away.

Atoms, Molecules and Organisms are pages too: `/component/atoms` shows every
piece of that folder at once, each in a card that opens it (`app/catalog/catalog.ts`
adds the entry, `/render#all=atoms` draws it). Every card is a small frame of
its own (`/render#c=…&card=1`), so a piece that opens over the whole screen or
takes its whole width shows there as it does anywhere. The card tells the
page how tall it is, wears the page's theme, and draws the Controls'
background inside itself; the page around the cards has none.

### Any address on the screens (`app/menu/menu.address.ts`, `/site`, `app/site/`)

Under the menu's search box, "Open an address" takes any address
(`tridentcubed.com`, `localhost:5173`, `/pages/colors`) and opens
`/site?url=<address>` on the screens, in light and dark (Justin,
2026-12-02; `/site?url=` since #653, and an older `/open?u=` link forwards
there in `vercel.json`). The address reads as typed
(`/site?url=tridentcubed.com/about&view=screens`) and takes the same words
as every other page. The box shows the address on the screens; Enter puts
a new one there, and the screens always open fitted, all in view. The last
five are listed under Addresses (`play:v4:addresses`), each with a cross
that takes it off the list.

**A public site is passed through play** (#653; Justin, 2026-12-05: no
script is ever added to a site just to measure it). A browser lets no page
measure one from another site, so play's server fetches the page and sends
it from play's own address, `/through/<host>/<path>`
(`routes/through/[...path]/+server.ts`, run on the server for each request;
the rules are `app/site/site.through.ts`). The frame then holds a page of
play's own: it is measured, Full grows to its whole height at every width,
and its frames move together like any other page. Addresses that start at
the site's root (`/photos/a.webp`) are written to start at its place on
play; pictures, video and documents come straight from the site, so only
the page, its styles, scripts and fonts pass through. A link pressed inside
(`app/frame/frame.through.ts`) loads the next page of the same site (with or
without `www.`) through play too, so it is measured again; a link to
another site opens in a new tab. A passed-through page is sent only into a
frame of play's: opened any other way (a shared link) it goes to the site
itself, so play's address never stands in for another site.

Left as they are: a page that needs its sign-in (the apps) cannot be
passed through, since play sends none of the viewer's cookies; a script on
the page that asks for an address from the site's root (`fetch('/api')`)
asks play instead; and the viewer's own computer (`localhost`), which
play's server cannot reach, is only shown: it keeps its own light or dark
and its frames do not move together, and the Controls say so. The page is
measured as soon as it has been read, before its pictures have all come,
and again as they arrive (`app/frame/frame.svelte`).

### No top bar: the menu's button and the Controls' bar

Play puts two things over a page: the menu's floating button top left
(`app/shell/shell-float.svelte`, `app/shell/shell.svelte`), and the Controls' bar at
the bottom (below). There is no top bar and no zoom buttons: the devices
take the whole room, fitted clear of both (`canvas.top`, `canvas.bottom`).
The page view fills the room all the way down, under the bar (Justin,
2026-12-05: the bar took up room below the page).

### The Controls (`app/board/board.svelte`, `app/controls/controls.settings.ts`, `components/organisms/app-bar/app-bar.svelte`, `components/organisms/app-bar/app-bar-group.svelte`)

A black bar at the bottom, the same on every page and every screen size
(#654; Justin, 2026-12-05, who picked controls prototype A of #650, then
idea D of #659 for its icons: `src/lib/prototypes/+html/play-controls/main.html`,
with `a.html` and `b.html` for his next ideas). It is the app's own phone menu bar
(`apps/app/src/lib/shell/shell-bar.svelte`: round, the theme's shade, icons
only), nearly the whole width on a phone and in the middle on a desktop.
Each icon shows what is picked now (the versions as their letters). Behind
it rests a second bar in the light grey of the app's edit panels, with small
corners and its grab bar always in sight; a press on an icon slides it up
with that control's choices, each an icon with its name under it, the
picked ones lit (`app-bar-group.svelte`). The choices never wrap: each is
as wide as the row fits the biggest group (Devices' six), the same size in
every group. The second bar sits 28 px in from each end of the black bar,
where its round ends start to curve. A press on the same icon, on the grab
bar or anywhere else, a page's frame too, slides it back. The last icon,
**More**, grows it into a tall sheet of cards for what is not a quick pick:
Opens in, Show (Names and Stacked), the Width and Height on the screens, a
component's Props and Helpers, the Container, and the two links. More stays
up while the page is used; its grab bar sets its height by dragging
(`play:v4:sheet`, `components/organisms/app-bar/app-bar.sheet.ts`), and a tap on it or a drag
all the way down closes it. **Fit** is a round button at the bottom right,
just above the black bar, that rides up on top of the second bar while it
is up; it fits every screen in view, and is dim on the page view. The icons are the same on every page
(Justin, 2026-12-05): a control that does nothing there (Versions with one
version, Background but for a component, Colour theme for a prototype or a
site) shows dim, and its choices say why. Only the black bar, the grab bar
and an open second bar take a press: the second bar's box stays as tall as
its last choices while it rests, and once took every press over the screens.

The icons, in order: View, Versions, Theme, Colour theme, Background,
Devices, Direction, More.

- **View**: Page, Screens, Canvas or Present, the same four everywhere
  (Justin, 2026-12-05: choices that came and went with the view confused
  him). Present is dim on a page with one version, and Canvas on a page
  that is not a component; a line under the choices says why, on a phone
  too (a dim choice is the Button's `disabled`).

- **Versions**: one, or several side by side; while presenting, the one shown.
- **Theme**: System, Light, Dark or Both. Components open on Both.
- **Direction** (#644; Justin, 2026-12-05; `layout=` in the address,
  `app/screens/screens.layout.ts`, `app/screens/screens.direction.ts`): which way
  things shown together run, in the app's words and logic, copied from how
  a report page lays its photos out (`photoPlaceOf` in
  `apps/app/src/lib/photo/photo.attachments.ts`, `DIRECTIONS` in
  `apps/app/src/lib/report/report.constants.ts`). **Horizontal** is one row
  and **Vertical** one column, in order. **Auto** tries every way of running
  them across then down, or down then across, in rows or columns of any
  length, and takes the one that wastes the least room for the canvas's
  shape: as the app's Fit does, the one that shows them biggest. Only the
  order and the direction come from the photos: every screen keeps its true
  size against the others (a phone stays smaller than a laptop, at the Width
  and Height picked), all at one scale, and none is ever stretched to fill a
  cell as the app's Fill does a photo; each row sits in the middle, and each
  screen in the middle of its row. The address says
  `layout=horizontal|vertical|auto`; an older link's `across` and `down`
  (and `d=`) still read as Horizontal and Vertical. On the screens the
  control starts on **Free** (Justin, 2026-12-02): every device is the
  viewer's to drag by the handle beside its name, in any direction, and
  where it was put is kept for every page (`play:v4:spots`,
  `play:v4:free`). Free is not said in the address. Picking a direction
  puts every screen back in it; dragging one says Free again. A smaller
  screen always lies over a larger one (`depths` in `app/board/board.svelte`).
  On the page view the same words lay several versions side by side:
  Horizontal in a row, Vertical in a column, and Auto across in a wide
  window and down in a tall one.
- **Names**, in More's Show card, one switch for both: the line above each
  screen with its name, size, drag handle and open arrow (`play:v4:names`;
  Justin, 2026-12-03: it gets in the way on a phone; hidden, a screen
  cannot be dragged), and the names beside the letters while presenting
  (`names=on`).
- **Stacked** (`stacked=on`), in More's Show card: a switch, not a direction (Justin,
  2026-12-02). It piles each version's screens in each theme on each other,
  largest at the back, and the Direction then runs the piles. Dragging one
  screen of a pile moves the whole pile.
- **Background**: none, grid or checker, behind a component.
- **Colour theme**: Default, Dracula, Retro, Corporate, Cyberpunk, the
  library's own (`data-theme` in `css/6-themes/themes.css`). Not for
  prototypes, which bring their own colours.
- **Screens**: none is the normal view. Monitor 1920 × 1080, Laptop
  1470 × 956, Tablet 820 × 1180, Phone 393 × 852, Paper 816 × 1056 or
  Custom draw the page on each at its real size (`app/screens/screens.devices.ts`,
  `app/screens/screens-device.svelte`), run the Direction picked at one scale (`app/screens/screens.direction.ts`). The
  page inside a device has no zoom of its own; the canvas around them zooms
  (drag, scroll, Ctrl+wheel, pinch anywhere, #361). Names are generic, never
  a make or model.
  Custom is the bare frame: the page alone, with no device drawn round it
  (`bare` in `app/screens/screens.devices.ts`). It has a grip on every edge and corner: pulling one sets its
  size on every device that shows it (`onresize` in `app/screens/screens-device.svelte`); a side pulled
  while Fit or Full holds it turns that side to Device. A page
  in light wears a dark device and a page in dark a white one.
- **Width** and **Height**, on the screens: see "Width and height on the
  screens" below.
- **Props**, for a component, each kind in a panel of its own: see below.
- **Helpers**, for a component: what the base component gives every library
  component (debug, grid, rails, rail, inset, cols, rows, gap, scroll;
  `HELPERS` in `app/render/render.ts`), apart from a component's own props (Justin,
  2026-12-02). They are set for every drawing, on this page and the next
  (`play:v4:helpers`), ride in a frame's address as `h=`, and reach every
  card on a page of all components.
- **Container**: holds the page's container to a width, for container
  queries.
- **Opens in**: Page or Screens, where a press in the menu, or a link that
  names no view, opens a page (see the menu).
- **Client link** (Standalone) and **Settings** (this page in play with
  every control as it is) copy a link. They sit last.

### Width and height on the screens (#643; Justin, 2026-12-05)

Each thing on the screens is drawn at the Width and Height the Controls
pick, for every screen at once (`app/screens/screens.size.ts`, `toPageSize`):

- **Width**: Device (the screen's own width), Number (a typed width in
  pixels), or Fit (the thing's own width).
- **Height**: Device (the screen's own height), Full (the whole page at
  once: the frame grows to the page's whole height and the device grows
  round it, shown smaller on the canvas and still resizable), or Fit (the
  thing's own height).
- **Auto**, the start of both, takes what the thing was found to be, and
  says so (`Auto · Fit`): a page starts on the device's width at Full
  height, a component on Fit × Fit.

They are words in the address on the screens (`width=fit&height=full`,
`width=1024`, `width=auto`) and kept in this browser like the other
controls (`width`, `height` in `play:v4:controls`).

Whether a thing is a page or a component is found by itself, **never by a
mark in a file** (`app/frame/frame.size.ts`, `measureFrame`): the frame is set
to the device's width and to 240 px wider, and what it draws is measured
each time (text, pictures and controls, and boxes with an edge, a shadow or
a fill; a fill over the whole frame is the page's background and does not
count). A thing whose right edge follows the frame, or that is centred and
moves half the way, is a page; one that keeps its width is a component, and
its right and bottom edges are its Fit size. The frame is put back before
the browser paints, so nothing flickers, and it is measured again whenever
the page changes what it draws (`app/frame/frame.svelte`, `watchSize`). Only a
frame on play's own address can be measured (prototypes, components through
`/render`, demos and docs pages, and a public site passed through
play); the viewer's own computer keeps the device's size, though a typed
width still holds.

Full is measured with the frame at the device's height, so it never grows
on itself. A page that scrolls as a whole is as tall as it scrolls, and its
screen heights (`100vh`, `svh`, `dvh`, `lvh`) are written as the device's
height in pixels while it is Full (`fixHeights`), so a part built on the
screen's height keeps the device's height instead of stretching. An app's
shell that scrolls only inside (a bar over a list that scrolls, the kit's
starter, the demos) grows by what its longest scroller hides,
and keeps its screen heights so the shell grows with the frame. In Full the
page's script is told its window is the device's height (`innerHeight`,
`fixWindowHeight`), so a drawing it sizes to the window stays a screen tall:
tridentcubed.com's 3D globe was drawn 20,000 px tall, more than a phone's
graphics hold, and the screens glitched. Left as they are: height media
queries see the tall frame in Full, and a shell with several scrollers grows
only by the longest.

A single-choice dropdown is `app/controls/controls-choice.svelte`: the library Select with Up and
Down stepping to the next choice, as a plain select menu does.

Frames move together, always (`app/frame/frame.sync.ts`; Justin, 2026-12-02): with one page
shown several times (light beside dark, every device), a scroll moves each
the same share of the way, and a press or what is typed lands on the same
element in each, found by its place in the page. The look an element has
under the pointer or while it is typed in shows on the others too: only the
browser can set `:hover` and `:focus`, so each style rule that names one is
made to answer to a mark as well (`:hover` becomes `:is(:hover,
[data-play-hover])`; also `data-play-focus`, `data-play-seen`,
`data-play-within`), and the mark is set on the same element elsewhere. The
rule itself is changed, never copied: a copy of a "while not in use" rule
holds in the frame that is in use, which dropped a typed-in field's label. The
cards of one component on the pages of every piece move together too: they
join through `window.playJoin`, which `app/frame/frame.svelte` sets.

On the canvas (`app/screens/screens-stage.svelte`, `app/screens/screens.canvas.svelte.ts`, `app/screens/screens.pinch.ts`): a drag on the
background moves it, a press there does nothing else (no zoom on a tap;
Justin, 2026-12-02), and Ctrl+wheel zooms it by a small step a notch
(`toWheelZoom`). The menu and the Controls never move the screens: they are
laid out for the room there is when they are picked, a direction is picked or
**Fit** (fit every screen in view, the app's word) is pressed, and a panel that opens or shuts changes neither
where they lie nor the view; only the window itself changing size lays out
again screens nobody moved (`room` in `app/board/board.svelte`). Inside a device the page keeps every press, so Ctrl held and
a drag moves the canvas from there, and two fingers do on a phone. The zoom
and place the viewer leaves the canvas on are kept for those screens
(`play:v4:view`), so the next page opens on the same view and nothing jumps;
Fit goes back to the fitted view.

The bar and its second bar lie over the screens and never shrink or move
them (Justin, 2026-12-03); the page view runs on under the bar too.

Every control is written into the address as words (see Views and
addresses), and an address wins over what was kept. What the viewer picks is
kept on the device for every page (`play:v4:controls`), and only what they
picked: a control never touched keeps each page's own start, so a component
still opens in both themes.

### Pages scroll up and down only

Nothing on play scrolls sideways (Justin, 2026-12-02): a docs page and a
starter prototype each keep to their screen's width, and something wider (a
table, a line of code) scrolls inside its own box. A component is drawn
alone (Justin, 2026-12-04): straight into its frame's page from the top left
at 0,0, with no box, centering or padding of play's around it, so it gets
the screen's whole width and its own media and container queries answer as
on a real page. Several values of a story stack one under the other. Only a
piece that needs room to stand in gets a box, and only a height
(`render-examples.svelte`, `box`). A component wider than the screen shows
it, since that is the component's to fix. In a
frame the Controls choose the theme: `app/frame/frame.svelte` puts back any change a
drawn piece makes to the page's theme, and says which icon set the page uses
(`data-icons`), without which the library draws no icon named by a plain
word.

### Components from the library (`src/lib/render/`)

Justin's rule (2026-12-02): no job copies the library into play; SvelteKit
and the monorepo pull it in.

- **Reading.** `vite.config.ts` reads the library's own source files from
  `packages/ui/src/lib/components/{atoms,molecules,organisms}` when the
  build (or the dev server) starts, with `readFiles(root, { folders, type:
  'svelte', as: 'component', with })` from `packages/tools/src/files.ts`
  (the description itself is `toLibrary` in `files.component.ts`), and
  hands play the result as the constant `__LIBRARY__`, and its own Svelte
  prototypes as `__PROTOTYPES__`
  (`app/catalog/catalog.entries.ts` exports it as `library`). The reader finds each component's
  props from its TypeScript, follows `extends` into the base component, and
  reads Justin's notes (`@tags`, `@story`, `@props name (control) [Category]
  - description`, `@ignore`, `@enable`, `@layout`), the rules of his old
  Storybook generator. Pages and Templates are left out. A new library
  component shows up with nothing added here. A file the library has only
  as a placeholder, or one that draws nothing on the page (Checkbox, Navbar
  and Metadata today), is left out (`isEmpty`). The dev server reads once:
  restart it after adding a component or a prop.
- **Drawing.** `/render` (`src/routes/render/+page.svelte`) draws one
  component live. Vite brings the component files in through the workspace
  link (`import.meta.glob('@layerd/ui/components/...')`) and loads one only
  when its page opens. Its address says what to draw after the `#`:
  `c=atoms/button&story=color&p=<props as JSON>&bg=grid`. The Props panel
  changes only that address, so nothing reloads. `#all=atoms` draws every
  piece of one folder, each in a frame of its own.
- **Every component draws for real** (Justin, 2026-12-02: no "cannot be
  drawn" or "shows nothing" words, ever). One that needs more than the panel
  can give (a list, rows, something put inside it, room to stand in) gets a
  small made-up example in `app/render/render-examples.svelte`: `toExample(slug, story)` gives
  its props, the box it is drawn in, whether it takes the whole width or the
  whole frame, and, for a part that only shows inside another (Indicator in
  Nav, Item in Grid), the piece drawn in its place. When a new library
  component shows blank, add its example there. A pick is kept and handed
  back (Menu), and a closed Dialog leaves a button that opens it again. Only
  a component that breaks while drawing shows words: its own error.
- **Stories** are a component's menu files: Main, then his `@story` notes,
  or else one for each prop that takes a short list of values (Color,
  Appearance, Size...), each value drawn one under the other. `/render`
  draws each with Play's `<Story>` (`lib/components/molecules/story/`,
  Justin, 2026-12-08), the same piece a `<name>.story.svelte` file uses:
  `base={['size', 'color']}` draws every value of the base component's props
  named, `props={['variant']}` the component's own, either alone every one
  with a short list of values, a row each, or with `combine` every
  combination. The values come from the reader (`toRows` in `story.ts`), and
  the page drawing it says which component's they are (`setStoryInfo`). A
  type named in the file (`type ButtonVariantType = 'text' | 'icon'`) is read
  as its choices, and a prototype gets the base component's props as the
  library does (`with` in `vite.config.ts`).
- **Props panel** is kept per component (`play:v4:props`), and Reset
  clears it (Justin, 2026-12-04). Play keeps it itself until the library's
  `persist` reaches its Switch and Select; then it moves over to `persist`.
  It groups the controls Content, Layout, Styles, States,
  Events (`toGroups`). An event shows how many times the component told it.
- Play builds from `next` (Justin, 2026-12-05, #637), so a component made
  on `next` shows here with the same push.

### Rules that stay

- **Colours are the UI library's.** Justin's rule (2026-11-26): the shell
  brings no colours of its own. Its chrome is `@layerd/ui` pieces (Logo,
  Button, Input, Select, Switch, Accordion, Component) and the theme's
  classes (`theme-base`, `theme-heavy`, `bg-base-200-800`...). The library is
  frozen (Justin, 2026-11-30): never change `packages/ui` without his yes; a
  piece it lacks is built in this app from the library's base `Component`
  (`app/shell/shell-float.svelte`, `components/organisms/app-bar/app-bar.svelte`).
  A library piece is used through its props, then Play's **Chrome theme**
  (`src/theme.css`, `data-theme="play"` on the shell, #674), then a class
  that only places it (`CODING_STANDARDS.md`, "Library first"): the App Bar
  Group's choices are `xxs` Buttons, lit as `base lite`, quiet as
  `neutral ghost`, dim as `disabled`. The Chrome theme dresses only Play's
  frame; every page Play shows is in a frame of its own and wears the
  library as it is. The menu still reaches inside the Accordion and the
  Button (listed in `packages/tools/reach.json`) until those pieces get the
  knobs it needs, on Justin's yes.
- The first link, `/kit/starter`, forwards to `/prototype/kit`, and the old
  `/library/...` and `/playground/...` addresses forward to `/demos/...` (`vercel.json`).
- The site is public and so is this repository: made-up sample data only,
  never client names, jobs, photos or documents. Search engines are kept out
  by `vercel.json` (X-Robots-Tag) and the robots meta in `src/app.html`.
- Work on Play lands on `next` like any other work (root `AGENTS.md`,
  "Where work lands"), and the same push can change the library, the app or
  anything else Play needs. Every push to `next` builds Play on Vercel in
  about a minute. Play is checked like the other apps (types, tests, a
  build) on its way into `dev`. An HTML prototype moves to `lib/prototypes`
  as Svelte when it is next worked on; a Svelte winner replaces the real
  piece it copies.
- Tests: `pnpm --filter play test` (logic in `src/lib/app/<place>/*.test.ts`).
