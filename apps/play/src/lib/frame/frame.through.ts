// Links pressed in a page passed through play (#653; Justin, 2026-12-05: "Will the iframe automatically change or
// update its height whenever I click on a link... This would need to happen."). A link on the same site loads the next
// page through play too, so it is measured again when it loads; a link to another site opens in a new tab, since play
// cannot pass every site through. Where each link goes is `toThroughLink` in `site/site.through.ts`.
import { toThroughLink } from '../site/site.through';

/** Follows the links pressed in a passed-through page; what it returns stops following them. */
export function followThrough(doc: Document): () => void {
	const win = doc.defaultView;
	if (!win) return () => {};
	const onclick = (event: MouseEvent) => {
		if (event.defaultPrevented || event.button !== 0) return;
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		const target = event.target as Element | null;
		const link = target?.closest?.<HTMLAnchorElement>('a[href]');
		if (!link || link.hasAttribute('download')) return;
		const to = toThroughLink(link.getAttribute('href') ?? '', win.location.href);
		if (!to) return;
		event.preventDefault();
		event.stopPropagation();
		if (to.isAway || link.getAttribute('target') === '_blank')
			window.open(to.isAway ? to.href : link.href, '_blank', 'noopener');
		else win.location.assign(to.href);
	};
	doc.addEventListener('click', onclick, true);
	return () => doc.removeEventListener('click', onclick, true);
}
