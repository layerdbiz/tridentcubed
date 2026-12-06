// What's New (#363, #396, #399): every update the branch ever took, in batches, and what this device has not seen.
// Justin, 2026-11-26: nothing ever leaves it; it opens by itself when the app is opened on something new, and the
// moment a new version comes out while the app is open, the one way the app offers a new version (Justin, 2026-11-27:
// no "New version, tap to update" note); updates that land unseen build on each other; and only its button clears
// them, reloading onto the newest version when one is out (update.state.svelte.ts holds when, so a change being saved
// is never lost).
//
// "Seen" is the commit this device last pressed the button on: every change that landed after it is new. The history
// comes from the newest version (routes/api/history.json), so an open app learns what a newer one brought. With a
// newer version out, the X or a tap outside counts as the button (Justin, 2026-11-26: nobody ever stays on an old
// version, #401); with none, what is new stays new and it opens by itself again only for a further version. The
// profile menu opens it any time.
//
// It knows nothing of the browser: this build's commit, where the seen commit is kept and where the history is read
// are handed to it.
import { untrack } from 'svelte';
import { BUILD_COMMIT, HISTORY_PATH } from './releases.constants';
import { SHORT, toLanded, toNewSince, type HistoryType } from './history.utils';

/** Where the commit this device last pressed the button on is kept. */
export type SeenStoreType = {
	read: () => string | undefined;
	write: (commit: string) => void;
};

export type WhatsNewOptionsType = {
	/** The commit this build was made from; empty in a build that does not know it. */
	own: string;
	store: SeenStoreType;
	/** The newest version's history, or nothing when it cannot be read. */
	read: () => Promise<HistoryType | undefined>;
};

export class WhatsNewState {
	#options: WhatsNewOptionsType;
	// The newest version the window was closed on without the button.
	#closedOn = '';
	#isReading = false;

	history = $state.raw<HistoryType>();
	/** The history was asked for and could not be read. */
	hasFailed = $state(false);
	isOpen = $state(false);
	/** The section it opens at, by when its first change landed (`from`); '' for the newest. */
	openOn = $state('');
	/** The commit this device last pressed the button on. */
	seen = $state('');

	/** What landed since the last press. */
	fresh = $derived(this.history ? toNewSince(this.history, this.seen) : []);
	/** Where on the branch the last press was: a change that landed after it is new. */
	seenAt = $derived(this.history ? toLanded(this.history, this.seen) : -1);
	/** A version newer than the one running is out: the button reloads onto it. */
	isNewer = $derived.by(() => {
		const head = this.history?.head;
		const { own } = this.#options;
		return Boolean(head && own && head.slice(0, SHORT) !== own.slice(0, SHORT));
	});

	constructor(options: WhatsNewOptionsType) {
		this.#options = options;
	}

	/**
	 * On opening the app: opens on what came since the last press, if anything did, and on a newer version than the
	 * one opened, so the reload is offered even when everything was seen.
	 */
	async start() {
		const { own, store } = this.#options;
		this.seen = store.read() ?? '';
		await this.#read();
		const history = this.history;
		if (!history) return;
		// A first visit, or a press on a commit this branch does not hold: nothing counts as new until the next one.
		if (!this.seen || toLanded(history, this.seen) < 0) {
			this.#see(own || history.head);
			this.#openByItself(this.isNewer);
			return;
		}
		this.#openByItself(this.fresh.length > 0 || this.isNewer);
	}

	/**
	 * Asks for the newest history; opens on it when a new version brought something. Asked from
	 * an effect, it never makes the effect hang on the history: the answer would ask again, without end (#401).
	 */
	async check() {
		if (this.#isReading) return;
		const before = untrack(() => this.history?.head);
		await this.#read();
		const head = this.history?.head;
		if (!head || head === before) return;
		const isWorthOpening = this.fresh.length > 0 || this.isNewer;
		if (isWorthOpening && this.#closedOn !== head) this.#openByItself(true);
	}

	/** From the profile menu: the whole history, read again, at the newest. */
	openAll() {
		this.openAt('');
	}

	/**
	 * From a release tapped in the bell (Justin, 2026-11-28): the whole history, read again, at that section, open,
	 * even when it is not the newest. `from` is when its first change landed.
	 */
	openAt(from: string) {
		this.openOn = from;
		this.isOpen = true;
		void this.#read();
	}

	/** Closed without the button: what is new stays new. */
	close() {
		this.isOpen = false;
		this.#closedOn = this.history?.head ?? '';
	}

	/**
	 * The X, a tap outside or Escape. With a newer version out it counts as the button, and the window shuts while the
	 * reload follows: true then. With none, it is `close`.
	 */
	dismiss() {
		if (!this.isNewer) {
			this.close();
			return false;
		}
		this.acknowledge();
		this.isOpen = false;
		return true;
	}

	/** The button: everything up to the newest version is seen. True when that version still has to be loaded. */
	acknowledge() {
		const head = this.history?.head;
		if (head) this.#see(head);
		this.#closedOn = head ?? '';
		if (!this.isNewer) this.isOpen = false;
		return this.isNewer;
	}

	// Opening by itself, on what is new: at the newest, wherever a tap last opened it.
	#openByItself(isWorthOpening: boolean) {
		if (!isWorthOpening) return;
		this.openOn = '';
		this.isOpen = true;
	}

	#see(commit: string) {
		this.#options.store.write(commit);
		this.seen = commit;
	}

	async #read() {
		if (this.#isReading) return;
		this.#isReading = true;
		try {
			const history = await this.#options.read();
			if (history) this.history = history;
			this.hasFailed = !this.history;
		} finally {
			this.#isReading = false;
		}
	}
}

const SEEN = 'trident.whats-new.seen-commit';

// In the browser's storage, so per device. A private window or blocked storage starts again from the newest.
const browserStore: SeenStoreType = {
	read() {
		try {
			return localStorage.getItem(SEEN) ?? undefined;
		} catch {
			return undefined;
		}
	},
	write(commit) {
		try {
			localStorage.setItem(SEEN, commit);
		} catch {
			// Not kept.
		}
	}
};

// Without cookies: Vercel keeps an open app's requests on the version it started with (Skew Protection, by a
// cookie), and the history must come from the newest one. It is a file written at build time, open to anyone. Asked
// again (the bell, the profile menu), it is downloaded only when it changed (#572): the browser checks the copy it
// holds, and an unchanged one comes back with nothing to download.
async function readHistory(): Promise<HistoryType | undefined> {
	try {
		const answer = await fetch(HISTORY_PATH, { credentials: 'omit', cache: 'no-cache' });
		if (!answer.ok) return undefined;
		const history = (await answer.json()) as HistoryType;
		return history.head ? history : undefined;
	} catch {
		return undefined;
	}
}

/** The one What's New of the signed-in app. */
export const whatsNew = new WhatsNewState({
	own: BUILD_COMMIT,
	store: browserStore,
	read: readHistory
});
