// Someone already signed in goes straight on to where they were going. Anyone else is signed out here, Log Out ends
// here too, and the browser is told to forget the files it kept (#481: a photo is kept on the device for good), so
// whoever uses this device next finds none of them.
import { redirect } from '@sveltejs/kit';
import { toNext } from '#lib/app/server/guard.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url, setHeaders }) => {
	if (locals.user) redirect(303, toNext(url.searchParams.get('next')));
	setHeaders({ 'clear-site-data': '"cache"' });
};
