// The Email Signature's Preview (#354, #605). A signature's photo and banner are Live pictures: the signature holds
// addresses that never change, and the server says which picture each shows now. The Preview draws those pictures, so
// a change shows at once, while Copy copies the signature with the live addresses themselves, on an older browser
// too, which copies a selection of the drawn signature. While a Campaign's banner covers the signature's own, a note
// under the page says which one and until when (#608); it is no part of what is copied, and it hangs from the page, so
// it is never drawn over it.
import { fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { toState } from '../../../test-state.svelte';
import SignatureCanvas from './signature-canvas.svelte';
import type { CampaignRunningType } from './signature.types';
import { withLook, type LookState } from '#lib/app';

const GO = 'https://go.example';
// The live addresses by the signature's clean name (#624), and what each shows now at the made picture's own address.
const LIVE = {
	photo: `${GO}/team/ada-lovelace/signature.png`,
	banner: `${GO}/team/ada-lovelace/banner.png`
};
const MADE = {
	photo: `${GO}/signature/aaaaaaaaaaaaaaaaaaaaaaaa.png`,
	banner: `${GO}/signature/bbbbbbbbbbbbbbbbbbbbbbbb.png`
};
const LINK = `${GO}/team/ada-lovelace/banner`;
const ICON = `${GO}/email/icon-phone.png`;
// The signature as the library's Email writes it, as far as its pictures go.
const HTML =
	`<table class="email-signature"><tr><td><img src="${LIVE.photo}" alt="Ada" />` +
	`<img src="${ICON}" alt="Phone" />` +
	`<a href="${LINK}"><img src="${LIVE.banner}" alt="Trident Cubed" width="600" /></a></td></tr></table>`;
const SHOWN = { [LIVE.photo]: MADE.photo, [LIVE.banner]: MADE.banner };

afterEach(() => {
	vi.unstubAllGlobals();
	// The newer way to copy, which a test may have given this browser: gone again for the next test.
	Reflect.deleteProperty(navigator, 'clipboard');
});

// jsdom neither loads a frame's page (`srcdoc`) nor knows an element's words (`innerText`), so this does what a
// browser does: writes the page into the frame, and reads the words from its text.
function loadFrame(frame: HTMLIFrameElement) {
	const page = frame.contentDocument;
	const view = frame.contentWindow as (Window & typeof globalThis) | null;
	if (!page || !view) throw new Error('The signature’s frame has no page.');
	page.open();
	page.write(frame.getAttribute('srcdoc') ?? '');
	page.close();
	view.focus = () => {};
	Object.defineProperty(view.HTMLElement.prototype, 'innerText', {
		configurable: true,
		get(this: HTMLElement) {
			return this.textContent ?? '';
		}
	});
}

function draw(running?: CampaignRunningType) {
	const say = vi.fn();
	const look = () => toState({ say }) as unknown as LookState;
	const { container } = render(withLook(SignatureCanvas, look), {
		props: { html: HTML, shown: SHOWN, running }
	});
	const frame = container.querySelector('iframe');
	if (!frame) throw new Error('The signature’s frame is not drawn.');
	loadFrame(frame);
	return { say, frame };
}

// The addresses of the pictures the frame draws, in order.
function picturesOf(frame: HTMLIFrameElement) {
	return [...(frame.contentDocument?.querySelectorAll('img') ?? [])].map((picture) =>
		picture.getAttribute('src')
	);
}

describe('the Email Signature’s Preview', () => {
	it('draws the picture each live address shows now', () => {
		const { frame } = draw();
		const page = frame.getAttribute('srcdoc') ?? '';

		expect(page).toContain(`src="${MADE.photo}"`);
		expect(page).toContain(`src="${MADE.banner}"`);
		expect(page).not.toContain(LIVE.photo);
		expect(page).not.toContain(LIVE.banner);
		// The icon and the banner's link are as the signature has them.
		expect(page).toContain(`src="${ICON}"`);
		expect(page).toContain(`href="${LINK}"`);
	});

	it('copies the signature with its live addresses, not the pictures it draws', async () => {
		const written: Record<string, Blob>[] = [];
		vi.stubGlobal(
			'ClipboardItem',
			class {
				constructor(items: Record<string, Blob>) {
					written.push(items);
				}
			}
		);
		Object.defineProperty(navigator, 'clipboard', {
			configurable: true,
			value: { write: vi.fn(async () => undefined) }
		});
		const { say } = draw();

		await fireEvent.click(screen.getByRole('button', { name: 'Copy the signature' }));
		await vi.waitFor(() => expect(say).toHaveBeenCalled());

		expect(say).toHaveBeenCalledWith('Signature copied: paste it into Outlook');
		expect(written).toHaveLength(1);
		expect(await written[0]['text/html'].text()).toBe(HTML);
	});

	it('copies the live addresses on an older browser too, then draws the shown pictures again', async () => {
		const { say, frame } = draw();
		expect(picturesOf(frame)).toEqual([MADE.photo, ICON, MADE.banner]);
		// The older way: the browser copies whatever is selected in the frame when it is told to.
		let copied: (string | null)[] = [];
		const document = frame.contentDocument as Document;
		document.execCommand = vi.fn(() => {
			copied = picturesOf(frame);
			return true;
		});

		await fireEvent.click(screen.getByRole('button', { name: 'Copy the signature' }));
		await vi.waitFor(() => expect(say).toHaveBeenCalled());

		expect(say).toHaveBeenCalledWith('Signature copied: paste it into Outlook');
		expect(copied).toEqual([LIVE.photo, ICON, LIVE.banner]);
		expect(picturesOf(frame)).toEqual([MADE.photo, ICON, MADE.banner]);
	});

	it('says which campaign’s banner is showing and until when, outside the signature itself', () => {
		const { frame } = draw({
			name: 'Christmas',
			until: '2026-12-25',
			hasBanner: true,
			isOwn: true
		});

		expect(screen.getByRole('status').textContent?.trim()).toBe(
			'Christmas is showing until Dec 25. Your own banner comes back after.'
		);
		expect(frame.getAttribute('srcdoc')).not.toContain('Christmas');
	});

	it('hangs the note from the page itself, so it is under the page wherever the page is and however tall it grows', () => {
		draw({ name: 'Christmas', until: '2026-12-25', hasBanner: true, isOwn: true });
		const page = screen.getByRole('article', { name: 'The signature' });
		const note = screen.getByRole('status');

		// The page's layer is the one thing moved and zoomed; the note is laid out in it, after the page, and not
		// placed over the canvas by sums of its own, which ran behind the page when its pictures came in late.
		const layer = page.parentElement;
		expect(layer?.style.transform).toContain('translate3d');
		expect(layer?.contains(note)).toBe(true);
		expect(page.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(page.contains(note)).toBe(false);
	});

	it('says nothing while no campaign covers the signature', () => {
		draw();

		expect(screen.queryByRole('status')).toBeNull();
	});
});
