# Next app speed check

Ticket #439 "🔎 app: Check whether recent changes made the app slower", 2026-11-29.

## The question

Justin felt next.app get a little slower after the recent changes, maybe since the
screen width helper `mq` took over from measuring the window (#431 at
`v1.2.0-next.30`, #433 at `v1.2.0-next.31`). Is it slower, by how much, on which
screens, and why?

## The answer

**No. The screen width helper did not make the app slower**, and nothing else in
the last two days did either.

- next.29 (just before `mq`) against next.33 (today's `next`): every action is
  the same within the normal run-to-run wobble, and most came out a little
  faster. While you swipe or tap, `mq` does no work at all (counted below).
- dev.app's version (`v1.1.0`) against next.33: the same; the phone's bar taps
  are a little quicker on next.
- The colour swap (#436 "✨ app: Swap hand-typed colours for theme colours") had
  not landed on `next` when this was measured; its branch was not merged.

What can make next.app *feel* slower is how next.app is run, not its code:

1. **A sleeping server.** next.app has few visitors and gets a new version on
   every push (four between 02:56 and 05:03 UTC on 2026-11-29). The first page
   after a quiet spell or a new version took 1.6 s to start answering, against
   0.25 to 0.38 s once awake. dev.app gets a new version only when Justin moves
   `next` to `dev`, and the team's visits keep it awake more often.
2. **A fresh download after every new version.** The main app file (701 KB,
   228 KB compressed) changes with nearly every version, so the phone fetches
   and prepares it again. The service worker also stores the new version's
   files for offline use: 225 files, 11.9 MB per version. Most of that comes
   from the phone's own cache when it still holds them; only 14 of 261 built
   files changed between next.29 and next.33.

## How it was measured

- Built locally in a cloud container: `v1.2.0-next.29`, `v1.2.0-next.33`
  (`7fd283d`) and `v1.1.0`, each a production build served by `vp preview`,
  each with the app's own in-process database and the same made-up data (126
  customers, 16 sample projects). The team's data was never touched.
- The lag probe from #251 (swipe between lists, tap the phone bar, open a
  project, drag the Preview) on an iPhone 13 sized page with the processor
  slowed four times, plus cold page loads on a phone and a desktop, and desktop
  clicks through the sidebar's lists and into a project (processor slowed
  twice).
- Versions alternate round by round (A B, then B A) so the machine's drift hits
  both alike. 5 to 10 runs of each action per version; medians below.
- "Longest freeze" is the longest gap between two frames, in milliseconds: how
  long the screen stood still. The scripts and every run are in the project
  folder `439-speed-check/`.

## next.29 against next.33 (the `mq` change)

| Action (phone slowed 4x unless desktop) | next.29 | next.33 | Runs |
| --- | --- | --- | --- |
| Swipe Projects to Customers | 1,467 | 1,533 | 10 / 10 |
| Swipe Customers to Team | 617 | 625 | 10 / 10 |
| Swipe Team to Customers | 1,259 | 1,467 | 10 / 10 |
| Tap the bar: Customers | 1,492 | 1,517 | 10 / 10 |
| Tap the bar: Team | 625 | 667 | 10 / 10 |
| Tap the bar: Transport | 292 | 292 | 10 / 10 |
| Tap the bar: Facilities | 317 | 309 | 10 / 10 |
| Tap the bar: Projects | 375 | 409 | 10 / 10 |
| Open a project | 1,150 | 1,100 | 5 / 5 |
| Drag the Preview up | 167 | 133 | 5 / 5 |
| Phone load, until the list shows | 1,625 | 1,547 | 10 / 10 |
| Desktop load, until the list shows | 505 | 523 | 10 / 10 |
| Desktop: open Customers | 783 | 717 | 5 / 5 |
| Desktop: open a project | 517 | 517 | 5 / 5 |
| Desktop: window dragged narrow and back | 167 | 133 | 5 / 5 |

Only one row leans slower, Swipe Team to Customers, and it is not a real
change: the same Customers list drawn by the first swipe shows none, the
v1.1.0 comparison shows the same swipe going the other way (1,450 to 1,283), and
a rank test puts it at p = 0.06 among about ninety comparisons, where a few that
low turn up by chance. The desktop window drag is a little quicker after, as
expected: one shared listener now does what several did before.

### What `mq` does while you use the app

Counted in the page during three swipes and five bar taps: 0 window resize
events, 0 media queries asked, 0 storage writes, 0 changes to the page's root.
At load it asks 16 media queries and writes 4 attributes and 4 storage keys,
which takes microseconds. No style rule reads the attributes it writes
(`data-mq`, `data-orientation`). `mq` was not in next.29's app at all; it now
adds about 3 KB to the main file.

## v1.1.0 (dev.app) against next.33

The two days of work between them (88 commits) changed nothing measurable
either: phone load 1,706 to 1,629 ms, swipe Projects to Customers 1,550 to
1,533, tap Customers 1,617 to 1,533, tap Projects 450 to 367 (quicker, p =
0.02), open a project 1,083 to 983, desktop open a project 600 to 650 (not a
clear change, p = 0.12).

## No pieces left behind

Going through the five lists four times and cleaning memory after each pass,
the page keeps the same number of pieces (5,944 nodes) every pass, in all three
versions. Nothing builds up, so the app does not slow down the longer it stays
open.

## Dev server against the built app

Justin's local dev server is a different thing from next.app, which is a built
app. For today's `next`, the dev server loads the phone dashboard in about
2.2 s against 1.55 s built, and a desktop in about 0.96 s against 0.52 s. It
fetches 250 files and 8.9 MB of scripts (101 of them library files) where the
built app fetches 69 files and 2.6 MB. This is the library barrel cost found on
#430; it never reaches next.app or dev.app, whose builds drop the unused
library pieces. The planned barrel ticket (the app reads its own pieces from
`#lib`, a `sideEffects` field in `apps/app`) is what shrinks it.

## Where the time goes today

These were the same before `mq` and are the places a fix would be felt:

- **The Customers list**: about 1.5 s standing still at 4x slow-down when it is
  opened by a swipe or a tap, against 0.3 to 0.7 s for the other lists. All 126
  customers are drawn at once, and the hidden neighbour list for the swipe is
  drawn too (noted on #251 "✨ app: Fix lag on taps, swipes and Preview drags").
- **Opening a project**: about 1.1 s at 4x.
- **The map at load**: the phone dashboard fetches 2.5 MB of scripts, 1.6 MB of
  it the map. With the map refused, the list shows at the same moment, but the
  page is busy for 2.4 s instead of 3.5 s, so the first taps answer sooner.
- **PDF tools stay out of the dashboard**: they load only when a report needs
  them, as the "Load only what is used" rule asks.

## Choices for Justin

1. **Draw only the customers on screen** (and the neighbour list only when a
   swipe starts): the biggest felt change, about a second less standing still
   on Customers. Recommended: yes, as its own ticket, plan first.
2. **Start the map a moment after the list is drawn**: first taps after opening
   the app answer sooner; the map appears a moment later. Recommended: yes,
   with the "Load only what is used" ticket.
3. **Keep fewer files offline per version** (fonts, the PDF worker and the
   photo tools fetched when first used): less phone data after each new
   version, mostly on next.app. Recommended: no for now; decide it with the
   offline spec.
4. **Keep next.app's server awake**: a ping every few minutes costs server time
   for a one-person site. Recommended: no.
5. **Change `mq`**: nothing to gain. Recommended: no.
