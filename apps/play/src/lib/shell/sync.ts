// Frames that move together (#584; Justin, 2026-12-02, "like Browser Sync"): with one page shown several times at
// once (light beside dark, or on every device), what is done in one frame is done in the others. A scroll moves
// each of them the same share of the way, so a long phone page and a short monitor page reach their ends together;
// a press, and what is typed or picked in a field, land on the same element in each. An element is found again in
// another frame by its place in the page: which child of which child, down from the body. A frame whose page is
// built differently (another version) is left as it is where the place does not exist. Pages join in groups: the
// frames of the board are one, and on a page that shows every component at once, each component's own small frames
// (one in each of the board's frames) are another, named by the component.

/** An element's place in its page: which child it is at each level, down from the body. Empty is the page itself. */
export type SpotType = number[];

export function toPlace(target: EventTarget | null): SpotType | null {
	if (!target || !('nodeType' in target)) return null;
	const node = target as Node;
	// The page itself scrolls: the document, its <html> or its <body>.
	if (node.nodeType === 9) return [];
	let element = (node.nodeType === 1 ? node : node.parentElement) as Element | null;
	if (!element) return null;
	const body = element.ownerDocument.body;
	if (element === body || element === element.ownerDocument.documentElement) return [];

	const place: SpotType = [];
	while (element && element !== body) {
		const parent: Element | null = element.parentElement;
		if (!parent) return null;
		place.unshift(Array.prototype.indexOf.call(parent.children, element));
		element = parent;
	}
	return place;
}

export function fromPlace(doc: Document, place: SpotType): Element | null {
	let element: Element | null = doc.body;
	for (const index of place) {
		element = element?.children[index] ?? null;
		if (!element) return null;
	}
	return element;
}

/** How far along a scroll is, as a share of the whole way: 0 at the start, 1 at the end. */
export function toShare(at: number, whole: number, seen: number): number {
	const way = whole - seen;
	return way > 0 ? Math.min(1, Math.max(0, at / way)) : 0;
}

const KEEP_KEY = 'play:v4:sync';
/** How long after a scroll is set from here its own scroll event is taken as an echo, in milliseconds. */
const ECHO = 160;

/** Every page that has joined, and the group it moves with. */
const pages = new Map<Document, string>();
/** What was scrolled from here, and when: its own event is not passed on again. */
const echoes = new WeakMap<object, number>();
let isOn = readOn();

export function isSyncOn(): boolean {
	return isOn;
}

export function setSync(next: boolean) {
	isOn = next;
	try {
		localStorage.setItem(KEEP_KEY, next ? 'on' : 'off');
	} catch {
		// A private window keeps nothing; the choice still holds for this visit.
	}
}

function readOn(): boolean {
	try {
		return localStorage.getItem(KEEP_KEY) !== 'off';
	} catch {
		return true;
	}
}

/** A frame's page joins the others of its group. Returns what takes it out again. */
export function joinSync(doc: Document, group = ''): () => void {
	function others(): Document[] {
		const found: Document[] = [];
		for (const [each, its] of pages) {
			// A page whose frame is gone is forgotten.
			if (!each.defaultView) pages.delete(each);
			else if (each !== doc && its === group) found.push(each);
		}
		return found;
	}

	function onScroll(event: Event) {
		if (!isOn) return;
		const place = toPlace(event.target);
		if (!place) return;
		const from = place.length ? fromPlace(doc, place) : doc.scrollingElement;
		if (!from) return;
		if (performance.now() - (echoes.get(from) ?? -ECHO) < ECHO) return;

		const down = toShare(from.scrollTop, from.scrollHeight, from.clientHeight);
		const across = toShare(from.scrollLeft, from.scrollWidth, from.clientWidth);
		for (const other of others()) {
			const to = place.length ? fromPlace(other, place) : other.scrollingElement;
			if (!to) continue;
			echoes.set(to, performance.now());
			// At once: a page that scrolls smoothly would otherwise trail behind, and start again at every step.
			to.scrollTo({
				top: down * (to.scrollHeight - to.clientHeight),
				left: across * (to.scrollWidth - to.clientWidth),
				behavior: 'instant'
			});
		}
	}

	function onClick(event: Event) {
		// Only a person's own press is passed on; the presses made here are not, so nothing goes round in a circle.
		if (!isOn || !event.isTrusted) return;
		const place = toPlace(event.target);
		if (!place?.length) return;
		for (const other of others()) {
			const to = fromPlace(other, place);
			if (to && 'click' in to) (to as HTMLElement).click();
		}
	}

	function onInput(event: Event) {
		if (!isOn || !event.isTrusted) return;
		const from = event.target as HTMLInputElement | null;
		const place = toPlace(from);
		if (!from || !place?.length || !('value' in from)) return;
		for (const other of others()) {
			const to = fromPlace(other, place) as HTMLInputElement | null;
			if (!to || !('value' in to)) continue;
			// A tick box or a radio was already turned by the press that was passed on.
			if (from.type === 'checkbox' || from.type === 'radio') continue;
			if (to.value === from.value) continue;
			to.value = from.value;
			to.dispatchEvent(new Event(event.type, { bubbles: true }));
		}
	}

	pages.set(doc, group);
	doc.addEventListener('scroll', onScroll, { capture: true, passive: true });
	doc.addEventListener('click', onClick, true);
	doc.addEventListener('input', onInput, true);
	doc.addEventListener('change', onInput, true);

	return () => {
		pages.delete(doc);
		doc.removeEventListener('scroll', onScroll, true);
		doc.removeEventListener('click', onClick, true);
		doc.removeEventListener('input', onInput, true);
		doc.removeEventListener('change', onInput, true);
	};
}
