# How story tools name their pieces

Date: 2026-12-08. Question: what do Storybook-like tools call their parts, so
we can name a reusable wrapper in Play? The wrapper either (a) draws one real
component as an app would use it, or (b) draws it many times, once per value
of its props, read from its TypeScript types.

Sources are official docs and source code only. Versions read today:
Histoire `1.0.0-beta.6`, Storybook `next` branch (`11.1.0-alpha.0`, CSF 4),
Svelte CSF `5.1.6`, Ladle `main`, Kitbook `1.0.0-beta.31`.

## How Play makes stories today

`vite.config.ts` reads each library component's source when the server
starts, through `readFiles` in `packages/tools/src/files.ts` and `toLibrary`
in `packages/tools/src/files.component.ts`. That reader finds the props in
the TypeScript, follows `extends` into the base component and reads
Justin's notes (`@story`, `@props`, `@layout`...). `toStories` in
`files.component.ts` gives each component its stories: **Main**, then the
`@story` notes, or else one story per prop with a short list of values
(Color, Size...), each value drawn side by side (`apps/play/AGENTS.md`,
"Components from the library", "Stories"). `toComponents` in
`apps/play/src/lib/app/catalog/catalog.ts` turns every story into a menu
entry that links to `/render#c=atoms/button&story=color`. The route
`apps/play/src/routes/render/+page.svelte` draws it; `apps/play/src/lib/app/render/render.ts`
builds the address and the shared helper props (`HELPERS`). A component that
needs more than the panel can give gets a made-up example from `toExample`
in `apps/play/src/lib/app/render/render-examples.svelte`: its props, a `box`,
`isWide`, `isFull` and `within`. So Play already does idea (b), but in the
route, not in a component someone can drop into a page.

## 1. Histoire (and `@histoire/plugin-svelte`)

**Files.** A story file ends in `.story.svelte`. It takes an `Hst` prop and
puts `<Hst.Story>` at its root.
[svelte3/stories.md](https://raw.githubusercontent.com/histoire-dev/histoire/main/docs/guide/svelte3/stories.md)

**Story** is the wrapper for one component's page. **Variant** is one drawn
example inside it ("different states or use cases"), each with a `title`.
[svelte3/stories.md](https://raw.githubusercontent.com/histoire-dev/histoire/main/docs/guide/svelte3/stories.md)

Props of `<Hst.Story>` in Svelte: `title`, `id`, `group`, `layout`,
`matrix`, `icon`, `iconColor`, `docsOnly`, `meta`.
[collect/Story.svelte](https://raw.githubusercontent.com/histoire-dev/histoire/main/packages/histoire-plugin-svelte/src/collect/Story.svelte)
Props of `<Hst.Variant>`: `title`, `id`, `icon`, `iconColor`, `meta`, plus
`source`, `responsiveDisabled`, `autoPropsDisabled`, `setupApp`.
[collect/Variant.svelte](https://raw.githubusercontent.com/histoire-dev/histoire/main/packages/histoire-plugin-svelte/src/collect/Variant.svelte),
[client/MountVariant.svelte](https://raw.githubusercontent.com/histoire-dev/histoire/main/packages/histoire-plugin-svelte/src/client/MountVariant.svelte)
The shared types put `setupApp`, `source`, `responsiveDisabled` and
`autoPropsDisabled` on both Story and Variant ("inherited" props).
[types/story.ts](https://raw.githubusercontent.com/histoire-dev/histoire/main/packages/histoire-shared/src/types/story.ts)

- `layout` is `{ type: 'single' | 'grid' }`: one variant at a time, or all
  side by side. Grid is the default. It also takes `width`, `height`,
  `padding`.
  [vue3/stories.md](https://raw.githubusercontent.com/histoire-dev/histoire/main/docs/guide/vue3/stories.md)
- `group` puts a story in a sidebar group by its `id`.
  [svelte3/hierarchy.md](https://raw.githubusercontent.com/histoire-dev/histoire/main/docs/guide/svelte3/hierarchy.md)
- `initState` (Vue: `init-state`) is a function that returns the starting
  state. In Svelte, state is just the file's own variables.
  [vue3/controls.md](https://raw.githubusercontent.com/histoire-dev/histoire/main/docs/guide/vue3/controls.md),
  [svelte3/controls.md](https://raw.githubusercontent.com/histoire-dev/histoire/main/docs/guide/svelte3/controls.md)

**Controls.** A `controls` slot on a Variant, or on the Story to share it.
Ready-made fields hang off `Hst`: `Hst.Text`, `Hst.Checkbox`, `Hst.Number`,
`Hst.Slider`, `Hst.Select`, `Hst.Radio`, `Hst.ButtonGroup`, `Hst.Json`,
`Hst.ColorSelect` and more.
[svelte3/controls.md](https://raw.githubusercontent.com/histoire-dev/histoire/main/docs/guide/svelte3/controls.md),
[helpers.ts](https://raw.githubusercontent.com/histoire-dev/histoire/main/packages/histoire-plugin-svelte/src/helpers.ts)

**Auto props.** In the Vue plugin, a Variant looks at the components drawn
inside it, reads their declared props, and offers controls for them. Its
source calls this `syncVariantAutoProps`. `autoPropsDisabled` on the Story
or a Variant turns it off.
[vue Story.ts](https://raw.githubusercontent.com/histoire-dev/histoire/main/packages/histoire-plugin-vue/src/client/app/Story.ts),
[vue Variant.ts](https://raw.githubusercontent.com/histoire-dev/histoire/main/packages/histoire-plugin-vue/src/client/app/Variant.ts),
[vue auto-props.ts](https://raw.githubusercontent.com/histoire-dev/histoire/main/packages/histoire-plugin-vue/src/client/app/auto-props.ts)
The Svelte plugin accepts the same prop and passes it on.

**Props matrix** is Histoire's name for idea (b). Pick **Rows** and
**Columns** (two props) and it draws every pair. Each prop that varies is an
**axis**. **Base props** are the shared values under every cell. It finds
values from Boolean props and from complete `values`/`enum` lists; numbers
get samples `[0, 1, 2, 5, 10]`. A string union with no runtime list needs
a hint: `matrix={{ axes: { size: ['sm', 'md', 'lg'] } }}`. Svelte uses the
same `matrix` object; there, only top-level Boolean state is found by itself.
**Save as variant** copies one cell back as a `<Hst.Variant>`.
[ui-matrix.md](https://raw.githubusercontent.com/histoire-dev/histoire/main/docs/guide/ui-matrix.md)

## 2. Storybook (CSF)

**Files.** `*.stories.js|ts|svelte`. A **preview file** holds settings for
every story. [csf/index.mdx](https://raw.githubusercontent.com/storybookjs/storybook/next/docs/writing-stories/csf/index.mdx)

**Meta** names the `component` and settings shared by the file's stories.
CSF 3 and earlier make it the default export; CSF 4 builds it with
`preview.meta`. **Stories** are named exports (CSF 4: `meta.story`). By
default a story draws the meta's `component` with the story's `args` as
props; a custom **`render`** function changes that.
[csf/index.mdx](https://raw.githubusercontent.com/storybookjs/storybook/next/docs/writing-stories/csf/index.mdx)
Settings on a story are called **annotations**. The common ones, in
Storybook's words (same page):

- **`args`**: the props for the story, changeable in the UI. Set per story,
  per component (meta) or globally.
  [args.mdx](https://raw.githubusercontent.com/storybookjs/storybook/next/docs/writing-stories/args.mdx)
- **`argTypes`**: facts about each arg: `control`, `options`, `description`,
  `name`, `mapping`, `if`, `table`, `type`.
  [arg-types.mdx](https://raw.githubusercontent.com/storybookjs/storybook/next/docs/api/arg-types.mdx)
- **`decorators`**: "wrap stories with extra markup or context mocking".
  [decorators.mdx](https://raw.githubusercontent.com/storybookjs/storybook/next/docs/writing-stories/decorators.mdx)
- **`parameters`**: "static, named metadata about a story", for Storybook's
  features and addons.
  [parameters.mdx](https://raw.githubusercontent.com/storybookjs/storybook/next/docs/writing-stories/parameters.mdx)
- **`play`**: small code that runs after the story draws (clicks, tests).
  [play-function.mdx](https://raw.githubusercontent.com/storybookjs/storybook/next/docs/writing-stories/play-function.mdx)
- **`tags`**: labels such as `dev`, `test`, `autodocs`. A "combo story"
  (a grid of a Button's variants) is a recipe written by hand.
  [tags.mdx](https://raw.githubusercontent.com/storybookjs/storybook/next/docs/writing-stories/tags.mdx)

**Controls** is the panel. "Storybook will automatically generate UI
controls based on your args and what it can infer about your component."
[controls.mdx](https://raw.githubusercontent.com/storybookjs/storybook/next/docs/essentials/controls.mdx)
The type reading is called **automatic argType inference**, done by
**docgen** tools: React Component Meta or react-docgen, vue-component-meta,
compodoc and others.
[arg-types.mdx](https://raw.githubusercontent.com/storybookjs/storybook/next/docs/api/arg-types.mdx)
For Svelte, Storybook 11 reads props on the server with `svelte2tsx` and
TypeScript ("docgen"); the older builder docgen is deprecated.
[svelte-vite.mdx](https://raw.githubusercontent.com/storybookjs/storybook/next/docs/get-started/frameworks/svelte-vite.mdx)
The docs page made from all this is **Autodocs**.
[autodocs.mdx](https://raw.githubusercontent.com/storybookjs/storybook/next/docs/writing-docs/autodocs.mdx)

**Doc blocks** (pieces of a docs page):

- `Meta`: ties an MDX page to a component; draws nothing.
  [doc-block-meta](https://raw.githubusercontent.com/storybookjs/storybook/next/docs/api/doc-blocks/doc-block-meta.mdx)
- `Canvas`: "a wrapper around a Story" with a toolbar and source, picked
  with `of`. [doc-block-canvas](https://raw.githubusercontent.com/storybookjs/storybook/next/docs/api/doc-blocks/doc-block-canvas.mdx)
- `Primary`: the first story.
  [doc-block-primary](https://raw.githubusercontent.com/storybookjs/storybook/next/docs/api/doc-blocks/doc-block-primary.mdx)
- `Stories`: every story in the file.
  [doc-block-stories](https://raw.githubusercontent.com/storybookjs/storybook/next/docs/api/doc-blocks/doc-block-stories.mdx)
- `Controls`: a live table of a story's args you can change.
  [doc-block-controls](https://raw.githubusercontent.com/storybookjs/storybook/next/docs/api/doc-blocks/doc-block-controls.mdx)
- `ArgTypes`: the same table, read-only.
  [doc-block-argtypes](https://raw.githubusercontent.com/storybookjs/storybook/next/docs/api/doc-blocks/doc-block-argtypes.mdx)
- `Source`: a code snippet.
  [doc-block-source](https://raw.githubusercontent.com/storybookjs/storybook/next/docs/api/doc-blocks/doc-block-source.mdx)

## 3. Storybook's Svelte CSF (`@storybook/addon-svelte-csf` v5)

Files end in `.stories.svelte`. In `<script module>`, call **`defineMeta`**
with `title`, `component`, `decorators`, `parameters` and the rest; it
returns the **`Story`** component.
[README](https://raw.githubusercontent.com/storybookjs/addon-svelte-csf/main/README.md)

`<Story>` takes every CSF story setting as a prop (`args`, `argTypes`,
`parameters`, `tags`, `play`...), except `render`. It needs `name` or
`exportName` (the JS export, made from `name` when left out). Ways to fill it
([README](https://raw.githubusercontent.com/storybookjs/addon-svelte-csf/main/README.md),
[Story.svelte](https://raw.githubusercontent.com/storybookjs/addon-svelte-csf/main/src/runtime/Story.svelte)):

- **Plain**: `<Story name="Primary" args={{ primary: true }} />` draws the
  meta's component with those args.
- **Children**: content between the tags goes into the component.
- **`asChild`**: the children are the whole story, as written. Args and
  controls then do nothing ("static story").
- **`template` snippet**: `{#snippet template(args, context)}`, inside the
  Story or shared at the top and passed as `{template}`. It reacts to args.
- **Default snippet**: `defineMeta({ render: template })` shares one
  snippet with every story.

## 4. Others, briefly

**Ladle** (React). Files `*.stories.jsx|tsx`; each named export is a
`Story`; `storyName` renames it; the default export (`StoryDefault`) sets
`title`, `decorators`, `args`, `argTypes`.
[stories.mdx](https://raw.githubusercontent.com/tajo/ladle/main/packages/website/docs/stories.mdx),
[decorators.md](https://raw.githubusercontent.com/tajo/ladle/main/packages/website/docs/decorators.md)
Controls come from the `args` and `argTypes` you write; its controls page
says nothing about reading types.
[controls.mdx](https://raw.githubusercontent.com/tajo/ladle/main/packages/website/docs/controls.mdx)

**Kitbook** (SvelteKit). A component's examples sit in a `*.variants.ts`
file next to it; each export is a **Variant** (its props, plus `_meta`);
`shared_meta` covers them all. `_meta` holds `description`, `viewports`,
`languages`, `contexts`, `slot`, `tests`. Hand-built layouts go in
`*.composition` files.
[kitbook-types.ts](https://raw.githubusercontent.com/jacob-8/kitbook/main/packages/kitbook/src/lib/kitbook-types.ts),
[dist/routes/+layout.js](https://unpkg.com/kitbook@1.0.0-beta.31/dist/routes/+layout.js)

## The words side by side

| Idea | Histoire | Storybook CSF | Svelte CSF | Ladle | Kitbook | Play today |
| --- | --- | --- | --- | --- | --- | --- |
| File for one component | `*.story.svelte` | `*.stories.ts` | `*.stories.svelte` | `*.stories.tsx` | `*.variants.ts` | read from the library; `*.example.svelte` |
| The wrapper / page | Story | Meta (default export) | `defineMeta` | `StoryDefault` | variants file | entry |
| One drawn example | Variant | Story | `<Story>` | Story | Variant | story (Main, Color...) |
| Its props | state | args | `args` | args | the variant's props | props (`p=`) |
| The values to vary | axes (rows, columns) | `argTypes.options` | `argTypes` | `argTypes.options` | none | a prop's short list |
| All values at once | Props matrix, Grid layout | combo story (by hand) | none | none | none | a story per prop |
| Decoration around it | `setupApp`, `layout` | decorators | `decorators`, `template` | decorators | `contexts`, composition | `box`, `within` |
| Controls panel | Controls (`Hst.*`) | Controls | Controls | Controls | none | Props panel, Controls |
| Read from types | auto props (`autoPropsDisabled`) | argType inference, docgen | docgen (`svelte2tsx`) | none | none | `toLibrary` |
| Custom drawing | Variant content | `render` | `template` snippet, `asChild` | the story function | composition | `toExample` |

## Three naming sets for us

The repo's rules apply: a file is one lowercase word, booleans start with
`is`, `has` or `should`, and names start with their place (root `AGENTS.md`,
"Names"). So the switch is `isSomething`, not `auto`.

**Set 1: Histoire's words.**
`<Specimen>` (`specimen.svelte`). Switch: `isMatrix`. Props: `title`,
`of` (the component), `axes` (props and values to vary), `layout`
(`single` or `grid`), `controls` (snippet).

**Set 2: Storybook's words.**
`<Showcase>` (`showcase.svelte`). Switch: `isAuto`. Props: `title`,
`component`, `args` (the fixed props), `options` (values to vary),
`decorator` (snippet around each drawing), `controls`.

**Set 3: plain words.**
`<Sample>` (`sample.svelte`). Switch: `isEvery`. Props: `title`, `piece`,
`values` (props and values to vary), `around` (snippet around each drawing),
`panel`.

### Clashes with words Play already uses

- **story**: Play's menu entries (Main, then one per prop). Histoire, Storybook,
  Svelte CSF and Ladle all use it, for different things. Avoid it for the wrapper.
- **variant**: the Button's look prop. Histoire and Kitbook use it for one example.
- **version**: prototype versions. None of the tools use it.
- **example**: `*.example.svelte` and `render-examples.svelte` (`toExample`,
  `ExampleType`).
- **props**, **base**: component props and the base `Component`. Histoire's
  "base props" would read like the base component.
- **component**: the base `Component` (Set 2's prop). Storybook's `of` avoids it.
- **controls**: Play's Controls already set helpers for a whole page
  (`render.ts`). A `controls` prop would sit next to it.
- **layout**: SvelteKit's `+layout.svelte` and Justin's `@layout` note (Set 1).
- **frame**, **canvas**, **stage**, **box**, **card**, **sheet**, **demo**:
  all in use in Play (`lib/app/frame`, `screens.canvas.svelte`,
  `screens-stage.svelte`, `ExampleType.box`, `card=1`, the demos).
  Storybook's `Canvas` block clashes with Play's `Canvas` class.
- **all**: `#all=atoms` already means "every component in a folder", so
  `isAll` would be confusing; Set 3 uses `isEvery`.
- **values**: used in a few Play files as a plain word, not a name.
- No hits in Play's code: `specimen`, `showcase`, `axes`, `decorator`.
  `matrix` shows only as a CSS class in a demo; `sample` only inside
  `present.swipe.ts`; `args` only in one demo.
