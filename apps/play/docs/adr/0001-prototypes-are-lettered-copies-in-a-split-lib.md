---
status: accepted
date: 2026-12-05
---

# Prototypes are lettered copies of real pieces, in a lib split into app, components and prototypes

Justin, 2026-12-05, after the bottom bar from controls prototype D was built into Play (#667): he wanted to try ideas
A and B for that bar without touching the real one, and found Play's code hard to read: the real code, the
hand-written HTML prototypes (`src/prototypes/`) and the old demo pages (route groups `(play)`, `(mq)`, `(bare)`) each
lived somewhere different, under names that did not match the menu.

So a prototype is now an **exact copy of the real piece, with the same name plus a letter**, and Play's `src/lib` holds
only three folders (#668):

```
lib/
├─ app/          Play's own places (board, catalog, frame, menu, screens, shell...)   #lib/app
├─ components/   its shared pieces (organisms/app-bar/)                               #lib/components
└─ prototypes/   copies at the real piece's place, and +html/ for hand-written HTML    #lib/prototypes
   ├─ components/organisms/app-bar/app-bar.svelte    Main, a copy of the real one
   │                                app-bar-a.svelte  idea A
   │                                app-bar-a1.svelte idea A, version 1
   └─ +html/<topic>/<version>.html
```

- **A copy, never a switch.** A prototype is a file of its own, not a `variant` prop on the real piece (Justin: "more
  problematic than it's worth"). Main keeps the real name, so its barrel exports `AppBar`, `AppBarA`, `AppBarB`.
- **A1, A2… try changes to idea A** (Justin, 2026-12-05: "A1 would be prototype A version 1, or A2 would be prototype
  A version 2"). A version is named for the prototype, never for a part it changes: `app-bar-a1.svelte`, not
  `app-bar-group-a.svelte`, so the menu lists it under App Bar beside A.
- **A winner replaces the real file** (`app-bar-a.svelte` becomes `components/organisms/app-bar/app-bar.svelte`). Two
  winners both worth keeping become a `variant` prop on the real piece.
- **One barrel per folder**, and no catch-all `#lib`: an import says where a piece comes from. Everything in lib is
  exported (Justin: "if we are going to be putting anything inside of a lib folder, it will always be exported in a
  barrels script").
- **Only `lib/prototypes` imports a prototype.** Two `AppBar`s in one file already stop the build; the folders check
  also stops any other file importing `#lib/prototypes`, so an editor's auto-import never swaps the real piece for a
  copy.
- **Play finds prototypes by itself**, read from their files the way the library's components are, by one function in
  `packages/tools` used for both (`readFiles`). A folder's `<name>.example.svelte` draws a version on a made-up page with what it
  needs.
- **`+html/`** holds the hand-written HTML prototypes until each becomes Svelte; the `+` sorts it first, so what is
  left to rework is the first thing seen.
- **Routes match the menu.** `(shell)` became `(app)`; Docs and Demos are real routes (`docs/<name>`,
  `demos/<name>`), shown inside Play at their own address and framed with `?frame=on`, which draws only the page. The
  demos' own old menu is gone: Play's menu is the only one.

## Consequences

- Every app moves to the split lib, each on its own ticket (Justin: "This needs to be done in every app"); until then
  the folders check reads each app as it is, and an app with `lib/app/` is held to the split rules.
- A Svelte prototype is drawn by `/render`, like a library component, and wears the library's look; an HTML one brings
  its own.
- The files are read by `readFiles(root, { folders, type, as })` in `packages/tools/src/files.ts` (Justin named it,
  2026-12-05); `readFile` and `writeFile` follow the same words when a caller first needs them.
