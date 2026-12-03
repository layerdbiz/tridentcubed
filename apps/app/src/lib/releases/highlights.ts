// Each release on dev told in its own words (Justin, 2026-11-28): next.app lists every commit's What's New line, which
// is what he wants as the developer, but people on dev.app want "what the feature is, what it can do": each feature
// under a short bold title with a few highlights under it, then the fixes the same way. dev.app's What's New and the
// release's notes on GitHub show these in place of the lines (history.utils.ts), and next.app's Release notes show the
// next one at their top, as Coming to dev, so it is read there first.
//
// They are plain and they are kept up: every change people on dev.app will notice rewrites the coming version here, in
// the same pull request as its What's New lines, so it reads as the features are now. How to write them is
// apps/app/AGENTS.md's "A dev release is told in its highlights"; highlights.test.ts holds their shape. A release on dev
// is not made without them: dev's build and the release workflow stop and say so.

/** A feature or a fix as a release tells it: a short title and its highlights, each a short sentence. */
export type HighlightType = { title: string; points: string[] };

/** What a release on dev brings, as people on dev.app read it. */
export type HighlightsType = { features: HighlightType[]; fixes: HighlightType[] };

/** Each release's highlights, by its version. */
export const HIGHLIGHTS: Record<string, HighlightsType> = {
	// The first release: what the app does, each feature once; everything worked as expected, so no fixes.
	'1.0.0': {
		features: [
			{
				title: 'Easy sign-in',
				points: [
					'Sign in with Google, or with a code sent to your email.',
					"Add the app to your phone's home screen, and it opens like any other app.",
					'Everything you change is saved right away for the whole team.'
				]
			},
			{
				title: 'Projects, customers and team',
				points: [
					'Projects, customers, team members, transport and facilities each have their own page.',
					'See them on a map, in a list, as cards or on a board.',
					"A project's status changes by itself as the work moves along."
				]
			},
			{
				title: 'Project reports',
				points: [
					'Each project builds its report as you fill it in: the cover, time log, work stages, photos and item list.',
					'Paste in a time log instead of typing it.',
					'Download the report as a PDF, or show it one page at a time.'
				]
			},
			{
				title: 'Photos and files',
				points: [
					'Add photos, videos, PDFs and other files to a project.',
					'Sort photos into groups, and drag them where you want them.',
					'Crop, turn or straighten a photo, and write a note under it.'
				]
			},
			{
				title: 'Built-in help',
				points: [
					'Tap the ? next to a box to see what goes in it.',
					'Tap a percent to see which boxes are still empty.'
				]
			},
			{
				title: 'Search and pins',
				points: [
					'Search for anything from the menu.',
					'Pin the things you use most to the menu.',
					"See what you opened last, and who's online right now."
				]
			},
			{
				title: 'Notifications',
				points: [
					"The bell tells you when someone changes a project you're on, or adds you to one.",
					'The Activity Log shows who did what, and when.',
					"What's New shows what each update brings."
				]
			},
			{
				title: 'Settings',
				points: [
					'Settings holds your profile, your notifications and the company details.',
					'Copy your email signature from there into Outlook.'
				]
			}
		],
		fixes: []
	},
	'1.1.0': {
		features: [
			{
				title: "What's New pops up",
				points: ["When the app updates, What's New opens by itself and shows what changed."]
			}
		],
		fixes: []
	},
	'1.2.0': {
		features: [
			{
				title: 'Email signatures in the app',
				points: [
					'Your email signature now lives on your Team page. Check how it looks, then copy it into Outlook.',
					'Pick your photo, banner and link, and add group emails like Operations or Engineering.',
					'Team members: please set up your signature here soon. The old Google Sheet is going away.'
				]
			},
			{
				title: 'Team member pages',
				points: [
					'Team member pages work like project pages, with Page, Edit and Preview.',
					'The top of the page shows how complete a profile is.'
				]
			},
			{
				title: 'Activity Log for everyone',
				points: [
					"Everyone can open the Activity Log in Settings, for the projects they're on. Its buttons stay at the top as you scroll.",
					'Tap ⋮ and then View Activity on anything to see its history. On a phone it fills the screen.',
					"Turn on Group to see each person's changes in a project as panels of up to 50. Show Older adds more panels."
				]
			},
			{
				title: 'Cleaner notifications',
				points: [
					'Group your notifications by person.',
					"A day's app updates show as one line. Tap it to see what changed.",
					'On a computer, notifications open in a wider panel.'
				]
			},
			{
				title: 'Better photo editor',
				points: [
					'Turn, flip and crop are easier to find, and arrows take you to the next photo.',
					'Pinch a photo with two fingers to zoom in, and slide it to pick what shows. On a computer, use the mouse wheel.',
					'Flip through the pages of a PDF right in the editor, and photos you have changed show a small mark.'
				]
			},
			{
				title: 'Photo pages that fit',
				points: [
					'Photo pages in a report can be wide or tall.',
					'Or pick Auto, and the app turns each page so less of each photo is cut off.'
				]
			},
			{
				title: 'A faster app',
				points: [
					'The app shows a loading screen the moment it opens, then the whole first screen at once, map and photos included.',
					'Lists and the Activity Log open, swipe and scroll faster, most of all on a phone. Projects fills in every count at once.',
					'Pictures load faster and only as you scroll to them. A photo you have seen stays on your phone until you log out.'
				]
			},
			{
				title: 'Lighter photos and PDFs',
				points: [
					'New photos are saved at a smaller size, so they take less than half the space.',
					'Report PDFs come out much smaller, so they are easier to email.'
				]
			},
			{
				title: 'Links for lists and projects',
				points: [
					'Each list has its own web address, like /customers. Reload the page or share the link, and that list opens.',
					"Each project's Page, Edit and Preview have their own address too, so a reload stays on the same tab.",
					'The Back button takes you to the screen before, not through every list you swiped past.'
				]
			},
			{
				title: 'Help on every box',
				points: ['Every box you type in now has a ? that tells you what goes in it.']
			},
			{
				title: 'Whole map on the dashboard',
				points: [
					'Pull the list panel all the way down to see the whole map. The lists fade away until you pull it back up.',
					'The map moves with the list panel as you drag it.',
					'The map credit folds into a small i button after a few seconds. Tap it to read it again.'
				]
			},
			{
				title: 'Edit panels slide into view',
				points: [
					'Opening a panel in Edit slides it smoothly to the top, so you start at its title.'
				]
			},
			{
				title: "Smoother What's New",
				points: [
					"What's New shows each update as a short list of features, like this one, counted with icons at the top.",
					'Each section opens by itself as you scroll to it. Turn off Auto Open at the top to open them with a tap.'
				]
			}
		],
		fixes: [
			{
				title: 'PDF pages in reports',
				points: ['A PDF page you crop or turn now shows in the report, not a blank space.']
			},
			{
				title: 'Photo editor buttons',
				points: ['Crop, Text and Reset stay in the same place.']
			},
			{
				title: 'Cropped photos fill their spots',
				points: [
					'With Fill picked, a photo cropped with Free or kept at Original now fills its spot, so the page looks even.',
					'The middle of your crop stays in view.'
				]
			},
			{
				title: 'Smooth map on the dashboard',
				points: ['The map no longer blinks and reloads while you drag the list panel up or down.']
			},
			{
				title: 'Smooth swipe between lists',
				points: [
					'Swiping to the next list no longer stops for a moment. The list glides as soon as you let go, and the map follows.'
				]
			},
			{
				title: 'Places in every country',
				points: [
					'Every place shows its city, state and country, like "Houston, TX, USA" or "Altamira, TAM, Mexico".',
					'Projects at ports outside the US no longer say "No location yet".'
				]
			}
		]
	},
	'1.3.0': {
		features: [
			{
				title: 'Signatures that update themselves',
				points: [
					'Change your signature photo or banner in the app, and emails you already sent show the new one.',
					'A tap on your banner always opens the link of the banner showing now.',
					'We will tell you when to copy your signature into Outlook one last time. After that, you never paste it again.'
				]
			},
			{
				title: 'One company banner',
				points: [
					'Admins: set one banner and its link for the whole company, under Campaigns in any signature’s Banners.',
					'Every signature with no banner of its own shows it, in emails already sent too.',
					'Want your own? Pick it as your Banner. Pick Company banner to go back.'
				]
			},
			{
				title: 'Banner campaigns',
				points: [
					'Admins: put a banner on everyone’s signature for set days, like Christmas, once or every year. Add one under Campaigns in any signature’s Banners.',
					'Cover everyone and untick anyone to leave them out, or pick only a few, like the crew going to a trade show.',
					'While a campaign covers your signature, a note in your Banners and Preview names it and its last day. Your usual banner comes back after.'
				]
			},
			{
				title: 'A banner library',
				points: [
					'Admins: add banners to the app under Banner library in any signature’s Banners. Pick a folder, a name, a date and a link.',
					'The app names each file for you, so banners sort by the day of their event.',
					'Pick a library banner as your Banner and its link comes with it. The Google Drive banners are still there too.'
				]
			},
			{
				title: 'Smaller updates',
				points: [
					'After an update, the app downloads only what changed, so updates are quicker and use less phone data.',
					'A PDF downloads once, the first time you open it, and then stays on your phone until you log out.'
				]
			},
			{
				title: 'Simpler Popout',
				points: [
					'Popout is now a switch under the picture in the photo editor, beside All Pages, which sets every page of a PDF.',
					'Everything popped out in a group prints together on the pages right after it, laid out by the group’s Per page.',
					'PDF pages in the report sit on a wide grey border, so they stand out from the white page.'
				]
			},
			{
				title: 'Cleaner photo tiles',
				points: [
					'Photo tiles show small white icons only: a mark when a photo is cropped or popped out, and a PDF’s page count.',
					'The three dots on each tile are smaller too, so more of the photo shows.'
				]
			},
			{
				title: 'Photos on a map',
				points: [
					'Tap the i in the photo editor to see the photo on a map where it was taken, plus when and what took it.',
					'Metadata shows every detail of the file as it arrived beside how the app keeps it, with a button to copy them all.',
					'No map data? Tap Place, move the map to the spot and tap Set Place. Tick other photos to put them there too.'
				]
			},
			{
				title: 'Layout in the photo editor',
				points: [
					'The photo editor’s new Layout button shows the report page the photo lands on, with the photo outlined.',
					'Change Per page, Fill or Fit and the direction right there. The whole group changes at once, with no Save needed.'
				]
			},
			{
				title: 'Photo dates on the report',
				points: [
					'Each photo on the report shows the day it was taken, with a calendar icon, just above its description.',
					'The date prints in the PDF too, and shows over the description while you type it in the photo editor.'
				]
			},
			{
				title: 'Lists fly past',
				points: [
					'Tap a list far away, like Facilities while on Projects, and the lists in between slide past on the way.',
					'Swipe to the next list and it slides in already filled in.'
				]
			}
		],
		fixes: [
			{
				title: 'No accidental crops',
				points: [
					'Touching a crop corner in the photo editor without dragging it no longer trims the photo by a hair.',
					'Resting two fingers on a photo without pinching it no longer zooms or trims it either.'
				]
			},
			{
				title: 'Right version on sign-in',
				points: [
					'The sign-in page shows the version of the app you are on, the same one as in Settings.'
				]
			}
		]
	}
};
