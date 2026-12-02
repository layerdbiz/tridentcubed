// The note a signature covered by a running Campaign shows (#608), in its Banners and under its Preview: the
// campaign's name, the last day it shows and what comes back after, worn in the look its place gives it.
import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vite-plus/test';
import SignatureRunning from './signature-running.svelte';
import type { CampaignRunningType } from './signature.types';

const CHRISTMAS: CampaignRunningType = {
	name: 'Christmas',
	until: '2026-12-25',
	hasBanner: true,
	isOwn: true
};

describe('the running campaign’s note', () => {
	it('names the campaign, its last day and the banner that comes back', () => {
		render(SignatureRunning, { props: { running: CHRISTMAS } });

		expect(screen.getByRole('status').textContent?.trim()).toBe(
			'Christmas is showing until Dec 25. Your own banner comes back after.'
		);
	});

	it('names the campaign that follows, when another one takes over', () => {
		render(SignatureRunning, {
			props: { running: { ...CHRISTMAS, until: '2026-12-09', next: 'Breakbulk' } }
		});

		expect(screen.getByRole('status').textContent?.trim()).toBe(
			'Christmas is showing until Dec 9. Breakbulk shows after.'
		);
	});

	it('takes its place’s classes on the box it draws', () => {
		render(SignatureRunning, { props: { running: CHRISTMAS, class: 'mb-3' } });

		expect(screen.getByRole('status').classList.contains('mb-3')).toBe(true);
	});
});
