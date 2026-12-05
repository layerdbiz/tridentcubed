<!-- Typography (#584): the UI library's type, as his Storybook showed it: the fonts the theme sets, and a page of
     ordinary writing under the library's `prose` class. -->
<script lang="ts">
	import { Component } from '@layerd/ui';

	const FONTS = [
		{ name: 'Headings', class: 'font-headings', use: 'Titles and section names.' },
		{ name: 'Body', class: 'font-base', use: 'Everything people read.' },
		{ name: 'Mono', class: 'font-mono', use: 'Code and numbers that line up.' }
	];

	const SIZES = [
		'text-xs',
		'text-sm',
		'text-base',
		'text-lg',
		'text-xl',
		'text-2xl',
		'text-3xl',
		'text-4xl'
	];
</script>

<svelte:head>
	<title>Typography · Playground</title>
</svelte:head>

<Component
	tag="main"
	class="theme-base min-h-svh overflow-x-clip px-5 pt-20 pb-16"
>
	<div class="mx-auto grid max-w-[1000px] grid-cols-[minmax(0,1fr)] gap-10">
		<article class="prose max-w-[68ch] min-w-0 [&_pre]:overflow-x-auto">
			<h1>Typography</h1>
			<p class="lead">The fonts the theme sets, the sizes, and how ordinary writing looks.</p>
		</article>

		<section class="grid grid-cols-[minmax(0,1fr)] gap-4">
			<h2 class="m-0 text-xl font-bold">Fonts</h2>
			<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-3">
				{#each FONTS as font (font.name)}
					<div class="min-w-0 rounded-box border border-base-200-800 p-4">
						<p class="m-0 truncate text-3xl {font.class}">Aa Bb Cc 123</p>
						<b class="mt-2 block">{font.name}</b>
						<span class="text-sm text-base-500-400">{font.use}</span>
						<code class="block text-[11px] text-base-500-400">{font.class}</code>
					</div>
				{/each}
			</div>
		</section>

		<section class="grid grid-cols-[minmax(0,1fr)] gap-3">
			<h2 class="m-0 text-xl font-bold">Sizes</h2>
			{#each SIZES as size (size)}
				<div class="flex items-baseline gap-4 border-b border-base-200-800 pb-2">
					<code class="w-20 shrink-0 text-[11px] text-base-500-400">{size}</code>
					<span class="min-w-0 truncate {size}">The quick brown fox jumps over the lazy dog</span>
				</div>
			{/each}
		</section>

		<article class="prose max-w-[68ch] min-w-0 [&_pre]:overflow-x-auto">
			<h2>Ordinary writing</h2>
			<p>
				Put the <code>prose</code> class on a block of plain HTML and it reads like a well set page:
				<strong>bold text</strong>, <em>italics</em>, <a href="#top">links</a>, lists, quotes and
				code.
			</p>
			<h3>A smaller heading</h3>
			<ol>
				<li>We want everything to look good with no extra work.</li>
				<li>That is the whole point.</li>
				<li>A list of three reads better than a list of two.</li>
			</ol>
			<blockquote>
				<p>Typography is pretty important if you don't want your stuff to look like trash.</p>
			</blockquote>
			<ul>
				<li>So here is the first item in this list.</li>
				<li>In this example the items are short.</li>
				<li>Later ones can be longer and wrap onto a second line when the page is narrow.</li>
			</ul>
			<pre><code
					>&lt;article class="prose"&gt;
  &lt;h1&gt;A page of writing&lt;/h1&gt;
  &lt;p&gt;It looks right with nothing more.&lt;/p&gt;
&lt;/article&gt;</code
				></pre>
			<h4>The smallest heading</h4>
			<p>Small headings still stand out from the text under them.</p>
		</article>
	</div>
</Component>
