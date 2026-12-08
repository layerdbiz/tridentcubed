// What `readFiles(root, { as: 'component' })` (`files.ts`) hands back, worked out from the files' text (#584, moved
// here from Play for #668; Justin, 2026-12-02): each component's name, place, props and the notes he keeps in each
// file, so Play lists and shows them with nothing written by hand. The rules are the ones his Storybook generator had
// (.archive/packages/tools/src/generators/stories*): the notes `@tags`, `@story`, `@props name (control) [Category] -
// description`, `@ignore`, `@enable` and `@layout`; a control from each prop's type; a group from its name; and one
// story per prop that takes a short list of values, showing them all. Text in, plain data out, with nothing read from
// the disk, so Play's page in the browser can use its types and `toGroups` too.

export type ControlType = 'switch' | 'text' | 'number' | 'choice' | 'event';
export type CategoryType = 'Content' | 'Layout' | 'Styles' | 'States' | 'Events' | 'Props';

export type PropType = {
	name: string;
	control: ControlType;
	/** What a choice may be. */
	options?: string[];
	category: CategoryType;
	description?: string;
};

export type StoryType = {
	slug: string;
	label: string;
	/** The prop whose values it shows side by side, each value drawn once: every one the prop may take. */
	prop?: string;
	/** Switches it shows side by side instead, each one drawn once. */
	values?: string[];
	/** Props it sets for every one it draws. */
	props?: Record<string, string | boolean>;
};

export type ComponentInfoType = {
	/** Its folders in the library: `atoms/button`, `atoms/forms/input`, `atoms/icon/icon-theme`. */
	slug: string;
	/** `Button`, `IconTheme`. */
	name: string;
	/** Its file from the library's `src/lib`: `components/atoms/button/button.svelte`. */
	file: string;
	tags: string[];
	layout: 'vertical' | 'horizontal';
	/** Whether it takes words through `label`, or what is put inside it (`children`). */
	takes: { label: boolean; children: boolean };
	props: PropType[];
	stories: StoryType[];
};

type MemberType = { name: string; type: string; description?: string };
type ParentType = { name: string; omit: string[] };
type ShapeType = { name: string; parents: ParentType[]; members: MemberType[] };
type NoteType = { name: string; control?: string; category?: string; description?: string };
type NotesType = {
	tags: string[];
	stories: StoryType[];
	props: NoteType[];
	ignore: string[];
	enable: string[];
	layout: 'vertical' | 'horizontal';
};

/** A component's file, from its tier on: `atoms/button/button.svelte`, or `components/atoms/...` from further up. */
const COMPONENT = /(?:^|\/)((?:atoms|molecules|organisms)\/(?:[a-z0-9-]+\/)*)([a-z0-9-]+)\.svelte$/;

/** The base component's props every component shares that are worth a control: its words and its look. */
export const BASE_SHOWN = ['label', 'color', 'appearance', 'size', 'position', 'invert', 'disabled'];
const BASE = 'ComponentProps';

/** One-word switches for a value a choice already sets (`primary` for `color="primary"`), `class` and what is put inside. */
const HIDDEN = new Set([
	'base',
	'primary',
	'secondary',
	'neutral',
	'accent',
	'danger',
	'heavy',
	'lite',
	'outline',
	'ghost',
	'glass',
	'gradient',
	'xxs',
	'xs',
	'sm',
	'md',
	'lg',
	'xl',
	'xxl',
	'left',
	'center',
	'right',
	'class',
	'children'
]);

const CATEGORIES: [CategoryType, RegExp][] = [
	['Events', /^on[a-zA-Z]|^handle[A-Z]/],
	[
		'States',
		/^(disabled|loading|readonly|active|focused|hover|pressed|selected|open|checked|toggled|required|invalid)$/
	],
	[
		'Content',
		/^(label|title|text|content|children|name|description|placeholder|help|image|src|alt|href)$|icon/i
	],
	[
		'Layout',
		/^(size|position|align|justify|width|height|gap|cols|rows|rail|rails|grid|layout|direction)$/
	],
	['Styles', /^(color|appearance|theme|invert|variant)$/]
];
const CATEGORY_NAMES: CategoryType[] = ['Content', 'Layout', 'Styles', 'States', 'Events', 'Props'];

/**
 * Every component in the library. `components` is each `.svelte` file's text by its path; `types` is the text of the
 * files that hold shapes the components build on (the base component's props, the form fields').
 */
export function toLibrary(
	components: Record<string, string>,
	types: Record<string, string> = {}
): ComponentInfoType[] {
	const shapes = new Map<string, ShapeType>();
	const shared = new Map<string, string>();
	for (const source of Object.values(types)) for (const [name, type] of toAliases(source)) shared.set(name, type);
	for (const source of [...Object.values(types), ...Object.values(components)]) {
		for (const shape of toShapes(source))
			if (!shapes.has(shape.name)) shapes.set(shape.name, shape);
	}

	const found: ComponentInfoType[] = [];
	for (const [path, source] of Object.entries(components)) {
		const match = COMPONENT.exec(path);
		if (!match) continue;

		// A file that draws nothing of its own yet is not listed: there is nothing to see.
		if (isEmpty(source)) continue;

		const [, folders, file] = match;
		const parts = folders.slice(0, -1).split('/');
		const slug = parts.at(-1) === file ? parts.join('/') : [...parts, file].join('/');
		const name = toName(file);
		const notes = toNotes(source);
		const own = toShapes(source);
		const shape = own.find((each) => each.name === `${name}Props`) ?? own.find(isProps);
		const members = shape ? toMembers(shape, shapes, notes.enable) : [];
		const aliases = new Map([...shared, ...toAliases(source)]);
		const props = toProps(
			members.map((member) => ({ ...member, type: toExpanded(member.type, aliases) })),
			notes
		);

		found.push({
			slug,
			name,
			file: `components/${folders}${file}.svelte`,
			tags: notes.tags,
			layout: notes.layout,
			takes: {
				label: members.some((member) => member.name === 'label'),
				children: members.some((member) => member.name === 'children')
			},
			props,
			stories: toStories(props, notes)
		});
	}

	return found.toSorted((a, b) => a.slug.localeCompare(b.slug));
}

/**
 * A component file with nothing of its own to see: a placeholder that is only the base component, taking no props
 * but the base component's (`<Component {...props} />`), or one whose markup all goes into the page's head. It is listed once it
 * draws something.
 */
export function isEmpty(source: string): boolean {
	const markup = source
		.replace(/<script[\s\S]*?<\/script>/g, '')
		.replace(/<style[\s\S]*?<\/style>/g, '')
		.replace(/<svelte:head>[\s\S]*?<\/svelte:head>/g, '')
		.replace(/<!--[\s\S]*?-->/g, '')
		.trim();
	if (markup === '') return source.includes('<svelte:head>');
	// The base component alone, handed the base component's own props and nothing else.
	return (
		/^<Component\s+\{\.\.\.props\}\s*\/>$/.test(markup) &&
		/let\s+props\s*:\s*ComponentProps\s*=\s*\$props\(\)/.test(source)
	);
}

/** `icon-theme` is IconTheme. */
export function toName(file: string): string {
	return file
		.split('-')
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join('');
}

/** The props in the order the panel shows them: by group, each group in the order the file gives. */
export function toGroups(props: PropType[]): { name: CategoryType; props: PropType[] }[] {
	return CATEGORY_NAMES.map((name) => ({
		name,
		props: props.filter((prop) => prop.category === name)
	})).filter((group) => group.props.length);
}

function isProps(shape: ShapeType): boolean {
	return shape.name.endsWith('Props');
}

/**
 * A shape's own members and those of everything it builds on; its own win, and the base gives only its words and
 * look, plus whatever the file's `@enable` note asks for.
 */
function toMembers(
	shape: ShapeType,
	shapes: Map<string, ShapeType>,
	enable: string[],
	seen = new Set<string>()
) {
	const members = new Map<string, MemberType>();
	seen.add(shape.name);

	for (const parent of shape.parents) {
		const from = shapes.get(parent.name);
		if (!from || seen.has(parent.name)) continue;
		for (const member of toMembers(from, shapes, enable, seen)) {
			if (parent.omit.includes(member.name)) continue;
			const isKept =
				BASE_SHOWN.includes(member.name) ||
				member.name === 'children' ||
				enable.includes(member.name);
			if (parent.name === BASE && !isKept) continue;
			members.set(member.name, member);
		}
	}
	for (const member of shape.members) members.set(member.name, member);
	return [...members.values()];
}

function toProps(members: MemberType[], notes: NotesType): PropType[] {
	const props: PropType[] = [];

	for (const member of members) {
		const note = notes.props.find((each) => each.name === member.name);
		const read = toControl(member);
		if (!read && !note?.control) continue;
		if (notes.ignore.includes(member.name)) continue;
		if (HIDDEN.has(member.name) && !notes.enable.includes(member.name)) continue;

		const control = toNotedControl(note?.control) ?? read?.control ?? 'text';
		props.push({
			name: member.name,
			control,
			...(control === 'choice' && read?.options ? { options: read.options } : {}),
			category: toCategory(member.name, control, note?.category),
			...((note?.description ?? member.description)
				? { description: note?.description ?? member.description }
				: {})
		});
	}

	return props;
}

/** The control a prop's type asks for; nothing for a type no control can set (a snippet, a list, an object). */
function toControl(member: MemberType): { control: ControlType; options?: string[] } | null {
	const kinds = toSplit(member.type, '|')
		.map((kind) => kind.trim())
		.filter((kind) => kind !== 'undefined' && kind !== 'null');

	const isHandler = /^on[a-z]/.test(member.name) || /^handle[A-Z]/.test(member.name);
	if (isHandler || kinds.some((kind) => /=>/.test(kind) && !kind.startsWith('{')))
		return { control: 'event' };

	const options = kinds
		.map((kind) => /^'([^']*)'$|^"([^"]*)"$/.exec(kind))
		.filter((match) => match !== null)
		.map((match) => match[1] ?? match[2]);
	if (options.length > 1) return { control: 'choice', options };
	if (kinds.every((kind) => kind === 'boolean')) return { control: 'switch' };
	if (kinds.every((kind) => kind === 'number')) return { control: 'number' };
	if (kinds.includes('string') || options.length === 1) return { control: 'text' };

	const isBeyond =
		/\bSnippet\b|\[\]$|^(Array|Record|Partial|Map|Set|Omit|Pick)<|^\{|^(any|unknown|object)$|Element\b/;
	if (kinds.some((kind) => isBeyond.test(kind))) return null;
	return { control: 'text' };
}

function toNotedControl(control: string | undefined): ControlType | undefined {
	if (!control) return undefined;
	if (control === 'boolean') return 'switch';
	if (control === 'action') return 'event';
	if (control === 'number' || control === 'text') return control;
	if (/radio|select/.test(control)) return 'choice';
	return undefined;
}

function toCategory(name: string, control: ControlType, noted: string | undefined): CategoryType {
	const named = CATEGORY_NAMES.find((each) => each.toLowerCase() === noted?.toLowerCase());
	if (named) return named;
	if (control === 'event') return 'Events';
	return CATEGORIES.find(([, pattern]) => pattern.test(name))?.[0] ?? 'Props';
}

/** Main, then the stories his notes name; with none, one for each prop that takes a short list of values. */
function toStories(props: PropType[], notes: NotesType): StoryType[] {
	const main: StoryType = { slug: 'main', label: 'Main' };
	if (notes.stories.length) return [main, ...notes.stories];

	const lists = props.filter((prop) => prop.control === 'choice' && prop.options);
	return [
		main,
		...lists.map((prop) => ({
			slug: toSlug(prop.name),
			label: toWords(prop.name),
			prop: prop.name
		}))
	];
}

/** The notes in a file's `/** *\/` blocks. */
function toNotes(source: string): NotesType {
	const notes: NotesType = {
		tags: [],
		stories: [],
		props: [],
		ignore: [],
		enable: [],
		layout: 'horizontal'
	};

	for (const block of source.match(/\/\*\*[\s\S]*?\*\//g) ?? []) {
		const tags = /@tags\s+([^\r\n*]+)/.exec(block);
		if (tags) notes.tags = toList(tags[1]);

		for (const line of block.matchAll(/@story\s+([^\r\n]+)/g)) {
			const story = toStory(line[1]);
			if (story) notes.stories.push(story);
		}
		for (const line of block.matchAll(/@props\s+([^\r\n]+)/g)) {
			const note = /^(\w+)(?:\s*\(([^)]+)\))?(?:\s*\[([^\]]+)\])?(?:\s*-\s*(.+))?/.exec(line[1]);
			if (note)
				notes.props.push({
					name: note[1],
					control: note[2]?.trim(),
					category: note[3]?.trim(),
					description: note[4]?.trim()
				});
		}

		const ignore = /@ignore\s+([^\r\n*]+)/.exec(block);
		if (ignore) notes.ignore = toList(ignore[1]);
		const enable = /@enable\s+([^\r\n*]+)/.exec(block);
		if (enable) notes.enable = toList(enable[1]);
		const layout = /@layout\s+(vertical|horizontal)/.exec(block);
		if (layout) notes.layout = layout[1] as 'vertical' | 'horizontal';
	}

	return notes;
}

/**
 * One `@story` line. `primary,secondary [Colours]` shows each value side by side; `primary|disabled [Primary Disabled]`
 * switches each of them on at once.
 */
function toStory(line: string): StoryType | null {
	const match = /^([^[\]()]+)(?:\s*\[([^\]]+)\])?/.exec(line.trim());
	if (!match) return null;

	const words = match[1].trim();
	const label = match[2]?.trim() ?? toWords(words.split(/[,|]/)[0].trim());
	if (words.includes('|')) {
		const props: Record<string, boolean> = {};
		for (const word of words.split('|')) props[word.trim()] = true;
		return { slug: toSlug(label), label, props };
	}
	const values = toList(words);
	if (values.length === 1) return { slug: toSlug(label), label, props: { [values[0]]: true } };
	return { slug: toSlug(label), label, values };
}

/**
 * The plain choices a file names as types of their own (`type ButtonVariantType = 'text' | 'icon'`), by name, so a
 * prop typed with one is read as the choice it stands for.
 */
function toAliases(source: string): Map<string, string> {
	const code = toCode(source);
	const aliases = new Map<string, string>();
	for (const match of code.matchAll(/\btype\s+([A-Z]\w*)\s*=/g)) {
		const start = match.index + match[0].length;
		const text = code.slice(start, toEnd(code, start)).replace(/\s+/g, ' ').trim();
		if (/^\|?\s*('[^']*'|"[^"]*"|[A-Z]\w*)(\s*\|\s*('[^']*'|"[^"]*"|[A-Z]\w*))*$/.test(text))
			aliases.set(match[1], text.replace(/^\|\s*/, ''));
	}
	return aliases;
}

/** A prop's type with each named choice written out, so `ButtonVariantType | undefined` reads as its values. */
function toExpanded(type: string, aliases: Map<string, string>, depth = 0): string {
	if (!aliases.size || depth > 4) return type;
	return toSplit(type, '|')
		.map((kind) => {
			const found = aliases.get(kind.trim());
			return found ? toExpanded(found, aliases, depth + 1) : kind.trim();
		})
		.join(' | ');
}

/** Every `interface` and object `type` a file declares, with what each builds on. */
function toShapes(source: string): ShapeType[] {
	const code = toCode(source);
	const shapes: ShapeType[] = [];

	for (const match of code.matchAll(/\b(interface|type)\s+([A-Z]\w*)/g)) {
		let at = match.index + match[0].length;
		if (code[at] === '<') at = toClose(code, at, '<', '>') + 1;

		if (match[1] === 'interface') {
			const open = code.indexOf('{', at);
			if (open === -1) continue;
			const close = toClose(code, open, '{', '}');
			const heritage = /extends\s+([\s\S]+)/.exec(code.slice(at, open));
			shapes.push({
				name: match[2],
				parents: heritage ? toSplit(heritage[1], ',').map(toParent).filter(isNamed) : [],
				members: toShapeMembers(source, open + 1, close)
			});
			continue;
		}

		const equals = /^\s*=/.exec(code.slice(at));
		if (!equals) continue;
		const start = at + equals[0].length;
		const end = toEnd(code, start);
		const shape: ShapeType = { name: match[2], parents: [], members: [] };
		let offset = start;
		for (const part of toSplit(code.slice(start, end), '&')) {
			const from = code.indexOf(part, offset);
			offset = from + part.length;
			const text = part.trim();
			if (text.startsWith('{')) {
				const open = from + part.indexOf('{');
				shape.members.push(...toShapeMembers(source, open + 1, toClose(code, open, '{', '}')));
			} else {
				const parent = toParent(text);
				if (isNamed(parent)) shape.parents.push(parent);
			}
		}
		if (shape.members.length || shape.parents.length) shapes.push(shape);
	}

	return shapes;
}

function isNamed(parent: ParentType | null): parent is ParentType {
	return parent !== null;
}

/** `Omit<ComponentProps, 'size' | 'label'>` builds on ComponentProps without those two. */
function toParent(text: string): ParentType | null {
	const omit = /^Omit<\s*([A-Z]\w*)(?:<[\s\S]*?>)?\s*,([\s\S]+)>$/.exec(text.trim());
	if (omit)
		return {
			name: omit[1],
			omit: [...omit[2].matchAll(/'([^']+)'|"([^"]+)"/g)].map((each) => each[1] ?? each[2])
		};
	const name = /^([A-Z]\w*)/.exec(text.trim());
	return name ? { name: name[1], omit: [] } : null;
}

/** The members between two braces, each with the note written above it. */
function toShapeMembers(source: string, from: number, to: number): MemberType[] {
	const code = toCode(source);
	const members: MemberType[] = [];
	let start = from;
	let depth = 0;

	for (let at = from; at <= to; at += 1) {
		const char = code[at];
		if ('{<(['.includes(char)) depth += 1;
		else if ('}>)]'.includes(char) && code[at - 1] !== '=') depth -= 1;
		if (at < to && !(depth === 0 && (char === ';' || char === ','))) continue;

		const member = /^\s*(?:readonly\s+)?([A-Za-z_$][\w$]*)\??\s*:\s*([\s\S]+)$/.exec(
			code.slice(start, at)
		);
		if (member) {
			const note = [...source.slice(start, at).matchAll(/\/\*\*([\s\S]*?)\*\//g)].at(-1);
			const description = note?.[1]
				.split('\n')
				.map((line) => line.replace(/^\s*\*?\s?/, '').trim())
				.filter(Boolean)
				.join(' ');
			members.push({
				name: member[1],
				type: member[2].replace(/\s+/g, ' ').trim(),
				...(description ? { description } : {})
			});
		}
		start = at + 1;
		depth = Math.max(0, depth);
	}

	return members;
}

/** The text with every comment blanked out, each character still where it was, so places found in it hold in the file. */
function toCode(source: string): string {
	return source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (comment) =>
		comment.replace(/[^\n]/g, ' ')
	);
}

/** Where the bracket opened at `open` shuts. */
function toClose(code: string, open: number, left: string, right: string): number {
	let depth = 0;
	for (let at = open; at < code.length; at += 1) {
		if (code[at] === left) depth += 1;
		else if (code[at] === right && code[at - 1] !== '=') {
			depth -= 1;
			if (depth === 0) return at;
		}
	}
	return code.length - 1;
}

/** Where a `type X = ...` ends: its `;`, or the line that starts the next statement. */
function toEnd(code: string, start: number): number {
	let depth = 0;
	for (let at = start; at < code.length; at += 1) {
		const char = code[at];
		if ('{<(['.includes(char)) depth += 1;
		else if ('}>)]'.includes(char) && code[at - 1] !== '=') depth -= 1;
		else if (depth === 0 && char === ';') return at;
		else if (
			depth <= 0 &&
			char === '\n' &&
			/^\s*(export|let|const|import|function|interface|type)\b/.test(code.slice(at + 1))
		)
			return at;
	}
	return code.length;
}

/** Splits on `mark` outside any brackets. */
function toSplit(text: string, mark: string): string[] {
	const parts: string[] = [];
	let depth = 0;
	let start = 0;
	for (let at = 0; at < text.length; at += 1) {
		const char = text[at];
		if ('{<(['.includes(char)) depth += 1;
		else if ('}>)]'.includes(char) && text[at - 1] !== '=') depth -= 1;
		else if (depth === 0 && char === mark) {
			parts.push(text.slice(start, at));
			start = at + 1;
		}
	}
	parts.push(text.slice(start));
	return parts.filter((part) => part.trim());
}

function toList(text: string): string[] {
	return text
		.split(',')
		.map((each) => each.trim())
		.filter(Boolean);
}

/** `iconEnd` is Icon End. */
function toWords(name: string): string {
	const spaced = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ');
	return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function toSlug(name: string): string {
	return name
		.replace(/([a-z0-9])([A-Z])/g, '$1-$2')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
}
