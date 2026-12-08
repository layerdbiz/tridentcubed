import { describe, expect, it } from 'vite-plus/test';
import { isEmpty, toGroups, toLibrary, toName } from './files.component.ts';

const BASE = `
export interface ComponentProps extends ComponentItemProps {
	// CONTENT
	label?: string;
	children?: Snippet;
	color?: 'base' | 'neutral' | 'primary';
	appearance?: 'heavy' | 'lite';
	invert?: boolean;
	primary?: boolean;
	size?: 'sm' | 'md' | 'lg';
	position?: 'left' | 'center' | 'right';
	disabled?: boolean;
	/** Not a look: stays out of the panel. */
	rails?: string;
	snippets?: Partial<Record<string, RootSnippetConfig>>;
	class?: string;
	[key: string]: any;
}
`;

const BUTTON = `
<script lang="ts">
	/**
	 * @tags button, action
	 * @layout vertical
	 */
	import { Component, type ComponentProps } from '@layerd/ui';

	export interface ButtonProps extends ComponentProps {
		/** Where it goes when pressed. */
		href?: string;
		variant?: 'text' | 'icon' | 'icon text';
		icon?: IconProps['icon'];
		iconEnd?:
			| string
			| {
					name?: string;
					theme?: 'mdi' | 'heroicons' | string;
			  }
			| Snippet;
		toggled?: boolean;
		count?: number;
		onclick?: (event: MouseEvent) => void;
		onToggle?: (isOn: boolean) => void;
		items?: string[];
		trigger?: Snippet<[boolean]>;
	}

	let { href, ...props }: ButtonProps = $props();
</script>

<Component {...props} />
`;

function read(components: Record<string, string>) {
	return toLibrary(components, { 'base/component.svelte.ts': BASE });
}

describe('toLibrary', () => {
	it('lists a component by its folders in the library, with its name and file', () => {
		const [button] = read({ '/x/components/atoms/button/button.svelte': BUTTON });

		expect(button.slug).toBe('atoms/button');
		expect(button.name).toBe('Button');
		expect(button.file).toBe('components/atoms/button/button.svelte');
		expect(button.tags).toEqual(['button', 'action']);
		expect(button.layout).toBe('vertical');
	});

	it('gives a second file in a folder a place of its own, and skips files outside the three tiers', () => {
		const found = read({
			'components/atoms/icon/icon.svelte': '<p></p>',
			'components/atoms/icon/icon-theme.svelte': '<p></p>',
			'components/atoms/forms/input/input.svelte': '<p></p>',
			'components/atoms/Colorss.svelte': '<p></p>',
			'components/pages/home/home.svelte': '<p></p>'
		});

		expect(found.map((each) => each.slug)).toEqual([
			'atoms/forms/input',
			'atoms/icon',
			'atoms/icon/icon-theme'
		]);
		expect(found[2].name).toBe('IconTheme');
	});

	it('reads each prop into a control, with the note written above it', () => {
		const [button] = read({ 'components/atoms/button/button.svelte': BUTTON });
		const byName = Object.fromEntries(button.props.map((prop) => [prop.name, prop]));

		expect(byName.href).toMatchObject({
			control: 'text',
			category: 'Content',
			description: 'Where it goes when pressed.'
		});
		expect(byName.variant).toMatchObject({
			control: 'choice',
			options: ['text', 'icon', 'icon text'],
			category: 'Styles'
		});
		expect(byName.icon).toMatchObject({ control: 'text', category: 'Content' });
		expect(byName.iconEnd).toMatchObject({ control: 'text', category: 'Content' });
		expect(byName.toggled).toMatchObject({ control: 'switch', category: 'States' });
		expect(byName.count).toMatchObject({ control: 'number', category: 'Props' });
		expect(byName.onclick).toMatchObject({ control: 'event', category: 'Events' });
		expect(byName.onToggle).toMatchObject({ control: 'event', category: 'Events' });
	});

	it('leaves out what no control can set: a list, a snippet, class and the one-word switches', () => {
		const [button] = read({ 'components/atoms/button/button.svelte': BUTTON });
		const names = button.props.map((prop) => prop.name);

		for (const hidden of ['items', 'trigger', 'children', 'class', 'primary', 'rails', 'snippets'])
			expect(names).not.toContain(hidden);
	});

	it('adds the base component’s words and look, and says what the component takes', () => {
		const [button] = read({ 'components/atoms/button/button.svelte': BUTTON });
		const names = button.props.map((prop) => prop.name);

		expect(names.slice(0, 7)).toEqual([
			'label',
			'color',
			'appearance',
			'invert',
			'size',
			'position',
			'disabled'
		]);
		expect(button.takes).toEqual({ label: true, children: true });
	});

	it('drops what a component leaves out of the base, and lets its own prop win', () => {
		const [avatar] = read({
			'components/atoms/avatar/avatar.svelte': `<script lang="ts">
				export interface AvatarProps extends Omit<ComponentProps, 'size' | 'label' | 'children'> {
					size?: number;
					name?: string;
				}
			</script>`
		});
		const byName = Object.fromEntries(avatar.props.map((prop) => [prop.name, prop]));

		expect(byName.label).toBeUndefined();
		expect(byName.size).toMatchObject({ control: 'number' });
		expect(avatar.takes).toEqual({ label: false, children: false });
	});

	it('follows a type built from another file’s shape', () => {
		const found = toLibrary(
			{
				'components/atoms/forms/input/input.svelte': `<script lang="ts">
					export type InputProps = TextFieldProps<
						HTMLInputAttributes['value']
					> & {
						type?: HTMLInputAttributes['type'];
						/** What is wrong with the value. */
						error?: string;
					};
				</script>`
			},
			{
				'base/component.svelte.ts': BASE,
				'components/atoms/forms/field.svelte.ts': `
					export interface FieldProps<TValue = unknown> extends Omit<ComponentProps, 'disabled'> {
						help?: string;
						required?: boolean;
					}
					export interface TextFieldProps<TValue = unknown> extends FieldProps<TValue> {
						variant?: 'text' | 'icon text';
						placeholder?: string;
					}`
			}
		);
		const names = found[0].props.map((prop) => prop.name);

		expect(names).toEqual(
			expect.arrayContaining([
				'label',
				'help',
				'required',
				'variant',
				'placeholder',
				'type',
				'error'
			])
		);
		expect(names).not.toContain('disabled');
	});

	it('makes Main, then one story for each prop with a short list of values', () => {
		const [button] = read({ 'components/atoms/button/button.svelte': BUTTON });

		expect(button.stories.map((story) => story.label)).toEqual([
			'Main',
			'Color',
			'Appearance',
			'Size',
			'Position',
			'Variant'
		]);
		expect(button.stories[1]).toEqual({
			slug: 'color',
			label: 'Color',
			prop: 'color'
		});
	});

	it('follows his notes: stories he names, props he hides, shows or regroups', () => {
		const [chip] = read({
			'components/atoms/chip/chip.svelte': `<script lang="ts">
				/**
				 * @story primary,secondary [Colours]
				 * @story primary|disabled [Primary Disabled]
				 * @props count (text) [Content] - How many it holds
				 * @ignore href
				 * @enable primary
				 */
				export interface ChipProps extends ComponentProps {
					href?: string;
					count?: number;
				}
			</script>`
		});
		const byName = Object.fromEntries(chip.props.map((prop) => [prop.name, prop]));

		expect(chip.stories).toEqual([
			{ slug: 'main', label: 'Main' },
			{ slug: 'colours', label: 'Colours', values: ['primary', 'secondary'] },
			{
				slug: 'primary-disabled',
				label: 'Primary Disabled',
				props: { primary: true, disabled: true }
			}
		]);
		expect(byName.href).toBeUndefined();
		expect(byName.primary).toMatchObject({ control: 'switch' });
		expect(byName.count).toEqual({
			name: 'count',
			control: 'text',
			category: 'Content',
			description: 'How many it holds'
		});
	});

	it('reads a choice written as a type named in the same file', () => {
		const source = BUTTON.replace(
			"variant?: 'text' | 'icon' | 'icon text';",
			'variant?: ButtonVariantType;'
		).replace(
			'export interface ButtonProps',
			"type ButtonVariantType = 'text' | 'icon' | 'icon text';\n\texport interface ButtonProps"
		);
		const [button] = read({ 'components/atoms/button/button.svelte': source });

		expect(button.props.find((prop) => prop.name === 'variant')).toMatchObject({
			control: 'choice',
			options: ['text', 'icon', 'icon text']
		});
		expect(button.stories.map((story) => story.slug)).toContain('variant');
	});

	it('lists a file with no props with Main alone', () => {
		const [line] = read({ 'components/molecules/chart/line/line.svelte': '<svg></svg>' });

		expect(line.props).toEqual([]);
		expect(line.stories).toEqual([{ slug: 'main', label: 'Main' }]);
	});
});

describe('toGroups', () => {
	it('groups the props as the panel shows them, empty groups left out', () => {
		const [button] = read({ 'components/atoms/button/button.svelte': BUTTON });

		expect(toGroups(button.props).map((group) => group.name)).toEqual([
			'Content',
			'Layout',
			'Styles',
			'States',
			'Events',
			'Props'
		]);
	});
});

describe('toName', () => {
	it('reads a file name as the component’s name', () => {
		expect(toName('progress-bar')).toBe('ProgressBar');
	});
});

describe('isEmpty', () => {
	it('a placeholder that is only the base component draws nothing of its own', () => {
		const source = `<script lang="ts">
	import { Component, type ComponentProps } from '@layerd/ui';
	let props: ComponentProps = $props();
</script>

<Component {...props} />
`;
		expect(isEmpty(source)).toBe(true);
	});

	it('one whose markup all goes into the head draws nothing either', () => {
		expect(
			isEmpty('<svelte:head>\n\t<script>\n\t\tsetTheme();\n\t</script>\n</svelte:head>\n')
		).toBe(true);
	});

	it('anything with markup of its own is listed', () => {
		expect(
			isEmpty('<script>let props = $props();</script>\n<Component {...props}><b>hi</b></Component>')
		).toBe(false);
		expect(isEmpty('<button>Go</button>')).toBe(false);
	});
});
