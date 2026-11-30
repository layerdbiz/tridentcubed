---
status: accepted
date: 2026-11-30
---

# The library changes only on Justin's yes; a piece it lacks starts in the app

Justin, 2026-11-30: "I don't want you to ever touch the packages UI unless you ask me first and I say it's okay to." Threads had been adding pieces to `@layerd/ui` overnight, named and shaped in ways he would not have chosen, and each one meant rework in the one package every app shares (the Loading screen and the List, #486 and #484, both moved out again).

So `packages/ui` is changed only after Justin says yes, for that change. A piece the library does not give goes in the app that needs it, in `apps/app/src/lib/components/<atoms|molecules|organisms>/<name>/<name>.svelte` with its test beside it, laid out the way the library is (`templates/` and `pages/` only when the first one is needed). The app's barrel lists that folder under COMPONENTS, by tier, as the library's does.

- **Library first still holds.** Look in the library before writing anything, and use its pieces as they are meant to be used. An app piece is made only when one is truly needed; when unsure, it is an app piece.
- **Every app piece starts from the base `Component`** of `@layerd/ui`, as a library piece does, and takes its look from outside with theme colours. The look check covers `apps/app/src/lib/components` as well as the library.
- **A library bug that gets in the way** goes to Justin for a yes or no to the fix. The work carries on in the app meanwhile.
- **An app piece moves into the library only on Justin's word**, as its own ticket. The `components/` folder holds the reusable pieces; a place folder (`lib/shell`, `lib/map`) keeps one place's pieces and builds them from `components/` and the library.

Decided in a grilling on "Show the first screen whole behind the Loading screen" (#486), written up on "Keep the UI library unchanged without Justin's yes" (#542).

## Consequences

- A commit that changes anything under `packages/ui` stops unless its message carries a `Library Yes:` line naming Justin's yes with its date (`packages/tools/src/checks/library.ts`, in the commit-msg hook). A merge passes, since what it brings was checked when it was first committed.
- The "make the library piece more general" step of Library first (root `CODING_STANDARDS.md`) needs his yes too. Until he gives it, the app piece is built on the library piece as it is.
- The app's `components/` folder may grow pieces the library could one day hold. That is the point: Justin reads them there first, and names and moves them himself.
