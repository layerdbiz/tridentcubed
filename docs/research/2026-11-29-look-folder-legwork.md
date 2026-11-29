# The look folder, file by file

Legwork for #449 "💬 app: Decide how to empty the look folder" (2026-11-29, `next` at 22ebec8). Every Svelte file in `apps/app/src/routes/(app)/look/`: the place it would live in (`apps/app/src/lib/<place>/`), its lines, who uses it, the closest `@layerd/ui` piece and what that means for it. Read only: nothing was moved. The places are a proposal for the grilling to settle.

## What it says

- **82 Svelte files** (20,131 lines) and **102 other files** (51 TypeScript modules, 50 tests, 1 CSS file).
- **3 go** because a library piece already does the job: `menu-panel`, `status-pill`, `back`.
- **7 go** once a library piece is made a little more general: `project-row`, `project-logo`, `project-progress`, `record-row`, `chips`, `panel-card`, `progress-ring`.
- **10 are already planned** on tickets from #430 (the Accordion taking over `group`, the shared page shell).
- **62 are app pieces**: no library piece does their job, and most already build on library pieces inside. They move to their place folder.
- The whole signed-in app is one route (`routes/(app)/+page.svelte` draws `app.svelte`, which draws `look/look.svelte`); the screen on show is kept in the address by `look.utils.ts`. So "import the library piece into the route file" means into the place file that draws that screen.
- 10 Svelte files still switch between prototype looks (`look.variant(...)`, 26 places in the code) that the app never shows; the code of the looks that never show is still there.

## Verdicts

- **Library as is** (3): A library piece already does this job. The file goes; its place uses the library piece.
- **Library, more general** (7): A library piece almost does it. The library gets one prop or snippet, then the file goes.
- **Already planned** (10): A ticket from #430 already reshapes it (the Accordion, or the shared page shell).
- **App piece** (62): No library piece does this job. It stays, built on library pieces, in its place folder.

## `lib/look/`

The heart: the state and data every place reads (LookState, the projects and records, saving through the mapper). No components. It keeps its names for now.

Its files: look.state.svelte.ts (LookState, used by 63 files), look.data.ts (64), records.data.ts (29), team.data.ts, look.utils.ts, look.constants.ts, look.css, fold.ts, registry.svelte.ts, marks.ts, location.ts, seen.ts, toasts.ts, hold.ts, samples.ts, samples.projects.ts, mapper.ts and its 4 parts. Each test follows its file.

## `lib/shell/`

The frame every screen sits in, and what any screen can open over it.

| File | Lines | Used by | Closest library piece | Verdict | Note |
| --- | ---: | --- | --- | --- | --- |
| `look` | 247 | routes/(app)/app | Toast | App piece | The signed-in app itself: what is on screen, saving, the sheets. |
| `shell` | 778 | look | Popover, Button, Avatar | Already planned | The frame: menu, bell, dashboard, an open project. The shared shell ticket reshapes it. |
| `variants/bar-c` | 252 | shell | Tabs, Button | App piece | The floating bottom bar. Its name is a leftover prototype letter. |
| `add-sheet` | 275 | shell | Dialog, List row | App piece | What the blue + opens. |
| `confirm` | 51 | look | Dialog, Button | App piece | The one "Are you sure?" before a delete. |
| `save-sheet` | 56 | look | Dialog, Button | App piece | Not saved, and Retry. |

## `lib/menu/`

The sidebar on a desktop and the menu on a phone.

| File | Lines | Used by | Closest library piece | Verdict | Note |
| --- | ---: | --- | --- | --- | --- |
| `sidebar` | 215 | shell | Button, Avatar, Scroller | App piece | The menu: its pages, Recents, Online and you. |
| `account-menu` | 84 | shell, sidebar | Menu | App piece | The profile picture's menu. Its choices are the app's. |
| `menu-panel` | 43 | sidebar | Accordion | Library as is | A heading that folds Recents or Online open and shut. That is the Accordion. |
| `recent-list` | 78 | sidebar | List row | App piece | What happened lately. |
| `online-list` | 96 | sidebar | List row, Avatar | App piece | Who is online. |
| `search-popup` | 154 | shell | Dialog, List row | App piece | Search. Its rows are hand-made and can become the List row. |

Its other files: `search.ts`, `pins.ts`, `menu-panels.ts`. Each test follows its file.

## `lib/dashboard/`

The dashboard: the chart, the count cards and the list under them.

| File | Lines | Used by | Closest library piece | Verdict | Note |
| --- | ---: | --- | --- | --- | --- |
| `dashboard-list` | 344 | shell | Scroller, Stack | App piece | One page's cards, list, table or board. |
| `board` | 101 | dashboard-list | Scroller, Badge | App piece | The board view, a column per label. |
| `list-menus` | 94 | shell | Menu | App piece | The four menus over the list. |
| `hero-chart` | 443 | shell | none (the library chart is a demo) | App piece | The big chart, drawn by hand. |
| `stat-cards` | 119 | shell | Tabs, Help | App piece | The count cards. |

Its other files: `chart.data.ts`, `counts.ts`. Each test follows its file.

## `lib/project/`

A project: its row, card and Page, and what its ⋮ menu opens.

| File | Lines | Used by | Closest library piece | Verdict | Note |
| --- | ---: | --- | --- | --- | --- |
| `project-row` | 48 | dashboard-list, record-view | List row | Library, more general | A project as a row. The List row needs a spot for the ⋮ outside its button. 126 rows: speed check. |
| `project-card` | 139 | dashboard-list | none (the library Card is the website's) | App piece | A project as a card over its photos. |
| `project-lines` | 59 | project-card, project-row | Stack | App piece | What a project says about itself, in its row and its card. |
| `project-logo` | 44 | dashboard-list, project-card, project-page, project-row | Avatar | Library, more general | The customer's logo with a status dot. The Avatar's dot shows presence only; it needs a colour. |
| `project-progress` | 30 | dashboard-list, project-lines | Progress bar | Library, more general | The bar with its percent beside it. The bar could show its own number. |
| `project-route` | 36 | dashboard-list, project-lines, project-page | Icon | App piece | Where the trip starts and ends. |
| `status-pill` | 34 | project-page | Menu, Chip | Library as is | Used once. The Page can use the Menu and Chip itself. |
| `status-sheet` | 48 | look | Dialog, List row | App piece | Change Status. |
| `translate-sheet` | 260 | look | Dialog, Textarea | App piece | Translate to English. |
| `file-counts` | 37 | 5 files | Chip, Icon | App piece | How many photos, videos and PDFs. Five places use it. |
| `project-page` | 292 | shell, workspace-phone | List row, Progress bar, Stack | Already planned | A project's Page tab. |
| `project-bar` | 107 | record-page, shell, workspace-phone | Progress bar | Already planned | The top of an open project. It repeats the page header. |
| `workspace-phone` | 210 | shell | none | Already planned | Inside a project on a phone. |

Its other files: `translation.ts`, `translator.ts`. Each test follows its file.

## `lib/record/`

A customer, team member, transport mode or facility, and its fields.

| File | Lines | Used by | Closest library piece | Verdict | Note |
| --- | ---: | --- | --- | --- | --- |
| `record-row` | 76 | dashboard-list | List row | Library, more general | A record as a row. Same need as the project row. |
| `record-card` | 41 | dashboard-list | none (the library Card is the website's) | App piece | A record as a card. |
| `record-mark` | 74 | 5 files | Avatar, Badge | App piece | A record's round picture with its project count. |
| `chips` | 36 | 5 files | Chip | Library, more general | A row of label chips, with a "To do" chip when empty. Five places use it. |
| `place-line` | 33 | dashboard-list, record-card, record-row | Icon | App piece | Where it is: city and state only, never a street. |
| `record-fields` | 477 | add-sheet, record-form, team-edit | Input, Select | App piece | Every field of a record, for Edit and for the + sheet. |
| `record-form` | 67 | record-page | Button | App piece | Where a record's changes go, and Delete. |
| `place-field` | 67 | record-fields, settings-page | Select | App piece | The location field and its place lookup. |
| `image-field` | 184 | panel-body, record-fields, settings-page | Button, Help | App piece | One picture a form asks for, with Upload. |
| `team-edit` | 154 | record-page | none | App piece | A team member's Edit, built from panel cards. |
| `record-page` | 378 | shell | Email | Already planned | A record's own screen. |
| `record-view` | 238 | record-page | List row, Avatar, Stack | Already planned | A record's Page tab. |

Its other files: `places.ts`. Each test follows its file.

## `lib/page/`

What a project's and a record's Page, Edit and Preview share.

| File | Lines | Used by | Closest library piece | Verdict | Note |
| --- | ---: | --- | --- | --- | --- |
| `page-view` | 243 | project-page, record-page | Tabs, Scroller | Already planned | The Page tab: a big picture or map, and the sheet under it. |
| `page-header` | 135 | record-page, settings-page, workspace-phone | Progress bar | Already planned | The top of every opened page. |
| `split` | 202 | page-view, shell | none | App piece | The sheet you drag up over a picture. No library piece; it could become one. |
| `back` | 37 | 5 files | Button | Library as is | Already the Button with four props. Each place can set them. |
| `more-menu` | 169 | 10 files | Menu | App piece | The one ⋮ menu. Ten places use it. |
| `save-cloud` | 29 | page-header, project-bar, record-page | Icon | App piece | The saving cloud. |

## `lib/panel/`

The panels on a project's Edit tab.

| File | Lines | Used by | Closest library piece | Verdict | Note |
| --- | ---: | --- | --- | --- | --- |
| `panel-list` | 74 | shell, workspace-phone | Button | App piece | The panels in report order. |
| `panel-item` | 169 | panel-list | Switch | App piece | One panel with its switch or lock. |
| `panel-card` | 203 | panel-item, team-edit | Accordion | Library, more general | The card a panel opens in. It slides open by itself, like the Accordion. |
| `progress-ring` | 59 | panel-card | Progress bar | Library, more general | A round progress bar. The library has only the straight one. |
| `percent` | 54 | page-header, panel-card, project-bar | none | App piece | A percent with its status under it. |
| `group` | 148 | 5 files | Accordion | Already planned | One photo group, day or stop. Decided on #430: it becomes the Accordion. |
| `panel-body` | 1895 | add-sheet, panel-item | Input, Select, Textarea, Menu | App piece | 1,895 lines: five kinds of panel in one file. |
| `item-box` | 295 | panel-body | none | App piece | The box that takes a pasted spreadsheet. |
| `item-table` | 275 | panel-body, report-preview | none (the library Table would change the printed report) | App piece | The Items table. |
| `log-import` | 270 | panel-body | Dialog, Switch, Textarea | App piece | Import a Time Log. |
| `variants/transport-legs` | 308 | panel-body | Select, Menu, Chip | App piece | The Transport panel as legs. Its folder name is a leftover. |

Its other files: `tally.ts`, `focus.ts`, `sortable.ts`, `stages.ts`, `legs.ts`, `introduction.ts`, `link.ts`, `spreadsheet.ts`, `log-import.ts`, `log-files.ts`. Each test follows its file.

## `lib/photo/`

Photos on an Edit tab: THE universal photo panel and its editor.

| File | Lines | Used by | Closest library piece | Verdict | Note |
| --- | ---: | --- | --- | --- | --- |
| `photo-panel` | 292 | panel-body, signature-edit | Menu | App piece | The photo panel, used by projects and signatures. |
| `photo-grid` | 109 | photo-panel | none | App piece | Its tiles in a grid you drag to sort. |
| `photo-tile` | 250 | photo-panel | Menu | App piece | One photo's tile. |
| `photo-add` | 43 | photo-panel | none | App piece | The Upload and Camera tiles over a file picker. |
| `photo-popup` | 1614 | photo-panel | Button, Menu | App piece | 1,614 lines: the photo editor. |
| `photo-selection` | 333 | shell | Selection bar, Dialog | App piece | Several photos selected. |
| `dots` | 23 | page-view, project-card | none | App piece | The dots under swiping photos. |

Its other files: `photos.ts`, `attachments.ts`, `shapes.ts`, `slides.svelte.ts`, `selection.svelte.ts`. Each test follows its file.

## `lib/report/`

The Preview tab: the report on its canvas, and its bars.

| File | Lines | Used by | Closest library piece | Verdict | Note |
| --- | ---: | --- | --- | --- | --- |
| `report-preview` | 2306 | settings-page, shell, workspace-phone | Avatar | App piece | 2,306 lines: every report page. |
| `stage-room` | 141 | report-preview | none | App piece | One page of a stage's photos. |
| `variants/cover-c` | 161 | report-preview | Avatar | App piece | The report cover. Its name is a leftover prototype letter. |
| `qr` | 33 | report-preview | none | App piece | The QR code. It prints; it could become a library piece. |
| `zoom-bar` | 181 | report-preview, signature-canvas | Button, Menu | App piece | The zoom bar. |
| `present-bar` | 99 | report-preview | Button | App piece | The presentation bar. |
| `page-strip` | 98 | report-preview | Tabs | App piece | The strip of small pages in a presentation. |

Its other files: `report-flow.ts`, `download.ts`, `viewport.svelte.ts`, `presentation.svelte.ts`. Each test follows its file.

## `lib/activity/`

The Activity Log and the bell.

| File | Lines | Used by | Closest library piece | Verdict | Note |
| --- | ---: | --- | --- | --- | --- |
| `activity-list` | 1026 | 5 files | Accordion, List row, Tabs, Avatar | App piece | 1,026 lines: the one list the Log and the bell share. |
| `activity-log` | 129 | account-page, activity-sheet | Button | App piece | The Log and how it loads. |
| `activity-sheet` | 55 | look | Dialog | App piece | View Activity of one thing. |
| `notifications` | 117 | shell | Scroller, Button | App piece | What the bell shows. |

Its other files: `bell.svelte.ts`. Each test follows its file.

## `lib/settings/`

Settings, and the Organization.

| File | Lines | Used by | Closest library piece | Verdict | Note |
| --- | ---: | --- | --- | --- | --- |
| `account-page` | 373 | shell | List row, Avatar, Chip | App piece | Settings: you, the organization, the app. |
| `settings-page` | 420 | shell | Input, Textarea | Already planned | The Organization's Page and Edit. |

## `lib/signature/`

A team member's Email Signature (lib/signature/ already exists).

| File | Lines | Used by | Closest library piece | Verdict | Note |
| --- | ---: | --- | --- | --- | --- |
| `signature-edit` | 314 | team-edit | Dialog, Input, Select | App piece | The signature's Edit sections. |
| `signature-canvas` | 216 | record-page | Button | App piece | The signature on the preview canvas. |

Its other files: `signature.svelte.ts`. Each test follows its file.

## `lib/map/`

The real map, used by the dashboard and every Page.

| File | Lines | Used by | Closest library piece | Verdict | Note |
| --- | ---: | --- | --- | --- | --- |
| `world-map` | 634 | page-view, shell | none (the Globe is 3D) | App piece | The MapLibre map. |

Its other files: `map.data.ts`, `map.utils.ts`. Each test follows its file.

## How this was found

A script read every import in `apps/app/src` to list who uses each file and which library pieces it already imports; each file's own opening comment and markup were read for what it does, and each library piece's props for what it can do. The earlier survey on #365 (2026-11-26) was checked against today's library: the Dialog, Avatar, Progress bar, Chip, Tabs, List row, Switch and Accordion it asked for now exist, and the app already uses them.
