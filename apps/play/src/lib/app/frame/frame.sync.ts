// Frames that move together (#584; Justin, 2026-12-02, "like Browser Sync"): with one page shown several times at
// once (light beside dark, or on every device), what is done in one frame is done in the others. A scroll moves
// each of them the same share of the way, so a long phone page and a short monitor page reach their ends together;
// a press, and what is typed or picked in a field, land on the same element in each, and so does the look an
// element takes under the pointer or while it is typed in. It is always on (Justin, 2026-12-02: "that should always
// be on"). An element is found again in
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

/** How long after a scroll is set from here its own scroll event is taken as an echo, in milliseconds. */
const ECHO = 160;

/** Every page that has joined, and the group it moves with. */
const pages = new Map<Document, string>();
/** What was scrolled from here, and when: its own event is not passed on again. */
const echoes = new WeakMap<object, number>();

/**
 * A page cannot be told that the pointer is over one of its elements, or that one is being typed in: only the
 * browser sets `:hover` and `:focus`. So each of a page's style rules that names one is made to answer to a mark as
 * well (`:hover` becomes `:is(:hover, [mark])`), and the mark is what the other frames are given. The rule itself is
 * changed, not copied: a copy of a rule that says "while not in use" would hold in the very frame that is in use,
 * and the label of a field typed in would drop back (Justin, 2026-12-02). The marks, by what they stand for.
 */
const MARKS = {
	hover: 'data-play-hover',
	focus: 'data-play-focus',
	seen: 'data-play-seen',
	within: 'data-play-within'
};
const STATE = /(?<!\\):(hover|focus-visible|focus-within|focus)(?![-\w])/g;
const STATE_MARKS: Record<string, string> = {
	hover: MARKS.hover,
	focus: MARKS.focus,
	'focus-visible': MARKS.seen,
	'focus-within': MARKS.within
};

/** A rule's selector, answering to the marks as well as to `:hover` and `:focus`; null when it names neither. */
export function toMarkedSelector(selector: string): string | null {
	if (selector.includes('data-play-')) return null;
	const marked = selector.replace(
		STATE,
		(state, name: string) => `:is(${state}, [${STATE_MARKS[name]}])`
	);
	return marked === selector ? null : marked;
}

type RulesType = { cssRules: CSSRuleList };
/** The style sheets whose rules answer to the marks. */
const copied = new WeakSet<object>();
/** What is marked in each page now. */
const marked = new WeakMap<Document, { hover: Element[]; focus: Element[] }>();

/** Makes every style sheet of the page answer to the marks, once; one loaded later is done the next time. */
function copyStates(doc: Document) {
	for (const sheet of doc.styleSheets) {
		if (copied.has(sheet)) continue;
		copied.add(sheet);
		try {
			markRules(sheet);
		} catch {
			// A sheet from another site cannot be read: its looks are left as they are.
		}
	}
}

function markRules(parent: RulesType) {
	for (const rule of parent.cssRules) {
		if ('selectorText' in rule) {
			const selector = toMarkedSelector(String(rule.selectorText));
			try {
				if (selector) rule.selectorText = selector;
			} catch {
				// A selector this browser will not take is left as it was.
			}
		}
		// A rule inside another, or inside a media query.
		if ('cssRules' in rule && rule.cssRules) markRules(rule as unknown as RulesType);
	}
}

/** Marks the element under the pointer, or the one typed in, and what holds it; `null` takes the marks away. */
function mark(doc: Document, kind: 'hover' | 'focus', element: Element | null, isSeen = false) {
	const now = marked.get(doc) ?? { hover: [], focus: [] };
	marked.set(doc, now);
	for (const each of now[kind]) {
		if (kind === 'hover') each.removeAttribute(MARKS.hover);
		else {
			each.removeAttribute(MARKS.focus);
			each.removeAttribute(MARKS.seen);
			each.removeAttribute(MARKS.within);
		}
	}
	now[kind] = [];
	if (!element) return;

	copyStates(doc);
	if (kind === 'focus') element.setAttribute(MARKS.focus, '');
	// The ring a browser draws only for a focus the keyboard gave, or a field's.
	if (kind === 'focus' && isSeen) element.setAttribute(MARKS.seen, '');
	for (let each: Element | null = element; each; each = each.parentElement) {
		each.setAttribute(kind === 'hover' ? MARKS.hover : MARKS.within, '');
		now[kind].push(each);
	}
}

/**
 * The element a press is passed on to: the one pressed, or the nearest that holds it and can be pressed. An icon
 * drawn in SVG cannot be pressed from a script, so a press on a button's icon is passed on to the button (Justin,
 * 2026-12-05: presses on icons stayed in the one frame).
 */
export function toPressable(element: Element | null): HTMLElement | null {
	let at = element;
	while (at && !('click' in at && typeof at.click === 'function')) at = at.parentElement;
	return at as HTMLElement | null;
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
		if (!event.isTrusted) return;
		const place = toPlace(event.target);
		if (!place?.length) return;
		for (const other of others()) {
			const to = toPressable(fromPlace(other, place));
			to?.click();
		}
	}

	function onInput(event: Event) {
		if (!event.isTrusted) return;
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

	/** The look under the pointer, and the look of the field typed in, shown on the same element elsewhere. */
	function onState(kind: 'hover' | 'focus', target: EventTarget | null) {
		const place = target ? toPlace(target) : null;
		let isSeen = false;
		try {
			isSeen =
				kind === 'focus' &&
				target instanceof doc.defaultView!.Element &&
				target.matches(':focus-visible');
		} catch {
			// An older browser without :focus-visible: no ring is passed on.
		}
		// This frame's own rules answer to the marks too, so they read the same in it as in the others.
		copyStates(doc);
		for (const other of others())
			mark(other, kind, place?.length ? fromPlace(other, place) : null, isSeen);
	}
	const onOver = (event: Event) => event.isTrusted && onState('hover', event.target);
	const onLeave = () => onState('hover', null);
	const onFocus = (event: Event) => onState('focus', event.target);
	const onBlur = () => onState('focus', null);

	pages.set(doc, group);
	doc.addEventListener('mouseover', onOver, true);
	doc.documentElement.addEventListener('mouseleave', onLeave);
	doc.addEventListener('focusin', onFocus, true);
	doc.addEventListener('focusout', onBlur, true);
	doc.addEventListener('scroll', onScroll, { capture: true, passive: true });
	doc.addEventListener('click', onClick, true);
	doc.addEventListener('input', onInput, true);
	doc.addEventListener('change', onInput, true);

	return () => {
		pages.delete(doc);
		doc.removeEventListener('mouseover', onOver, true);
		doc.documentElement.removeEventListener('mouseleave', onLeave);
		doc.removeEventListener('focusin', onFocus, true);
		doc.removeEventListener('focusout', onBlur, true);
		doc.removeEventListener('scroll', onScroll, true);
		doc.removeEventListener('click', onClick, true);
		doc.removeEventListener('input', onInput, true);
		doc.removeEventListener('change', onInput, true);
	};
}
