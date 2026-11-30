<script lang="ts">
	// The Try menu (#554, Justin, 2026-11-30): a black arrow fixed at the very top centre of the screen, over everything,
	// that opens the versions being tried (try.state.svelte.ts) so each can be seen in the real app and one picked. Built
	// from the library's Popover and Buttons. It is shown on next and in a local run only, and goes once he has picked.
	import { Button, Popover } from '@layerd/ui';
	import {
		getTryChoices,
		IS_TRYING,
		pickTryChoice,
		TRY_FADES,
		TRY_UNCOVERS,
		type TryChoicesType
	} from '#lib';

	const choices = getTryChoices();
	let isOpen = $state(false);

	const GROUPS: {
		key: keyof TryChoicesType;
		title: string;
		options: { id: string; label: string; note: string }[];
	}[] = [
		{ key: 'uncover', title: 'Map when the panel goes down', options: TRY_UNCOVERS },
		{ key: 'fade', title: 'Panel fade at the bottom', options: TRY_FADES }
	];
</script>

{#if IS_TRYING}
	<div
		class="fixed top-[env(safe-area-inset-top)] left-1/2 z-[110] -translate-x-1/2"
		data-try-menu
	>
		<Popover
			label="Try versions"
			align="left"
			class="w-72"
			button={{
				base: true,
				heavy: true,
				xs: true,
				icon: isOpen ? 'icon-[mdi--chevron-up]' : 'icon-[mdi--chevron-down]',
				title: 'Try versions',
				class: 'rounded-t-none'
			}}
			bind:isOpen
		>
			{#each GROUPS as group (group.key)}
				<p class="px-2 pt-2 pb-1 text-xs font-semibold text-base-500">{group.title}</p>
				{#each group.options as option (option.id)}
					{@const isOn = choices[group.key] === option.id}
					<Button
						primary={isOn}
						heavy={isOn}
						ghost={!isOn}
						sm
						width="full"
						align="start"
						aria-pressed={isOn}
						onclick={() => pickTryChoice(group.key, option.id as never)}
					>
						<span class="flex flex-col items-start text-left">
							<span>{option.label}</span>
							<span class="text-xs font-normal opacity-70">{option.note}</span>
						</span>
					</Button>
				{/each}
			{/each}
		</Popover>
	</div>
{/if}
