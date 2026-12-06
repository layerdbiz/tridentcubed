<script lang="ts">
	/**
	 * @tags version, release, label
	 */
	// The Version (#566): the app's version as people read it, v1.2.0 on dev.app and v1.2.1-next.3 on next.app, read by
	// the build from the release tags (VERSION_LABEL, #157). Every place that names the version shows this one piece
	// (Justin, 2026-11-30: "every time that we need to use it somewhere, we can use the component instead"), so none
	// falls behind, as the login page's typed-in v1.0.0 did. Its words are always the version, whatever a place hands it.
	//
	// Its look is set from outside (Justin, 2026-11-26): it is the base component, so `tag`, `color`, `size` and `class`
	// land on its one element, a span with no look of its own until its place gives one. It takes the base component's
	// light path: one element, its words.
	import { VERSION_LABEL } from '#lib/app';
	import { Component, type ComponentProps } from '@layerd/ui';

	let props: ComponentProps = $props();
</script>

<Component
	tag="span"
	{...props}
	label={VERSION_LABEL}
/>
