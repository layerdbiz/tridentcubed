<!-- A button that floats over the page (#584): the menu's at the top left of every page, the Controls' at the top
     right. They are the only things play draws over a page, so a prototype keeps the whole screen. The look is the
     UI library's theme. -->
<script lang="ts">
	import { Component } from '@layerd/ui';
	import type { Snippet } from 'svelte';

	type FloatProps = { side: 'left' | 'right'; children: Snippet };

	let { side, children }: FloatProps = $props();
</script>

<Component
	class="theme-base absolute z-30 rounded-full border border-base-200-800 shadow-lg {side === 'left'
		? 'left-2'
		: 'right-2'}"
	style="top: max(0.5rem, env(safe-area-inset-top, 0px))"
>
	{@render children()}
</Component>
