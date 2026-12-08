# Reusable UI

The shared design vocabulary of `@layerd/ui`: the base component system every reusable component is built on, its styling and theme words, its layout words, and the atomic design levels that organize the library. Trident business vocabulary lives elsewhere.

The library adopts Tailwind's names wherever it can, so many words here are Tailwind's words used the same way.

## Language

### The base component system

**Base component system**:
The shared foundation every reusable component is built on. Made of the base component, Root, and the base props. Every component in the library starts from the base component and takes its look from outside (Justin, 2026-11-26).
_Avoid_: runtime, base runtime, runtime architecture

**Base component**:
The public component every component starts from. It turns styling props into theme classes, multiplies itself by total, attaches the base props, and hands layout to Root.
_Avoid_: Component runtime

**Root**:
The internal layout engine beneath the base component. It owns grids, rails, layout snippets and the zones. Only the base component uses it; new components never start from Root.
_Avoid_: root runtime, public Root

**Default renderer**:
The base component's built-in rendering: the requested tag with content or layout snippets inside.

**Light path**:
How the base component draws a component that asks for no layout and none of the base props: straight from the base component, without Root, the same element with the same attributes and content Root would give it. It keeps a component that repeats in every list row, such as the Avatar, as quick as a plain element. Anything else takes the full path through Root.

**Root override**:
A component taking over the base component's rendering with its own markup while Root still does layout beneath it. Spoken forms: root snippet, root component.
_Avoid_: takeover, legacy snippet, custom renderer, render override

**Base props**:
The behaviors any component gets by being built on the base component: debug, observe, scroll, persist, total. Spoken forms: base helpers, base utilities, base component props.

**Omitted base prop**:
A base prop a component removes from its own props because it owns that word itself: a divider without color, a toggle without position, a form field without disabled. Spoken form: omit.

**Content**:
What fills a component: its children, else its label, else a default text. Bare "content" without "snippet" means the content rail.

**MQ**:
The shared breakpoint state the whole library reads instead of each component asking the browser. Not part of layout snippets.

**Bucket**:
The breakpoint the viewport (MQ) or a query container (CQ) falls in right now: sm, md, lg, xl or xxl. Below md is still sm; there is no xs bucket.

**CQ**:
MQ for one element instead of the viewport: a `Cq` follows the width of the query container it is attached to (`{@attach cq.container}`) and reports its Bucket, with the lines where Tailwind's container classes draw them (`@md:` at 28rem), so `cq.md` and `@md:` change at the same width. One per query container.

**Query container**:
The element a CQ or a `@md:` class measures, as CSS's `@container` names it. Not the Container.

**Wrapper component**:
Relative, not a category: the component that wraps the one being worked on, such as a section around a header.
_Avoid_: wrapper (as a name for atoms built on the base component)

### Styling

**Ladder**:
A named run of steps, usually xs through xxl in Tailwind's naming. The same step names appear on many ladders (Size, Scale, edge, prose, content rails, gutter rails, buckets) and a step name only means something inside its own ladder.

**Color**:
One of base, neutral, primary, secondary, accent. Chooses the theme pairing a component wears.
_Avoid_: styled

**Base color**:
The plain, uncolored theme pairing. Say "base color" when you mean the color; bare "base" means the base component system. Tailwind's own "base" is unrelated.

**Appearance**:
One of heavy, lite, outline, ghost, glass, gradient. How strongly the color is applied. Heavy is the default when a color is set.
_Avoid_: variant (as a base prop; variant is a component-specific word)

**Variant**:
A component's own set of named looks, declared on that component and never on the base component: a button's text, icon, icon text, text icon, icon text icon; a toggle's panel, tooltip, menu, dialog, sheet, toast; the form fields' shared set. Appearance is the base-level counterpart.
_Avoid_: layout (for a variant), type (renamed to variant on toggle)

**Invert**:
Flips the light and dark sides of the current appearance.

**Size**:
The visual scale of a component, xxs through xxl.
_Avoid_: large

**Unstyled**:
A component with the theme system switched off, starting from nothing. Spoken form: bare bones.

**Total**:
The number of copies a component renders of itself.

### Theme

**Theme**:
A named whole look, such as default, dracula, retro, corporate or cyberpunk: every theme variable set together. Bare "theme" means one of these. The pieces below are internal to the library; a developer using the library picks a theme and wears Colors.

**Theme variable**:
One knob a theme sets: a theme color, the theme font, the Scale, a radius, or the edge width. Apps override theme variables to skin the whole library.

**Component theme variable**:
A theme variable for one component, often at one Size: the Button's padding, icon size, gap and words' weight (`--theme-button-p-xxs`, `--theme-button-icon-xxs`), the light look's shades (`--theme-lite-base-bg`). An app's theme sets them to make a piece bigger, smaller or quieter everywhere it is used, without touching the piece (apps/app/src/theme.css).
_Avoid_: override, custom property (as the term)

**Theme color**:
A friendly color name a theme defines: base, neutral, primary, secondary, accent, and the status colors. A Color is a theme color a component wears.

**Status color**:
The theme colors that signal state: info, warning, success, danger. Meant to be wearable as a Color like the others; not wired yet. A theme may set any one step of one (`--theme-color-warning-700`); the rest follow the Color scale.

**Label color**:
A theme color named by what it looks like, for what is told apart by color alone: a board's columns, a chart's slices, the kinds of file, how things travel. Eighteen of them (`label-red`, `label-orange` ... `label-rose`, and `label-gray`), each with Tailwind's own 50 to 950 steps (`text-label-red-400`), which a theme may set one by one (`--theme-color-label-red-700`). Not a Color prop: a class, as the app's tables use them (Justin, 2026-11-29, #436).
_Avoid_: tone-1, tone-2 (numbered names say nothing of the color)

**Surface**:
The theme's color for what is raised over the page when no look is given: a dialog's sheet, a switch's thumb, the ring round an avatar. White unless a theme sets it. With it, the overlay colors a theme sets the same way: the scrim that dims the page, the grab handle, the sheet's shadow.

**Look set from outside**:
A component's look comes only from what its caller gives it and from the theme, never from colors fixed inside it, so one component serves every screen. Every library component is built this way (Justin, 2026-11-26); `CODING_STANDARDS.md` says how, and the look check enforces it. A caller sets it in this order (Justin, 2026-12-05): its props (Variant, Size, Color, Appearance, their shorthands, `disabled`), then the app's theme (theme variables and component theme variables), then a placing class. A class that reaches inside a component styles what the component owns, and the reach check stops it.
_Avoid_: built-in look, fixed look, dressing a component with classes

**Placing class**:
A class on a component that only says where it sits among its neighbours: its share of a row, `min-w-0`, a margin, its order. It never changes how the component looks inside.
_Avoid_: styling class

**Color scale**:
The eleven steps, 50 through 950, generated from one theme color: lighter below 500, the color itself at 500, darker above.
_Avoid_: shade, scale (bare; that means the type Scale)

**Pairing**:
Two steps of one color scale joined into a single token, the first shown in light mode and the second in dark: base-50-950, primary-500-50. Black and white pairings exist too.

**Mode**:
Light or dark: which side of every pairing is in effect on the document.

**Mode preference**:
What the user asked for: system, light or dark. The preference chooses the mode; the mode is what the document is.

**Theme class**:
A ready-made pairing of background, text and edge for one Color and one Appearance, such as heavy primary or outline base. The base component turns Color, Appearance and Invert into theme classes. Glass and gradient ignore the Color.
_Avoid_: theme preset

**Scale**:
How big everything is at once, like a compact or comfortable density setting: one multiplier the whole library grows or shrinks by, with steps xs through xl. Moves type today and is meant to move spacing too. Size moves one component; Scale moves everything.
_Avoid_: density (as the term), size (for this)

**Edge**:
The shared width ladder, xs through xl, that borders, outlines, rings and strokes all draw from. Spoken forms: edge width, border width, outline width. Not the safe edge, which is spacing.

**Radius**:
The theme's corner rounding, set once or per role: base, box, button.

**Theme font**:
The font family a theme sets, once or per font role: base and headings. Unsettled: how fonts are registered and loaded is still being worked out.

**Prose**:
Flowing text styled with the theme's pairings and Scale and capped at a reading width. Prose has its own xs through xl ladder that scales prose alone. The content rail borrows its width from prose.

### Icons

Unsettled: the icon system is still being worked out. These are the words the code uses today.

**Icon theme**:
A named mapping from icon names to glyphs, chosen for the whole document: mdi, heroicons, carbon. An icon theme may borrow glyphs from several collections; it is not a collection.

**Icon collection**:
An installed pack of glyphs, such as mdi, heroicons, carbon, solar or material-symbols.

**Named icon**:
An icon asked for by meaning, such as home or light-mode, resolved through the current icon theme.

**Raw icon**:
An icon asked for by collection and glyph, such as mdi--home, skipping the icon theme.

### Grids

**Block grid**:
The default grid a component lays its layout snippets on: a 3 by 3 area filling the component's width.
_Avoid_: full grid

**Inline grid**:
The block grid shrunk to its content so it sits inline.

**Rails grid**:
The grid a rails container uses: the rail ladder across the full width.

### Layout snippets

**Layout snippet**:
Named content placed into a grid position: a cell, friendly name, row, column, range, half or layer.

**Cell**:
One of nine grid positions named by column letter then row number: a1 top-left through c3 bottom-right. A cell claims its grid area.
_Avoid_: grid cell reference (spoken form; write cell)

**Friendly name**:
The word form of a position: topLeft, top, left, center, right, bottom and their kin. A friendly name is not an alias of its cell: it packs compactly instead of claiming the grid.

**Row / Column**:
A whole row (row1 to row3) or whole column (col1 to col3) of the grid.

**Range**:
A rectangle from one cell to another, named by both: a1c3, b1c3.

**Half**:
Top, bottom, left or right half of the grid.

**Layer**:
Content covering the whole grid: bg beneath everything, full in the middle, fg on top.

**Full layer**:
The layer snippet named full. Say "full layer" so it is not confused with the full rail.

**Place modifier**:
A suffix on a layout snippet name, such as CC or TL, that sets where the content sits inside its area. Spoken form: placement modifier.
_Avoid_: friendly name (that means the word-form positions), the other grid name

**Fallback**:
The name shown in place of a layout snippet that rendered nothing.

### Rails

**Rails container**:
An element with rails set. It lays the rail ladder across its full width and puts its children on the rail its value names, content by default.

**Rail**:
A named column span within a rails container. Set on a child to place it; placing never makes the child a container.

**Content rails**:
The centered width ladder: xs, sm, content, lg, xl, xxl.

**Content rail**:
The reading-width rail and the default. Named after Tailwind's prose content width.

**Full rail**:
Edge to edge of the rails container. Spoken form: bleed.

**Gutter rails**:
Full width pulled in by a preset inset: gutter-xs through gutter-xxl.

**Directional rails**:
From one edge of the container to a content line: left, right, and left-xs through right-xxl.
_Avoid_: bleed-left, bleed-right (still accepted, but write left and right)

**Alias**:
A legacy or friendly rail name the system still accepts and folds back to its canonical rail: md, popout, bleed, inset-md, gutter-4.

**Inset**:
A modifier that pulls a rail in from its edges. On a rails container it widens the safe edge; on a full rail it makes a one-off pull-in.

**Safe edge**:
The minimum breathing room between content and the container's edge.
_Avoid_: gutter (as spacing; gutter names a rail family)

**Snippet zone**:
The area Root inserts when a rails container also has layout snippets, so the whole grid sits on one rail.

**Rail zone**:
A row or layer inside a rails container that spans the full width and carries the rail lines through, so its children can pick rails too.

### Page layout

These predate the rails system and layout snippets, which do the same jobs without padding and are the direction the library is moving.

**Container**:
The centered page column: a maximum width plus a safe padding that is smaller on phones than on desktop. Not a rails container; always say "rails container" for that.

**Section**:
A band of the page: full width by default, a Container inside, optional dividers top and bottom, and a heading. An atom; its dividers and Container are built-in niceties, not composition.

**Viewport bleed**:
Stretching an element to the viewport's edges, the way a Section does by default. Bare "bleed" still means the full rail. A container bleed stretches only to the Container's padding edges instead.

**Layout preset**:
A named arrangement a Section pastes onto its content, such as a two, three or four column grid, a split, a hero or a sidebar, with modifiers such as tight or reverse. A real idea, unfinished and unused today. Unrelated to layout snippets.
_Avoid_: layout variant

**Grid component**:
A spreadsheet-style grid of any size where each item claims a range, written A1:C3, or takes the next free cell. The layout snippets and rails grew out of it and share its words: a range on the grid component is A1:C3, a range snippet is a1c3. Spoken form: the grid component, never bare grid.

**Track**:
One row's or column's size on the grid component, which an item placed there may set.

**Canvas**:
The surface pages are laid on, meant to be zoomed and dragged like a design tool's canvas with its own controls. Unfinished concept; no component exists yet.

### Forms

**Select**:
The one dropdown for choosing from a list, whatever the list holds. Search, a picture beside each choice, picking several, Add new and opening a choice to edit are each switched on by a prop of its own, and they combine freely (Justin, 2026-11-24).
_Avoid_: dropdown, picker, variant (for these switches; a variant is a named look)

**Lookup**:
What finds the choices for what someone types, such as places from an outside service. Every lookup answers in the same shape, so any component takes any lookup through one prop and never knows where the choices come from (Justin, 2026-11-24).
_Avoid_: source (in the business glossary that is where a value comes from), API (for the piece), a prop name per service

**Compact field**:
The library box with no label of its own, a little lower, for a long list of small boxes under one heading row: the app's Items and Time Log rows. The heading row's words name each box for screen readers, with its row's number, and carry the ?. A single input, so a list of fifty rows types and scrolls as fast as plain inputs (#387).
_Avoid_: cell (a grid position), bare input, inline field

**Toast**:
A short message that pops up over the page and goes away by itself. Given progress, it shows what is happening, a percent and a bar until the work is done, and a failure keeps it open with the reason. Each job gets its own, and toasts stack when several run at once (Justin, 2026-11-24). Given a list, it shows each entry under its message as a tap of its own and stays until it is closed or its list is empty: the app's list of the empty inputs that keep a percent under 100% (#305). A short message may have an icon before it and be a tap of its own, held while the tap is in hand: the update note, "New version, tap to update" (#392).
_Avoid_: snackbar, progress toast (as a component of its own), loading bar

**Avatar**:
One round picture standing for someone or something: a face or a logo. With no picture it draws the name's initials (or a company's code) on the colours of its role or kind (#355), and with no letters either an icon on grey, or on a colour it is given (a transport's mode). It can wear a presence dot (green online, orange idle, grey offline) at the top right, or a badge in its place at the bottom right. The only round picture in the app: every face, logo and record mark is one (Justin, 2026-11-26). Plain and light, since it repeats in every list row (#379).
_Avoid_: profile picture, user icon

**Chip**:
A word or two in a pill: a record's label, a project's status, a choice to switch on or off. Bare until it is given a colour, so it wears its place's words; a place's own sizes and colours beat its defaults (#381).
_Avoid_: tag (a label's value), pill (for the component), label chip

**Badge**:
A count in a small round mark: a board column's number of cards, a record's number of projects. Above its most it shows that and a plus ("9+"). It wears the theme's primary unless told (#381).
_Avoid_: counter, count pill, dot (a presence or status dot has no number). Not the Avatar's badge, the small picture it can wear at its bottom right

**Progress bar**:
A thin rounded bar that fills as something gets done: a project, a panel, an upload in a Toast. A screen reader hears it as a progress bar with its value. Its filled part wears a colour (primary unless told), or a state's colour from outside (#380).
_Avoid_: meter (a reading, not work being done), loading bar, Progress (the Toast's job, which a progress bar shows)

**List row**:
One line of a list: a picture, icon or dot at its start, a line or two of words, and a mark at its end (a chevron, a tick, a device). The same in every list: Recents, Online, the Activity's sign-ins, a project's team, Change Status and Add (#383). A tap of its own when it is a button. Plain and light, since a list draws it many times.
_Avoid_: Row (a grid's row), list item, menu item (a Menu's own row)

**List**:
Rows one under the other that builds only the rows on screen and a strip above and below, however many it is given, so a list of thousands scrolls like a list of ten. It is set inside a Scroller, and is a list of rows or a table with a heading row. A line stands where every row will be, so a hard flick shows rows filling in, never an empty hole (Justin, 2026-11-29, #484).
_Avoid_: virtual list, virtual scroller, windowing, Table (the older piece, which builds every row)

**Stack**:
A few avatars overlapping, the first in front and each of the others tucked behind the one before, then a count of the rest: a project's team, a customer's logos (#379).
_Avoid_: avatar group, face pile

**Dialog**:
The box that opens over the page and shuts the rest until it closes: a sheet rising from the bottom on a phone, which a pull down closes, and a centred box from tablet width. Escape and a tap outside close it too, and the focus goes into it and back to what opened it. The help ?'s kind leaves the focus in the input being typed in (#375). A full one fills a phone's whole screen with no grab handle, and closes on its own X (What's New, 2026-11-27).
_Avoid_: popup, bottom sheet (as a component of its own), drawer

**Scroller**:
A box whose content scrolls and fades out at the edges it is told, top and bottom, left and right, instead of stopping at a hard line. Each edge fades only as far as there is more to see past it, so the very top and the very end show whole (Justin, 2026-11-27).
_Avoid_: scroll area, fade (alone: a fade is the edge, the Scroller the box), mask

**Loading screen**:
The cover over the whole app while it starts. It stays until the first screen is all there, its list, the photos in view and the map, then fades out once and shows that screen complete; nothing on the screen fades in after it (Justin, 2026-11-29, #448).
_Avoid_: splash, spinner, skeleton

**Popover**:
A box of anything that hangs from a button and leaves the page live, such as the bell's Notifications: a tap of its button opens it, and a second tap, Escape or a tap outside closes it. It opens under its button, or over it when there is more room there, lined up with the button's left or right edge, and moves back from the edge of the screen so it is never cut off (#405). A Menu is the same kind of box holding a list of choices.
_Avoid_: dropdown (a Menu), flyout, Toggle (the site's older open-and-close piece)

**Tabs**:
A row of choices where the picked one decides what shows beside or under it, such as Photo or Map, or a dashboard's count cards. One is always picked; the arrow keys move along the row (#382).
_Avoid_: segmented control, switcher, toggle (a toggle opens and closes)

**Pick-one group**:
A row of choices where exactly one is a field's value, such as how many photos share a report page. The library's Radio draws it as one row, not as round dots (#382).
_Avoid_: radio buttons (for the look), button group, segmented control

**Selection bar**:
The bright blue bar that takes the menu bar's place, at its exact size, while things are selected: white icons for what can be done to all of them at once, and an X at its far right that ends the selection, as a tap anywhere else does. Selected things wear a border of the same blue (Justin, 2026-11-24).
_Avoid_: action bar, toolbar, bulk menu

### Organization

**Atom**:
A single thing: the smallest reusable component.

**Molecule**:
A component made of several atoms, small enough to be put into something bigger.

**Organism**:
A large section made of several atoms and molecules, such as a header.

**Template**:
A full-page layout that places components and shows where content goes, without real content. Atomic design's fourth level. The library's own template is a stub.

**Page**:
A template filled with real content: the level a user actually sees. Atomic design's fifth level. The library's own pages are stubs, and the letter-sized report sheet is not what this word means; that sheet is still unnamed. In an app, `page` is also a **Place**: the frame every opened screen shares (`page-detail`, `page-edit`, `page-preview`), not this level (Justin, 2026-11-29).

**App component**:
A component that lives in one app, not in the library. A piece the library does not give goes in the app's `components/` folder, laid out in the library's levels (`apps/app/src/lib/components/molecules/loading-screen/`), and starts from the base component. A piece only one **Place** uses, such as one screen's panel group, lives in that place and starts from the component it builds on, an Accordion. One is made only when no reusable component does the job as it is; the library itself changes only on Justin's yes, and an app component moves into it only on his word, as its own ticket (Justin, 2026-11-30, ADR 0003).

**Place**:
One area of an app, such as its dashboard, a project or the photo editor, that keeps that app's own components and code together, every name starting with the place's name. A place is never a level and never part of the library (Justin, 2026-11-29).
_Avoid_: feature, section, module

Every level is built on the base component; the level says what a component is made of, not how it is built. A component's level is what it is to its author; built-in niceties, such as a section's dividers, do not make it a molecule.
