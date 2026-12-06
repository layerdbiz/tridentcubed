// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces

/// <reference types="unplugin-icons/types/svelte" />

declare global {
	/** Every component in the UI library, read from its source when play is built (vite.config.ts). */
	const __LIBRARY__: import('@layerd/tools/files.component').ComponentInfoType[];
	const __PROTOTYPES__: import('@layerd/tools/files.component').ComponentInfoType[];

	interface Window {
		/**
		 * Set by the shell on its own window (page.svelte): a small frame inside one of its frames joins the frames that
		 * move together (sync.ts) by calling it with its page and its group.
		 */
		playJoin?: (doc: Document, group: string) => () => void;
	}

	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
