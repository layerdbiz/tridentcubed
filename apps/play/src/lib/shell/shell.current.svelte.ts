// Which options the open page shows (#342), so the menu can mark the file that is open. The board writes it as the
// controls change; the address alone cannot say it, because the board writes the address past the router.
const current = $state({ views: [] as string[] });

export function readViews(): string[] {
	return current.views;
}

export function setViews(views: string[]) {
	current.views = views;
}

/**
 * Where a site passed through play has gone since it opened: a link pressed inside it (#653; Justin, 2026-12-05:
 * the address should become oneezy.com/contact). Its frame says so, and the board writes it into play's address.
 */
const moved = $state({ to: '' });

export function readMoved(): string {
	return moved.to;
}

export function setMoved(to: string) {
	moved.to = to;
}
