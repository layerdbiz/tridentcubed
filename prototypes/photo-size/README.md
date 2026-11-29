# 1K and 2K photos in a sample report (#482)

PROTOTYPE. A test on the branch `prototype/482-1k-photos`, which never merges into `next`. The one change to the
app is `MAX_PICTURE_SIDE.photo` = 1024 in `apps/app/src/lib/files/files.schema.ts` (and the four tests that name
the size). Nothing here touches a database or the photo store: each run uses the app's in-process database and its
local files folder.

**Question.** Do photos kept at 1024 px on the long side (1K) print and show well enough to replace today's 2048 px
(2K)?

**Answer, measured 2026-11-29.** Not for big photos on paper. At 4 photos a page nobody can tell them apart. A photo
across a whole page prints at about 150 dots an inch at 1K, the floor #146 called "prints clean", and a photo that
fills a page drops to about 100, where small writing turns to mush. On a phone the grid looks the same, and an
opened photo or the project's cover is a little softer at 1K. A 1K photo takes about 40 % of the space of a 2K one.
Both PDFs came out at 16 MB, because the PDF maker squeezes only photos much bigger than their spot and puts every
other photo in uncompressed; with 1K every photo goes in uncompressed. Justin's pick is recorded on #482.

## Run it

From the repository root of each version (next for 2K, this branch for 1K), after `pnpm install`:

```sh
pnpm --filter app exec vp build
PUPPETEER_EXECUTABLE_PATH=<chrome> DEV_SUPER_ADMIN_EMAIL=dev@example.com pnpm --filter app exec vp preview --host
```

Then, from a folder outside the repository with these scripts:

```sh
python3 make_photos.py photos/                       # the three made-up camera-size photos (4032 x 3024)
# also copy in packages/ui/static/services/{draft,vessel-condition,cargo,terminal}-surveys.webp
# and packages/ui/static/images/skins/earth-blue-marble.jpg
BASE=http://localhost:<port> STATE=state.json LOG=<preview log> node login.cjs
LABEL=1K PHOTOS=photos BASE=... STATE=state.json node report.cjs      # prints PROJECT=<id>
PROJECT=<id> BASE=... STATE=state.json OUT=photo-test-1k.pdf node download.cjs
TAG=1k PROJECT=<id> BASE=... STATE=state.json node phone.cjs          # phone pictures
pdfimages -list photo-test-1k.pdf                                      # each photo's size and dots per inch
```

`report.cjs` makes one project with four photo stages: 1 a page showing the whole photo, 2 a page, 4 a page, and 1
a page filling it, all uploaded through the app's own Upload button. `download.cjs` presses the app's own Download.
`pair.py` puts the 2K and 1K pictures side by side.
