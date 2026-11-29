# Component plans

Every component, utility, route or other set of files is planned before it
is built or changed, and Justin approves the plan first (Justin, 2026-11-28;
settled on #430). This file holds the steps, the pieces to copy, and the one
format the plan is shown in.

## Steps

Work from the monorepo root throughout.

1. **Ask Matt.** Read `/ask-matt` and name the Matt Pocock skill that fits
   the request. Done when the plan's first line can name it.
2. **Read the rules.** Root `CODING_STANDARDS.md`, the glossaries through
   `GLOSSARY-MAP.md`, and the scoped `AGENTS.md` of every folder the plan
   touches. Done when each word the plan uses matches the glossary.
3. **Library first.** For every piece, find what the library already has in
   `packages/ui/src/lib/components/` and `packages/ui/src/lib/base/helpers/`.
   Each piece is one of three: a library piece used as it is, a library
   piece made more general, or an app component in
   `apps/app/src/lib/<place>/` that starts from a library piece. Done when
   every piece in the plan is labelled with one of the three.
4. **Design it.** Shape each new or changed piece with `/codebase-design`: a
   deep module, small props, and the deletion test. Copy the reference for
   its kind (below).
5. **Blast radius.** For every existing piece the plan edits, run pstack's
   `/blast-radius`: its exports, every caller in every app, what could
   change for each. Plan the phone and desktop check on every caller. Put a
   finding in the plan only when it changes Justin's choice.
6. **Show the plan** as a chat reply, never a file, in the format below,
   and wait. A is his yes to build exactly that plan; B or C sends you back
   to step 3 with his change.

## Pieces to copy

| Kind | Copy | What it shows |
| --- | --- | --- |
| Foundation | `packages/ui/src/lib/base/component.svelte` | The base component every library piece is built on; `CODING_STANDARDS.md` and `packages/ui/docs/adr/0001-*.md` say how |
| Atom | `packages/ui/src/lib/components/atoms/chip/chip.svelte` | Props handed to the base component, which draws the one element; used in `apps/app/src/lib/record/record-labels.svelte` |
| Atom with several elements | `packages/ui/src/lib/components/atoms/button/button.svelte` | Its own markup, only because it is a button, a link or a checkbox with a label |
| Molecule | `packages/ui/src/lib/components/molecules/accordion/accordion.svelte` | Inner pieces are library pieces the caller sets through a prop (`deleteButton`) |
| Organism | none yet | The shared page shell becomes it once Justin approves it |
| App component | none yet | The first one Justin approves becomes it |

## Plan format

The same shape for every plan, whatever the project; the repo supplies the
names and paths.

1. **Title and summary.** `# <Outcome>`, then one or two sentences: what is
   built, who or what uses it, and what the pieces share. When several
   pieces suggest a common parent, propose it.
2. **Sections in dependency order**, the shared package first: `### 📦 UI
   Library`, then `### 🚀 App Files`, or the real areas (`📦 Shared
   Utilities`, `🚀 CLI Files`). Only the sections the plan touches, each
   with one short description of its work.
3. **One count line before each tree**, pencil first:
   `✏️ 2 files  ❓ 3 files`, and `🗑️ 3 files` last when the plan removes
   any. Count distinct files once; folders and unmarked context count zero;
   show a zero for ✏️ and ❓; write `1 file` for one.
4. **One compact tree per section** in a `text` block. The first line is the
   nearest useful parent path and ` ➜`, the only place levels collapse; then
   `├─`, `└─` and `│`, each folder on its own line ending in `/`, each file
   under its folder, no annotations.
5. **Marks before the name**: `✏️` an existing file edited, `❓` a new file or
   folder, `🗑️` a file or folder removed; a moved file shows `🗑️` at its old
   path and `❓` at its new one (Justin, 2026-11-29). The component's folder
   takes the mark too when the whole piece is under review; unchanged
   context stays unmarked. When adapting a piece and
   adding a new one are both possible, show both, and the section's
   description says which one A picks.
6. **Names follow the neighbouring files** and start with the place they
   belong to (`page` → `page-detail`, `page-edit`, `page-preview`); a file is
   named like its folder, lowercase kebab-case. No lists of name ideas.
7. **End with exactly this**, bold only on each letter and its period:

   ```markdown
   **Does this plan look good, or would you like to change anything?**

   > **A.** Yes, it looks good. Implement the plan.
   > **B.** I'd like to change part of this plan.
   > **C.** I have a different plan in mind.
   ```

## Example

Drawn with the repo's real paths, as they stand since the look folder
work moved every screen into its place folder (#461 to #475). The shell
in `lib/shell/` draws each screen; the route file draws the shell.

````markdown
# Shared page shell for Detail, Edit and Preview

One shell and three shared views for projects, customers, team members,
transport, facilities and the organization. Each screen supplies its own
data and actions, and every save still goes through `saveRows`.

### 📦 UI Library

Start from the base component. A grows the library Page into the shell if
it keeps the report's print layout; a new shell only if the two need
different behaviour.

✏️ 1 file  ❓ 1 file

```text
packages/ui/src/lib/ ➜
├─ base/
│  └─ component.svelte
└─ components/
   └─ organisms/
      ├─ ✏️ page/
      │  └─ ✏️ page.svelte
      └─ ❓ page-shell/
         └─ ❓ page-shell.svelte
```

### 🚀 App Files

The three views live together by place in `lib/page/`, beside the Detail
view already there, and the shell shows them.

✏️ 2 files  ❓ 2 files

```text
apps/app/src/ ➜
├─ lib/
│  ├─ ✏️ page/
│  │  ├─ ✏️ page-detail.svelte
│  │  ├─ ❓ page-edit.svelte
│  │  └─ ❓ page-preview.svelte
│  ├─ rows/
│  │  └─ rows.remote.ts
│  └─ ✏️ shell/
│     └─ ✏️ shell.svelte
└─ routes/
   └─ (app)/
      └─ +page.svelte
```

**Does this plan look good, or would you like to change anything?**

> **A.** Yes, it looks good. Implement the plan.
> **B.** I'd like to change part of this plan.
> **C.** I have a different plan in mind.
````
