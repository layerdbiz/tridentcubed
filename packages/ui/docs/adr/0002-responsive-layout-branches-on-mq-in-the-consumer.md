---
status: accepted
date: 2026-09-20
---

# Responsive layout branches on `mq` in the consumer; the base component system is breakpoint-blind

Nothing in the base component, Root, rails or the layout snippets reads the viewport. Breakpoint-keyed snippets (a `left` for phones and another for desktop on one component) were tried and did not work: the snippets render regardless of the Bucket. What works, and what the play app's MQ routes demonstrate, is branching in the consumer on the shared `mq` state, two ways:

- **Swap the tree.** `{#if mq.sm}` one base component with a `full` layer and a `fg` layer, `{:else}` another with `cols` and cell ranges. Shared content is a snippet rendered inside whichever tree is active.
- **Compute a prop.** One base component whose `rail`, `cols` or class is derived from the Bucket.
- **Use a class** (2026-12-08). Tailwind's screen (`md:`) and box (`@md:`) classes on the piece (`md:grid-cols-3`) or on a snippet's cell, through `snippets={{ left: { class: 'md:col-start-2' } }}`, move tracks and spots, since Root writes those two in Tailwind's base layer and a class is a later layer. Nothing else of Root's grid can be changed by a class.

Decided on "Confirm shared UI conventions and app exceptions" (layerdbiz/tridentcubed#4): responsive layout is done in the consumer by one of those two forms. `Mq` is hosted once in the top-most layout that needs it, and server-rendered routes branch on `mq.base` first so first paint is stable. MQ-aware snippets stay a parked idea, not a direction.

## Consequences

- `Mq` seeds the Bucket from a blocking script in the document head to avoid a flash of the wrong layout. That script is render-blocking by design; the theme atom's mode handling relies on the same trade. A lighter way to get a stable first paint may exist and is open to exploration.
- Container queries work the same two ways, plus classes (2026-12-08, #711): a `Cq` attached to a query container (`{@attach cq.container}`) reports that box's Bucket as `mq` reports the window's, so the consumer swaps the tree or computes a prop on `cq.sm`; or the box carries Tailwind's `@container` class and its pieces take `@md:` classes. Both draw their lines at Tailwind's container sizes, so they agree. Play's `/demos/layout-sizes` shows all three side by side.
