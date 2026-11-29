// After the browser has drawn what the page holds now (#486): its next frame, then the moment after it, so work
// started here never holds up that drawing. The Loading screen waits for it, and so does the app's slow work that
// should come after a list is on screen.

/** Resolves once the browser has drawn its next frame. */
export function afterPaint(): Promise<void> {
	return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
}
