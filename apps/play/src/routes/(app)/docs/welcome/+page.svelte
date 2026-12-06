<!-- Welcome (#584): play's first page, in plain words: what is here, how the versions work, the two ways to open
     something, the two buttons, and how to add one. The lists are read from what play found, so they stay true. -->
<script lang="ts">
	import { Button, Component } from '@layerd/ui';
	import { components, demos, prototypes, toLink } from '#lib/app';

	const counts = [
		{
			name: 'Prototypes',
			count: prototypes.length,
			about:
				'Whole screens made by hand to try an idea before it is built. Some are shown to the client.'
		},
		{
			name: 'Components',
			count: components.length,
			about:
				'Every piece in the UI library, drawn live from the library itself. A new piece shows up here by itself.'
		},
		{
			name: 'Demos',
			count: demos.length,
			about: 'Test pages for trying things out. Nothing here is finished work.'
		}
	];
</script>

<svelte:head>
	<title>Welcome · Playground</title>
</svelte:head>

<Component
	tag="main"
	class="theme-base min-h-svh overflow-x-clip px-5 pt-20 pb-16"
>
	<article class="prose mx-auto max-w-[68ch]">
		<h1>Playground</h1>
		<p class="lead">
			Ideas to try before they are built, and every piece of the UI library, live. Open one, look at
			it on any screen, and say which works best.
		</p>

		<h2>What is here</h2>
		<ul>
			{#each counts as section (section.name)}
				<li><strong>{section.name}</strong> ({section.count}). {section.about}</li>
			{/each}
			<li><strong>Docs.</strong> This page, the colours and the type.</li>
		</ul>

		<h2>Versions</h2>
		<p>Every prototype is a folder, and the files in it are its versions:</p>
		<ul>
			<li><strong>Main</strong> is the one we agreed on. There is always a Main.</li>
			<li><strong>Next</strong> is the agreed change, while it is being made.</li>
			<li><strong>A, B, C</strong> and so on are ideas to try. They may not be wanted.</li>
		</ul>
		<p>An idea becomes Next, and Next becomes Main, only when Justin says so.</p>

		<h2>Two ways to open something</h2>
		<ul>
			<li><strong>Tap its name.</strong> It fills the screen, the way it will really be used.</li>
			<li>
				<strong>Tap the device icon</strong> at the end of its row. It is drawn on a Monitor, a Laptop,
				a Tablet and a Phone, each at its real size. Drag, scroll or pinch to move around them.
			</li>
		</ul>

		<h2>The two buttons</h2>
		<ul>
			<li><strong>Top left</strong> opens and shuts the menu.</li>
			<li>
				<strong>Top right</strong> opens the Controls. They are the same on every page: Versions (pick
				several to see them side by side), Theme (System, Light, Dark, or Both side by side), Direction,
				Background, Colour theme and Screens. A component also gets its Props.
			</li>
			<li>
				<strong>Copy client link</strong>, in the Controls, copies a link to the page on its own,
				with no menu and no buttons. That is the one to send.
			</li>
		</ul>

		<h2>Adding one</h2>
		<ul>
			<li>
				<strong>A prototype:</strong> copy the real piece into
				<code>apps/play/src/lib/prototypes</code> at the same place, and add a letter to the copy's
				name for each idea. A page written by hand goes in a folder with a
				<code>main.html</code> in <code>prototypes/+html</code>; the Kit is a page to start from.
			</li>
			<li><strong>A component:</strong> add it to the UI library. It shows up here by itself.</li>
			<li>
				<strong>Made-up names and numbers only.</strong> Anyone with the link can open this site.
			</li>
		</ul>
	</article>

	<div class="mx-auto mt-10 flex max-w-[68ch] flex-wrap gap-2">
		{#each prototypes as entry (entry.href)}
			<Button
				href={toLink(entry.href, 'main', 'page')}
				target="_top"
				lite
				primary
				label="Open {entry.label}"
				iconEnd="icon-[mdi--arrow-right]"
			/>
		{/each}
		<Button
			href={toLink('/component/atoms/button', 'main', 'page')}
			target="_top"
			lite
			label="Open the Button"
			iconEnd="icon-[mdi--arrow-right]"
		/>
	</div>
</Component>
