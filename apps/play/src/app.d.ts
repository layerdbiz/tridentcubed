// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces

/// <reference types="unplugin-icons/types/svelte" />

declare global {
	/** Every component in the UI library, read from its source when play is built (vite.config.ts). */
	const __LIBRARY__: import('./lib/library/library').ComponentInfoType[];

	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
