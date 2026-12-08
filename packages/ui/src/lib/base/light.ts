// The base component's light path (Justin, 2026-11-26: every library component is built on the base component, an
// avatar in every list row too). A component that asks for no layout and none of the base props renders straight
// from the base component, without Root and the base props' machinery, which would only hand its props and children
// back. These say when that is, and what the root element is given on it: exactly what Root would give it. `observe`
// takes the light path too (#563, Justin, 2026-11-30): the base component watches the element itself, the way the full
// path does, without Root and the debug and scroll watchers it would build beside it.
import {
	createComponent,
	getRailClassName,
	getRailColumn,
	getRailDefinition,
	getRailInset,
	mergeStyles,
	normalizeRail,
	resolvableSourceKeys,
	type ComponentRenderProps
} from '@layerd/ui';

/** The grid's own props, which Root takes for itself. */
const GRID_PROPS = new Set([
	'grid',
	'rail',
	'rails',
	'ratio',
	'mode',
	'items',
	'content',
	'rows',
	'cols',
	'gap',
	'inset'
]);

/**
 * Whether Root takes this prop for itself: a layout snippet, by any spelling of its position (`left`, `a1`, and since
 * #681 `leftCC`, `a1c3`, `tl` too), or one of the grid's props.
 */
function isLayoutProp(key: string): boolean {
	return GRID_PROPS.has(key) || resolvableSourceKeys.has(key);
}

// What only places a piece on its parent's rails (#707): a class and a column, which the light path gives as Root does.
const PLACING_PROPS = new Set(['rail', 'inset']);

// The base component's own props, which never reach the element.
const OWN_PROPS = new Set([
	'label',
	'children',
	'class',
	'component',
	'debug',
	'observe',
	'persist',
	'persistContext',
	'persistGetValue',
	'persistSetValue',
	'scroll',
	'value',
	'checked',
	'snippets',
	'tag',
	'total'
]);

// What Root takes for itself from what it is handed, beside the layout props.
const ROOT_PROPS = new Set([
	'style',
	'size',
	'tag',
	'label',
	'children',
	'debug',
	'snippets',
	'root'
]);

// The elements whose value the base component binds: they take the full path, where the binding lives.
const BOUND_TAGS = new Set(['input', 'textarea', 'select']);

function hasValue(value: unknown): boolean {
	return value !== undefined && value !== null && value !== false && value !== '';
}

/**
 * Whether a component with these props can take the light path: no layout, no base props but `observe`, no bound
 * value.
 */
export function isLightRequest(props: Record<string, unknown>): boolean {
	if (props.debug || props.scroll || props.persist) return false;
	if (props.total !== undefined) return false;
	if (props.snippets && Object.keys(props.snippets).length) return false;
	// an empty piece on a rail shows the rail's name, which Root draws
	if (hasValue(props.rail) && !props.children && !hasValue(props.label)) return false;
	if (
		BOUND_TAGS.has(
			String(props.tag ?? '')
				.trim()
				.toLowerCase()
		)
	)
		return false;
	for (const key of Object.keys(props)) {
		if (isLayoutProp(key) && !PLACING_PROPS.has(key) && hasValue(props[key])) return false;
	}
	return true;
}

/**
 * Whether a component asking for layout snippets can take the quick path (#681): it gives layout snippets and, of
 * Root's own props, only `mode`, and none of the base props that need the full path (debug, observe, scroll, persist,
 * total, snippet settings, a root override, a bound value). Root's own work is then only placing the snippets.
 */
export function isQuickRequest(props: Record<string, unknown>): boolean {
	if (props.debug || props.scroll || props.persist || props.observe || props.component)
		return false;
	if (props.total !== undefined) return false;
	if (props.snippets && Object.keys(props.snippets).length) return false;
	if (
		BOUND_TAGS.has(
			String(props.tag ?? '')
				.trim()
				.toLowerCase()
		)
	)
		return false;
	let hasSnippet = false;
	for (const key of Object.keys(props)) {
		if (!hasValue(props[key])) continue;
		if (resolvableSourceKeys.has(key)) hasSnippet = true;
		else if (key !== 'mode' && GRID_PROPS.has(key)) return false;
	}
	return hasSnippet;
}

/**
 * What a component was handed, as one plain object read once. Props reach a library piece through Svelte's proxies,
 * one inside another for each piece that hands them on (a Chip's to the base component's), and every read walks all
 * of them; the light path asks twice (is it light, what does the element get), so it reads a plain copy (#381: a
 * list of chips and count badges spent more time walking proxies than drawing, measured).
 */
export function toPlainProps(props: object): Record<PropertyKey, unknown> {
	const plain: Record<PropertyKey, unknown> = {};
	for (const key of Reflect.ownKeys(props))
		plain[key] = (props as Record<PropertyKey, unknown>)[key];
	return plain;
}

/**
 * What the root element is given on the light path: the theme's classes and the props, as Root would hand them.
 * Attachments, which come as symbol keys, are handed on too. The caller's class comes last.
 */
export function toLightRootProps(props: Record<PropertyKey, unknown>): ComponentRenderProps {
	const rest: Record<PropertyKey, unknown> = {};
	for (const key of Reflect.ownKeys(props)) {
		if (typeof key === 'string' && (OWN_PROPS.has(key) || isLayoutProp(key))) continue;
		rest[key] = props[key];
	}
	// Read by key, symbols (attachments) too, which ComponentReturn's type leaves out.
	const handed = createComponent(rest) as unknown as Record<PropertyKey, unknown>;
	const element: Record<PropertyKey, unknown> = {};
	for (const key of Reflect.ownKeys(handed)) {
		if (key === 'class' || (typeof key === 'string' && ROOT_PROPS.has(key))) continue;
		element[key] = handed[key];
	}
	const theme = handed.class as string;
	const own = props.class;
	element.class = (own ? (theme ? `${theme} ${own}` : `${own}`) : theme).trim();
	element.style = mergeStyles(handed.style as string | undefined);
	if (normalizeRail(props.rail)) placeOnRail(element, props.rail, props.inset);
	return element as ComponentRenderProps;
}

// A piece on a rail: the rail's class, and its column and inset as Root writes them for a piece it draws no grid for.
function placeOnRail(element: Record<PropertyKey, unknown>, rail: unknown, inset: unknown): void {
	const railInset = getRailInset(rail, inset);
	const isSafeInset =
		railInset && normalizeRail(rail) !== 'full' && !getRailDefinition(rail)?.inset;
	element.class = [
		element.class,
		getRailClassName(rail),
		railInset && 'has-rail-inset',
		isSafeInset && 'has-rail-safe-inset'
	]
		.filter(Boolean)
		.join(' ');
	element.style = mergeStyles(
		element.style as string | undefined,
		`grid-column: ${getRailColumn(rail)}`,
		railInset && `--rail-inset: ${railInset}`
	);
}
