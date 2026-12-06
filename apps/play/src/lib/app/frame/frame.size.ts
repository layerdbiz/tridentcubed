// Measuring the thing inside a frame on the screens (#643; Justin, 2026-12-05). Whether it is a page or a component
// is found by itself, never by a mark in a file: what it draws is measured at the device's width and again a little
// wider. A page follows the frame (its right edge moves, or it is centred and moves half the way); a component keeps
// its own width. The frame is set to each width and put back before the browser paints, so nothing flickers. Only a
// frame on play's own address can be measured; a page on another site keeps the device's size.
//
// Full is the page's whole height, measured with the frame at the device's height so it never grows on itself. A page
// that scrolls as a whole is as tall as it scrolls; one built on a screen's height (`100vh`, `100svh`, `100dvh`)
// would stretch with a frame grown that tall, so in Full those heights are written as the device's height in pixels
// (`fixHeights`), in the page's style rules and in its elements' own styles, and put back otherwise. An app's shell
// that never scrolls as a whole, only inside (a bar over a list that scrolls), grows by what its longest scroller
// hides instead, and keeps its screen heights so the shell grows with the frame. In Full the page's script is told
// its window is the device's height too (`fixWindowHeight`), so what it sizes to the window stays a screen tall.
import {
	toPageSize,
	type FoundType,
	type HeightType,
	type PageSizeType,
	type WidthType
} from '../screens/screens.size';
import type { SizeType } from '../screens/screens.viewport';

/** The size a frame's thing is drawn at, and whether it is an app's shell that scrolls only inside. */
export type MeasuredType = PageSizeType & { isShell: boolean };

/** How far right, how far left and how far down anything is drawn, in the page's own pixels. */
export type ExtentType = { left: number; right: number; bottom: number };

/** How much wider than the device the second measure is. */
const PROBE = 240;
/** Elements that draw something of their own, whatever their style. */
const REPLACED = new Set([
	'img',
	'svg',
	'video',
	'canvas',
	'iframe',
	'input',
	'textarea',
	'select',
	'button',
	'object',
	'embed',
	'hr',
	'meter',
	'progress'
]);
/** A screen height: `100vh`, `50dvh`, `.5svh`. */
const SCREEN_HEIGHT = /(-?(?:\d+\.?\d*|\.\d+))[sdl]?vh\b/g;

/**
 * A page or a component, from what it drew at two widths. Anything wider than the frame counts only as far as the
 * frame, so a page with a wide table in it still follows its frame.
 */
export function toFoundKind(
	at: ExtentType | null,
	wider: ExtentType | null,
	widths: [number, number]
): FoundType | null {
	if (!at || !wider) return null;
	const moved = Math.max(
		Math.abs(Math.min(wider.right, widths[1]) - Math.min(at.right, widths[0])),
		Math.abs(wider.left - at.left)
	);
	return moved >= (widths[1] - widths[0]) / 4 ? 'page' : 'component';
}

/** A style value with its screen heights written as `height` pixels. */
export function toFixedHeight(value: string, height: number): string {
	return value.replace(
		SCREEN_HEIGHT,
		(_, amount: string) => `${Number(((Number(amount) * height) / 100).toFixed(2))}px`
	);
}

/**
 * The size the thing in `iframe` is drawn at on a device whose page is `device`, with the width and height the
 * Controls ask for; null when the frame cannot be reached (another site) or holds no page yet.
 */
export function measureFrame(
	iframe: HTMLIFrameElement,
	device: SizeType,
	width: WidthType,
	height: HeightType
): MeasuredType | null {
	const doc = toDocument(iframe);
	const win = doc?.defaultView;
	if (!doc?.body || !win) return null;

	const was = { width: iframe.style.width, height: iframe.style.height };
	const scrolled = { x: win.scrollX, y: win.scrollY };
	const hold = (across: number) => {
		iframe.style.width = `${across}px`;
		iframe.style.height = `${device.height}px`;
	};
	try {
		hold(device.width);
		const at = toExtent(doc);
		hold(device.width + PROBE);
		const wider = toExtent(doc);
		let isShell = false;
		const size = toPageSize(device, width, height, {
			found: toFoundKind(at, wider, [device.width, device.width + PROBE]),
			right: at?.right ?? 0,
			measure: (across) => {
				hold(across);
				const whole = (doc.scrollingElement ?? doc.documentElement).scrollHeight;
				isShell = whole <= device.height + 1;
				const full = isShell ? device.height + toHidden(doc) : whole;
				return { bottom: toExtent(doc)?.bottom ?? 0, full };
			}
		});
		return { ...size, isShell };
	} finally {
		iframe.style.width = was.width;
		iframe.style.height = was.height;
		if (win.scrollX !== scrolled.x || win.scrollY !== scrolled.y)
			win.scrollTo(scrolled.x, scrolled.y);
	}
}

/**
 * How far anything is drawn: text, pictures and controls, and boxes with an edge, a shadow or a fill. A fill that
 * covers the whole frame is the page's background and does not count, so a component on a coloured page is still
 * measured by itself.
 */
function toExtent(doc: Document): ExtentType | null {
	const win = doc.defaultView;
	if (!win || !doc.body) return null;
	const room = { width: doc.documentElement.clientWidth, height: doc.documentElement.clientHeight };
	const extent = { left: Infinity, right: -Infinity, bottom: -Infinity };
	const add = (rect: DOMRect) => {
		if (rect.width < 1 || rect.height < 1) return;
		extent.left = Math.min(extent.left, rect.left + win.scrollX);
		extent.right = Math.max(extent.right, rect.right + win.scrollX);
		extent.bottom = Math.max(extent.bottom, rect.bottom + win.scrollY);
	};

	for (const element of doc.body.querySelectorAll('*')) {
		if (!isShown(element)) continue;
		const rect = element.getBoundingClientRect();
		if (REPLACED.has(element.localName)) add(rect);
		else if (isDrawn(win.getComputedStyle(element), rect, room)) add(rect);
	}

	const walker = doc.createTreeWalker(doc.body, 4);
	const range = doc.createRange();
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		if (!/\S/.test(node.nodeValue ?? '') || !node.parentElement || !isShown(node.parentElement))
			continue;
		range.selectNodeContents(node);
		add(range.getBoundingClientRect());
	}

	return extent.right > -Infinity ? extent : null;
}

/** How much the longest scroller inside the page hides below its fold. */
function toHidden(doc: Document): number {
	const win = doc.defaultView;
	if (!win || !doc.body) return 0;
	let hidden = 0;
	for (const element of doc.body.querySelectorAll('*')) {
		const more = element.scrollHeight - element.clientHeight;
		if (more <= 1 || !isShown(element)) continue;
		const overflow = win.getComputedStyle(element).overflowY;
		if (overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay')
			hidden = Math.max(hidden, more);
	}
	return hidden;
}

function isShown(element: Element): boolean {
	if ('checkVisibility' in element)
		return element.checkVisibility({ visibilityProperty: true } as CheckVisibilityOptions);
	return (element as Element).getClientRects().length > 0;
}

function isDrawn(style: CSSStyleDeclaration, rect: DOMRect, room: SizeType): boolean {
	const hasEdge =
		style.boxShadow !== 'none' ||
		[
			style.borderTopWidth,
			style.borderRightWidth,
			style.borderBottomWidth,
			style.borderLeftWidth
		].some((each) => parseFloat(each) > 0);
	if (hasEdge) return true;
	const hasFill = style.backgroundImage !== 'none' || !isClear(style.backgroundColor);
	const isBackground = rect.width >= room.width - 1 && rect.height >= room.height - 1;
	return hasFill && !isBackground;
}

function isClear(color: string): boolean {
	return color === 'transparent' || /[,/]\s*0\)$/.test(color);
}

/** Each style's screen heights as they were written, so they can be fixed again for another height or put back. */
const written = new WeakMap<
	CSSStyleDeclaration,
	Map<string, { value: string; priority: string }>
>();
/** The sheets already fixed, with how many rules each had and the height they were fixed for. */
const sheets = new WeakMap<CSSStyleSheet, string>();

/**
 * Writes the page's screen heights as `height` pixels, in its style rules and its elements' own styles, so a page
 * shown at its whole height does not stretch; null puts them back as they were written.
 */
export function fixHeights(iframe: HTMLIFrameElement, height: number | null) {
	const doc = toDocument(iframe);
	if (!doc) return;
	for (const sheet of doc.styleSheets) {
		try {
			const mark = `${sheet.cssRules.length}:${height}`;
			if (sheets.get(sheet) === mark) continue;
			sheets.set(sheet, mark);
			fixRules(sheet.cssRules, height);
		} catch {
			// A sheet from another site cannot be read; it is left as it is.
		}
	}
	for (const element of doc.querySelectorAll<HTMLElement>('[style*="vh"]'))
		fixStyle(element.style, height, true);
	if (doc.defaultView) fixWindowHeight(doc.defaultView, height);
}

/** The window height each frame's page was given, and how its own `innerHeight` was before play changed it. */
const windows = new WeakMap<Window, { height: number; was: PropertyDescriptor | undefined }>();

/**
 * Tells the page's script its window is `height` tall, not the frame's whole height; null puts it back. A script that
 * sizes a drawing to the window (a 3D globe sized to `innerHeight`) made it the page's whole height in Full, 20,000
 * pixels and more, more than a phone's graphics can hold, and the screens glitched (Justin, 2026-12-05). The page is
 * told its window changed size, so it draws again at the new height.
 */
export function fixWindowHeight(win: Window, height: number | null) {
	const kept = windows.get(win);
	if ((kept?.height ?? null) === height) return;
	try {
		if (height === null) {
			if (kept?.was) Object.defineProperty(win, 'innerHeight', kept.was);
			else delete (win as { innerHeight?: number }).innerHeight;
			windows.delete(win);
		} else {
			const was = kept ? kept.was : Object.getOwnPropertyDescriptor(win, 'innerHeight');
			Object.defineProperty(win, 'innerHeight', { configurable: true, get: () => height });
			windows.set(win, { height, was });
		}
		win.dispatchEvent(new (win as Window & typeof globalThis).Event('resize'));
	} catch {
		// A window that will not let its height be changed keeps its own.
	}
}

function fixRules(rules: CSSRuleList, height: number | null) {
	for (const rule of rules) {
		// Read as a plain object: a rule of the frame's page is made in the frame's own window, so `instanceof`
		// against play's window is never true, and no screen height in a sheet was ever fixed (Justin, 2026-12-05).
		if ('style' in rule && typeof rule.style === 'object' && rule.style)
			fixStyle(rule.style as CSSStyleDeclaration, height, false);
		if ('cssRules' in rule && rule.cssRules) fixRules(rule.cssRules as CSSRuleList, height);
	}
}

/** One style's screen heights; an element's own style is read again each time, since the page may have set it. */
function fixStyle(style: CSSStyleDeclaration, height: number | null, isOwn: boolean) {
	let found = written.get(style);
	if (!found || isOwn) {
		found ??= new Map();
		for (let index = 0; index < style.length; index += 1) {
			const name = style[index];
			const value = style.getPropertyValue(name);
			SCREEN_HEIGHT.lastIndex = 0;
			if (SCREEN_HEIGHT.test(value))
				found.set(name, { value, priority: style.getPropertyPriority(name) });
		}
		written.set(style, found);
	}
	for (const [name, { value, priority }] of found) {
		const next = height === null ? value : toFixedHeight(value, height);
		if (style.getPropertyValue(name) !== next) style.setProperty(name, next, priority);
	}
}

function toDocument(iframe: HTMLIFrameElement): Document | null {
	try {
		return iframe.contentDocument;
	} catch {
		return null;
	}
}
