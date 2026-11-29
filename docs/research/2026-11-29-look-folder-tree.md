# The look folder emptied into place folders

Every file in `apps/app/src/routes/(app)/look/` and the older `apps/app/src/lib/components/` moves to one of 14 place
folders in `apps/app/src/lib/`, and the look folder is deleted. Every name starts with its place, the folder right under
`lib/`, so the barrel gives each component a name no other file has (`dashboard-board.svelte` is `DashboardBoard`). A
subfolder groups one piece and its parts, named for that piece (`views/` holds `dashboard-views.svelte` and the four
views). Decided on #449 (2026-11-29, tree answered A); the moves are its tickets.

### 🚀 App Files

Step 1 moves each of today's files to its new path whole, by `git mv`; only import lines change. The 17 files
marked in the table under the tree come from splitting a big file into its jobs; that is step 2, each with its own plan.
Tests are not drawn: each moves beside its file. `look.constants.ts` goes with the clean-out.

✏️ 1 file  ❓ 159 files  🗑️ 143 files

```text
apps/app/src/lib/ ➜
├─ ❓ look/
│  ├─ ❓ look.css
│  ├─ ❓ look.data.ts
│  ├─ ❓ look.fold.ts
│  ├─ ❓ look.location.ts
│  ├─ ❓ look.marks.ts
│  ├─ ❓ look.records.ts
│  ├─ ❓ look.registry.svelte.ts
│  ├─ ❓ look.samples.projects.ts
│  ├─ ❓ look.samples.ts
│  ├─ ❓ look.seen.ts
│  ├─ ❓ look.sortable.ts
│  ├─ ❓ look.state.svelte.ts
│  ├─ ❓ look.team.ts
│  ├─ ❓ look.toasts.ts
│  ├─ ❓ look.utils.ts
│  └─ ❓ mapper/
│     ├─ ❓ look.mapper.lists.ts
│     ├─ ❓ look.mapper.photos.ts
│     ├─ ❓ look.mapper.stages.ts
│     ├─ ❓ look.mapper.trip.ts
│     ├─ ❓ look.mapper.ts
│     └─ ❓ look.mapper.utils.ts
├─ ❓ shell/
│  ├─ ❓ shell-add.svelte
│  ├─ ❓ shell-app.svelte
│  ├─ ❓ shell-bar.svelte
│  ├─ ❓ shell-confirm.svelte
│  ├─ ❓ shell-save.svelte
│  ├─ ❓ shell.hold.ts
│  └─ ❓ shell.svelte
├─ ❓ menu/
│  ├─ ❓ menu-account.svelte
│  ├─ ❓ menu-online.svelte
│  ├─ ❓ menu-panel.svelte
│  ├─ ❓ menu-recents.svelte
│  ├─ ❓ menu-search.svelte
│  ├─ ❓ menu-sidebar.svelte
│  ├─ ❓ menu.panels.ts
│  ├─ ❓ menu.pins.ts
│  └─ ❓ menu.search.ts
├─ ❓ dashboard/
│  ├─ ❓ dashboard-menus.svelte
│  ├─ ❓ dashboard-stats.svelte
│  ├─ ❓ dashboard.chart.ts
│  ├─ ❓ dashboard.svelte
│  ├─ ❓ chart/
│  │  ├─ ❓ dashboard-area.svelte
│  │  ├─ ❓ dashboard-bars.svelte
│  │  ├─ ❓ dashboard-chart.svelte
│  │  └─ ❓ dashboard-pie.svelte
│  └─ ❓ views/
│     ├─ ❓ dashboard-board.svelte
│     ├─ ❓ dashboard-cards.svelte
│     ├─ ❓ dashboard-list.svelte
│     ├─ ❓ dashboard-table.svelte
│     └─ ❓ dashboard-views.svelte
├─ ❓ project/
│  ├─ ❓ project-bar.svelte
│  ├─ ❓ project-card.svelte
│  ├─ ❓ project-counts.svelte
│  ├─ ❓ project-lines.svelte
│  ├─ ❓ project-logo.svelte
│  ├─ ❓ project-page.svelte
│  ├─ ❓ project-phone.svelte
│  ├─ ❓ project-progress.svelte
│  ├─ ❓ project-route.svelte
│  ├─ ❓ project-row.svelte
│  ├─ ❓ project-status-sheet.svelte
│  ├─ ❓ project-status.svelte
│  ├─ ❓ project-translate.svelte
│  ├─ ❓ project.counts.ts
│  ├─ ❓ project.translation.ts
│  └─ ❓ project.translator.ts
├─ ❓ record/
│  ├─ ❓ record-card.svelte
│  ├─ ❓ record-fields.svelte
│  ├─ ❓ record-form.svelte
│  ├─ ❓ record-image-field.svelte
│  ├─ ❓ record-labels.svelte
│  ├─ ❓ record-location-field.svelte
│  ├─ ❓ record-location.svelte
│  ├─ ❓ record-mark.svelte
│  ├─ ❓ record-page.svelte
│  ├─ ❓ record-row.svelte
│  ├─ ❓ record-team-edit.svelte
│  ├─ ❓ record-view.svelte
│  └─ ❓ record.places.ts
├─ ❓ page/
│  ├─ ❓ page-back.svelte
│  ├─ ❓ page-detail.svelte
│  ├─ ❓ page-header.svelte
│  ├─ ❓ page-more.svelte
│  ├─ ❓ page-save-state.svelte
│  └─ ❓ page-split.svelte
├─ ❓ panel/
│  ├─ ❓ panel-card.svelte
│  ├─ ❓ panel-group.svelte
│  ├─ ❓ panel-item.svelte
│  ├─ ❓ panel-list.svelte
│  ├─ ❓ panel-percent.svelte
│  ├─ ❓ panel-ring.svelte
│  ├─ ❓ panel.focus.ts
│  ├─ ❓ panel.introduction.ts
│  ├─ ❓ panel.legs.ts
│  ├─ ❓ panel.link.ts
│  ├─ ❓ panel.log-files.ts
│  ├─ ❓ panel.log-import.ts
│  ├─ ❓ panel.spreadsheet.ts
│  ├─ ❓ panel.tally.ts
│  └─ ❓ body/
│     ├─ ❓ panel-body.svelte
│     ├─ ❓ panel-items-box.svelte
│     ├─ ❓ panel-items-table.svelte
│     ├─ ❓ panel-items.svelte
│     ├─ ❓ panel-photos.svelte
│     ├─ ❓ panel-project.svelte
│     ├─ ❓ panel-timelog-import.svelte
│     ├─ ❓ panel-timelog.svelte
│     └─ ❓ panel-transport.svelte
├─ ❓ photo/
│  ├─ ❓ photo-add.svelte
│  ├─ ❓ photo-dots.svelte
│  ├─ ❓ photo-editor.svelte
│  ├─ ❓ photo-grid.svelte
│  ├─ ❓ photo-panel.svelte
│  ├─ ❓ photo-picture.svelte
│  ├─ ❓ photo-selection.svelte
│  ├─ ❓ photo-tile.svelte
│  ├─ ❓ photo.attachments.ts
│  ├─ ❓ photo.drop.ts
│  ├─ ❓ photo.edit.ts
│  ├─ ❓ photo.selection.svelte.ts
│  ├─ ❓ photo.shape.svelte.ts
│  ├─ ❓ photo.shapes.ts
│  ├─ ❓ photo.slides.svelte.ts
│  └─ ❓ photo.types.ts
├─ report/
│  ├─ ❓ report-pdf-page.svelte
│  ├─ ❓ report-present.svelte
│  ├─ ❓ report-preview.svelte
│  ├─ ❓ report-qr.svelte
│  ├─ ❓ report-strip.svelte
│  ├─ ❓ report-trip.svelte
│  ├─ ❓ report-zoom.svelte
│  ├─ report.constants.ts
│  ├─ ❓ report.download.ts
│  ├─ ❓ report.flow.ts
│  ├─ ❓ report.presentation.svelte.ts
│  ├─ ❓ report.trip.constants.ts
│  ├─ ❓ report.trip.types.ts
│  ├─ ❓ report.trip.utils.ts
│  ├─ report.utils.ts
│  ├─ ❓ report.viewport.svelte.ts
│  └─ ❓ pages/
│     ├─ ❓ report-closing.svelte
│     ├─ ❓ report-contents.svelte
│     ├─ ❓ report-cover.svelte
│     ├─ ❓ report-introduction.svelte
│     ├─ ❓ report-items.svelte
│     ├─ ❓ report-photos.svelte
│     ├─ ❓ report-timelog.svelte
│     └─ ❓ report-transport.svelte
├─ activity/
│  ├─ ❓ activity-bell.svelte
│  ├─ ❓ activity-list.svelte
│  ├─ ❓ activity-log.svelte
│  ├─ ❓ activity-sheet.svelte
│  ├─ ❓ activity.bell.svelte.ts
│  ├─ activity.note.ts
│  ├─ activity.remote.ts
│  ├─ activity.types.ts
│  └─ activity.utils.ts
├─ ❓ settings/
│  ├─ ❓ settings-organization.svelte
│  └─ ❓ settings.svelte
├─ signature/
│  ├─ ❓ signature-canvas.svelte
│  ├─ ❓ signature-edit.svelte
│  ├─ signature.constants.ts
│  ├─ ❓ signature.state.svelte.ts
│  ├─ signature.types.ts
│  └─ signature.utils.ts
└─ ❓ map/
   ├─ ❓ map-world.svelte
   ├─ ❓ map.data.ts
   └─ ❓ map.utils.ts
```

```text
apps/app/src/ ➜
├─ lib/
│  └─ 🗑️ components/
└─ routes/
   └─ (app)/
      ├─ ✏️ +layout.svelte
      ├─ ✏️ +page.svelte
      └─ 🗑️ look/
```

Since "Make the look state once in the app layout" (#460) there is no `app.svelte`: its job moved to
`+layout.svelte`, which makes the look state and the sync loop, and `+page.svelte` draws `look/look.svelte`.
Those two are the route files that import from the look folder.

**Does this plan look good, or would you like to change anything?**

> **A.** Yes, it looks good. Implement the plan.
> **B.** I'd like to change part of this plan.
> **C.** I have a different plan in mind.

## Where each file goes

| Today | Moves to |
| --- | --- |
| `look/look.css` | `lib/look/look.css` |
| `look/look.data.ts` | `lib/look/look.data.ts` |
| `look/fold.ts` | `lib/look/look.fold.ts` |
| `look/location.ts` | `lib/look/look.location.ts` |
| `look/marks.ts` | `lib/look/look.marks.ts` |
| `look/records.data.ts` | `lib/look/look.records.ts` |
| `look/registry.svelte.ts` | `lib/look/look.registry.svelte.ts` |
| `look/samples.projects.ts` | `lib/look/look.samples.projects.ts` |
| `look/samples.ts` | `lib/look/look.samples.ts` |
| `look/seen.ts` | `lib/look/look.seen.ts` |
| `look/sortable.ts` | `lib/look/look.sortable.ts` |
| `look/look.state.svelte.ts` | `lib/look/look.state.svelte.ts` |
| `look/team.data.ts` | `lib/look/look.team.ts` |
| `look/toasts.ts` | `lib/look/look.toasts.ts` |
| `look/look.utils.ts` | `lib/look/look.utils.ts` |
| `look/mapper.lists.ts` | `lib/look/mapper/look.mapper.lists.ts` |
| `look/mapper.photos.ts` | `lib/look/mapper/look.mapper.photos.ts` |
| `look/stages.ts` | `lib/look/mapper/look.mapper.stages.ts` |
| `look/mapper.trip.ts` | `lib/look/mapper/look.mapper.trip.ts` |
| `look/mapper.ts` | `lib/look/mapper/look.mapper.ts` |
| `look/mapper.utils.ts` | `lib/look/mapper/look.mapper.utils.ts` |
| `look/add-sheet.svelte` | `lib/shell/shell-add.svelte` |
| `look/look.svelte` | `lib/shell/shell-app.svelte` |
| `look/variants/bar-c.svelte` | `lib/shell/shell-bar.svelte` |
| `look/confirm.svelte` | `lib/shell/shell-confirm.svelte` |
| `look/save-sheet.svelte` | `lib/shell/shell-save.svelte` |
| `look/hold.ts` | `lib/shell/shell.hold.ts` |
| `look/shell.svelte` | `lib/shell/shell.svelte` |
| `look/account-menu.svelte` | `lib/menu/menu-account.svelte` |
| `look/online-list.svelte` | `lib/menu/menu-online.svelte` |
| `look/menu-panel.svelte` | `lib/menu/menu-panel.svelte` |
| `look/recent-list.svelte` | `lib/menu/menu-recents.svelte` |
| `look/search-popup.svelte` | `lib/menu/menu-search.svelte` |
| `look/sidebar.svelte` | `lib/menu/menu-sidebar.svelte` |
| `look/menu-panels.ts` | `lib/menu/menu.panels.ts` |
| `look/pins.ts` | `lib/menu/menu.pins.ts` |
| `look/search.ts` | `lib/menu/menu.search.ts` |
| `look/hero-chart.svelte` | `lib/dashboard/chart/dashboard-chart.svelte` |
| `look/list-menus.svelte` | `lib/dashboard/dashboard-menus.svelte` |
| `look/stat-cards.svelte` | `lib/dashboard/dashboard-stats.svelte` |
| `look/chart.data.ts` | `lib/dashboard/dashboard.chart.ts` |
| `look/board.svelte` | `lib/dashboard/views/dashboard-board.svelte` |
| `look/dashboard-list.svelte` | `lib/dashboard/views/dashboard-views.svelte` |
| `look/project-bar.svelte` | `lib/project/project-bar.svelte` |
| `look/project-card.svelte` | `lib/project/project-card.svelte` |
| `look/file-counts.svelte` | `lib/project/project-counts.svelte` |
| `look/project-lines.svelte` | `lib/project/project-lines.svelte` |
| `look/project-logo.svelte` | `lib/project/project-logo.svelte` |
| `look/project-page.svelte` | `lib/project/project-page.svelte` |
| `look/workspace-phone.svelte` | `lib/project/project-phone.svelte` |
| `look/project-progress.svelte` | `lib/project/project-progress.svelte` |
| `look/project-route.svelte` | `lib/project/project-route.svelte` |
| `look/project-row.svelte` | `lib/project/project-row.svelte` |
| `look/status-sheet.svelte` | `lib/project/project-status-sheet.svelte` |
| `look/status-pill.svelte` | `lib/project/project-status.svelte` |
| `look/translate-sheet.svelte` | `lib/project/project-translate.svelte` |
| `look/counts.ts` | `lib/project/project.counts.ts` |
| `look/translation.ts` | `lib/project/project.translation.ts` |
| `look/translator.ts` | `lib/project/project.translator.ts` |
| `look/record-card.svelte` | `lib/record/record-card.svelte` |
| `look/record-fields.svelte` | `lib/record/record-fields.svelte` |
| `look/record-form.svelte` | `lib/record/record-form.svelte` |
| `look/image-field.svelte` | `lib/record/record-image-field.svelte` |
| `look/chips.svelte` | `lib/record/record-labels.svelte` |
| `look/place-field.svelte` | `lib/record/record-location-field.svelte` |
| `look/place-line.svelte` | `lib/record/record-location.svelte` |
| `look/record-mark.svelte` | `lib/record/record-mark.svelte` |
| `look/record-page.svelte` | `lib/record/record-page.svelte` |
| `look/record-row.svelte` | `lib/record/record-row.svelte` |
| `look/team-edit.svelte` | `lib/record/record-team-edit.svelte` |
| `look/record-view.svelte` | `lib/record/record-view.svelte` |
| `look/places.ts` | `lib/record/record.places.ts` |
| `look/back.svelte` | `lib/page/page-back.svelte` |
| `look/page-view.svelte` | `lib/page/page-detail.svelte` |
| `look/page-header.svelte` | `lib/page/page-header.svelte` |
| `look/more-menu.svelte` | `lib/page/page-more.svelte` |
| `look/save-cloud.svelte` | `lib/page/page-save-state.svelte` |
| `look/split.svelte` | `lib/page/page-split.svelte` |
| `look/panel-body.svelte` | `lib/panel/body/panel-body.svelte` |
| `look/item-box.svelte` | `lib/panel/body/panel-items-box.svelte` |
| `look/item-table.svelte` | `lib/panel/body/panel-items-table.svelte` |
| `look/log-import.svelte` | `lib/panel/body/panel-timelog-import.svelte` |
| `look/variants/transport-legs.svelte` | `lib/panel/body/panel-transport.svelte` |
| `look/panel-card.svelte` | `lib/panel/panel-card.svelte` |
| `look/group.svelte` | `lib/panel/panel-group.svelte` |
| `look/panel-item.svelte` | `lib/panel/panel-item.svelte` |
| `look/panel-list.svelte` | `lib/panel/panel-list.svelte` |
| `look/percent.svelte` | `lib/panel/panel-percent.svelte` |
| `look/progress-ring.svelte` | `lib/panel/panel-ring.svelte` |
| `look/focus.ts` | `lib/panel/panel.focus.ts` |
| `look/introduction.ts` | `lib/panel/panel.introduction.ts` |
| `look/legs.ts` | `lib/panel/panel.legs.ts` |
| `look/link.ts` | `lib/panel/panel.link.ts` |
| `look/log-files.ts` | `lib/panel/panel.log-files.ts` |
| `look/log-import.ts` | `lib/panel/panel.log-import.ts` |
| `look/spreadsheet.ts` | `lib/panel/panel.spreadsheet.ts` |
| `look/tally.ts` | `lib/panel/panel.tally.ts` |
| `look/photo-add.svelte` | `lib/photo/photo-add.svelte` |
| `look/dots.svelte` | `lib/photo/photo-dots.svelte` |
| `look/photo-popup.svelte` | `lib/photo/photo-editor.svelte` |
| `look/photo-grid.svelte` | `lib/photo/photo-grid.svelte` |
| `look/photo-panel.svelte` | `lib/photo/photo-panel.svelte` |
| `lib/components/photo/picture.svelte` | `lib/photo/photo-picture.svelte` |
| `look/photo-selection.svelte` | `lib/photo/photo-selection.svelte` |
| `look/photo-tile.svelte` | `lib/photo/photo-tile.svelte` |
| `look/attachments.ts` | `lib/photo/photo.attachments.ts` |
| `look/photos.ts` | `lib/photo/photo.drop.ts` |
| `lib/components/photo/edit.ts` | `lib/photo/photo.edit.ts` |
| `look/selection.svelte.ts` | `lib/photo/photo.selection.svelte.ts` |
| `lib/components/photo/shape.svelte.ts` | `lib/photo/photo.shape.svelte.ts` |
| `look/shapes.ts` | `lib/photo/photo.shapes.ts` |
| `look/slides.svelte.ts` | `lib/photo/photo.slides.svelte.ts` |
| `lib/components/photo/photo.types.ts` | `lib/photo/photo.types.ts` |
| `look/variants/cover-c.svelte` | `lib/report/pages/report-cover.svelte` |
| `look/stage-room.svelte` | `lib/report/pages/report-photos.svelte` |
| `lib/components/attachment/pdf-page.svelte` | `lib/report/report-pdf-page.svelte` |
| `look/present-bar.svelte` | `lib/report/report-present.svelte` |
| `look/report-preview.svelte` | `lib/report/report-preview.svelte` |
| `look/qr.svelte` | `lib/report/report-qr.svelte` |
| `look/page-strip.svelte` | `lib/report/report-strip.svelte` |
| `lib/components/trip/trip.svelte` | `lib/report/report-trip.svelte` |
| `look/zoom-bar.svelte` | `lib/report/report-zoom.svelte` |
| `look/download.ts` | `lib/report/report.download.ts` |
| `look/report-flow.ts` | `lib/report/report.flow.ts` |
| `look/presentation.svelte.ts` | `lib/report/report.presentation.svelte.ts` |
| `lib/components/trip/trip.constants.ts` | `lib/report/report.trip.constants.ts` |
| `lib/components/trip/trip.types.ts` | `lib/report/report.trip.types.ts` |
| `lib/components/trip/trip.utils.ts` | `lib/report/report.trip.utils.ts` |
| `look/viewport.svelte.ts` | `lib/report/report.viewport.svelte.ts` |
| `look/notifications.svelte` | `lib/activity/activity-bell.svelte` |
| `look/activity-list.svelte` | `lib/activity/activity-list.svelte` |
| `look/activity-log.svelte` | `lib/activity/activity-log.svelte` |
| `look/activity-sheet.svelte` | `lib/activity/activity-sheet.svelte` |
| `look/bell.svelte.ts` | `lib/activity/activity.bell.svelte.ts` |
| `look/settings-page.svelte` | `lib/settings/settings-organization.svelte` |
| `look/account-page.svelte` | `lib/settings/settings.svelte` |
| `look/signature-canvas.svelte` | `lib/signature/signature-canvas.svelte` |
| `look/signature-edit.svelte` | `lib/signature/signature-edit.svelte` |
| `look/signature.svelte.ts` | `lib/signature/signature.state.svelte.ts` |
| `look/world-map.svelte` | `lib/map/map-world.svelte` |
| `look/map.data.ts` | `lib/map/map.data.ts` |
| `look/map.utils.ts` | `lib/map/map.utils.ts` |
| `look/look.constants.ts` | 🗑️ deleted by the clean-out (Q5): it holds only the prototype looks |

## Made by splitting a file (step 2)

| New file | Split from |
| --- | --- |
| `lib/dashboard/dashboard.svelte` | `shell.svelte` (the dashboard screen) |
| `lib/dashboard/views/dashboard-list.svelte` | `dashboard-list.svelte` (the phone rows) |
| `lib/dashboard/views/dashboard-cards.svelte` | `dashboard-list.svelte` (the cards) |
| `lib/dashboard/views/dashboard-table.svelte` | `dashboard-list.svelte` (the desktop table) |
| `lib/dashboard/chart/dashboard-area.svelte` | `hero-chart.svelte` (the area chart) |
| `lib/dashboard/chart/dashboard-bars.svelte` | `hero-chart.svelte` (the bar chart) |
| `lib/dashboard/chart/dashboard-pie.svelte` | `hero-chart.svelte` (the pie) |
| `lib/panel/body/panel-project.svelte` | `panel-body.svelte` (the Project panel) |
| `lib/panel/body/panel-items.svelte` | `panel-body.svelte` (the Items panel) |
| `lib/panel/body/panel-timelog.svelte` | `panel-body.svelte` (the Time Log panel) |
| `lib/panel/body/panel-photos.svelte` | `panel-body.svelte` (the photo panels) |
| `lib/report/pages/report-contents.svelte` | `report-preview.svelte` (Table of Contents) |
| `lib/report/pages/report-introduction.svelte` | `report-preview.svelte` (Introduction and Personnel) |
| `lib/report/pages/report-transport.svelte` | `report-preview.svelte` (the Transport pages) |
| `lib/report/pages/report-items.svelte` | `report-preview.svelte` (the Items pages) |
| `lib/report/pages/report-timelog.svelte` | `report-preview.svelte` (the Time Log pages) |
| `lib/report/pages/report-closing.svelte` | `report-preview.svelte` (the Closing) |

## Barrel names

The barrel names each component after its file. With every name starting with its place, all 102 come out
different, and none is a name the library or the language already uses. Short names would clash: two `transport`
files (the panel and the report page), `table.svelte` beside the library's `Table`, `map.svelte` over JavaScript's
own `Map`, `record.svelte` over TypeScript's `Record`.
