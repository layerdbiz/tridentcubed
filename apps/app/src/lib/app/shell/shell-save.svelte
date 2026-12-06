<script lang="ts">
	// Not saved (#183): why the last changes did not reach the server, and Retry. A lost connection is retried by
	// itself, so Retry only sends it now. A refused change is held back while other changes still save; Retry sends
	// it again with the rest, and if the server refuses it again it is put back to what the server has (story 36).
	import { Button, Dialog } from '@layerd/ui';
	import { getLook, getRows } from '#lib/app';

	const look = getLook();
	const rows = getRows();

	// A retry that is under way takes the sheet away; it does not come back by itself on the next failure, where it
	// would take the focus from whatever is being typed (#375).
	$effect(() => {
		if (rows.sync.state !== 'failed') look.isSaveSheetOpen = false;
	});

	function retry() {
		look.isSaveSheetOpen = false;
		rows.sync.retry();
	}
</script>

{#if look.isSaveSheetOpen && rows.sync.state === 'failed'}
	<Dialog
		label="Not saved"
		onclose={() => (look.isSaveSheetOpen = false)}
	>
		<div class="flex items-center gap-3">
			<span
				class="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-danger/10 text-danger"
				><span class="icon-[mdi--cloud-alert-outline] size-6"></span></span
			>
			<p>
				<b class="block text-lg leading-snug text-secondary">Not saved</b>
				<span class="text-sm text-base-500">{rows.sync.reason}</span>
			</p>
		</div>
		<div class="mt-6 grid grid-cols-2 gap-2">
			<Button
				neutral
				lite
				sm
				width="full"
				label="Close"
				onclick={() => (look.isSaveSheetOpen = false)}
			/>
			<Button
				primary
				heavy
				sm
				width="full"
				label="Retry"
				onclick={retry}
			/>
		</div>
	</Dialog>
{/if}
