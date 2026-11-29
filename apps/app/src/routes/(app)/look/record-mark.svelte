<script lang="ts">
	// PROTOTYPE (#161) run 12: a record's round icon, the same in the list, the cards, the board and its own page: a
	// customer's logo, a team member's photo, or a transport's or facility's icon. Its projects show as a number badge
	// at the bottom right (Justin's run 12 notes 9 and 10, in place of "1 project · 1 open"): blue while one is still
	// open, grey when they are all done, 9+ above nine, none at all with no projects. A team member's photo has a ring
	// in their role's colour, so admins and managers stand out at a glance (note 8): purple for an admin, blue for a
	// manager, grey for a Team user (#355, Justin, 2026-11-26; before that blue, violet and none).
	import { Avatar, Badge } from '@layerd/ui';
	import { faceOf, logoOf } from './marks';
	import type { RecordType } from './records.data';

	let {
		record,
		size = 44,
		hasBadge = true
	}: { record: RecordType; size?: number; hasBadge?: boolean } = $props();

	// No gap between the face and its ring, so a face is exactly as big as every other mark in a list (run 18).
	const RING = {
		admin: 'ring-label-violet-600',
		manager: 'ring-primary',
		team: 'ring-base-400'
	};
	const badge = $derived(Math.max(16, Math.round(size * 0.4)));
</script>

<span
	class="relative inline-block shrink-0"
	style="width: {size}px; height: {size}px"
>
	<!-- The library's avatar straight, with no app wrapper between: it is in every row (#379). -->
	{#if record.page === 'customers'}
		{@const logo = logoOf(record.key, { shape: 'circle' })}
		<Avatar
			src={logo.src}
			alt={logo.alt}
			crossorigin={logo.crossorigin}
			fit={logo.fit}
			fallback={logo.fallback}
			{size}
			shape={logo.shape}
			ring={logo.ring}
			title={logo.title}
		/>
	{:else if record.page === 'team'}
		{@const face = faceOf(record.key)}
		<Avatar
			src={face.src}
			alt={face.alt}
			crossorigin={face.crossorigin}
			presence={face.presence}
			{size}
			ring="ring-2 {RING[record.member?.role ?? 'team']}"
		/>
	{:else}
		<Avatar
			alt={record.key}
			{size}
			fallback={record.icon}
			tint="{record.tone.bg} text-on-shade"
		/>
	{/if}
	{#if hasBadge && record.count}
		<Badge
			count={record.count}
			max={9}
			class="absolute -right-1 -bottom-1 px-1 text-on-shade ring-2 ring-surface {record.open
				? 'bg-primary'
				: 'bg-base-400'}"
			style="min-width: {badge}px; height: {badge}px; font-size: {Math.round(badge * 0.6)}px"
			title="{record.count} project{record.count === 1 ? '' : 's'}, {record.open} open"
		/>
	{/if}
</span>
