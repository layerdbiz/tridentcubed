<!-- One of the Controls' dropdowns (#584): the library's Select, small, with the keys a plain select menu has
     (Justin, 2026-12-02). Up and Down step to the choice before or after and pick it at once, with the list open or
     shut. The library's own Select has no arrow keys yet, and the library is frozen, so they are added here. -->
<script lang="ts">
	import { Select, type SelectOptionType } from '@layerd/ui';

	type ChoiceProps = {
		label: string;
		options: SelectOptionType[];
		value: string;
		onpick: (value: string) => void;
	};

	let { label, options, value, onpick }: ChoiceProps = $props();

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
		event.preventDefault();
		const at = options.findIndex((option) => option.value === value);
		const next = options[at + (event.key === 'ArrowDown' ? 1 : -1)];
		if (next) onpick(next.value);
	}
</script>

<div
	role="presentation"
	{onkeydown}
>
	<Select
		sm
		variant="text icon"
		{label}
		isSearchable={false}
		{options}
		{value}
		{onpick}
	/>
</div>
