// The App Workflow v3 poster on a page of its own, play.tridentcubed.com/workflow (#583): the prototype file sent
// exactly as it is, built once into a plain page. The shell shows the same file on its devices at /prototype/workflow.
import page from '../../prototypes/workflow/v3.html?raw';
import type { RequestHandler } from './$types';

export const prerender = true;

export const GET: RequestHandler = () =>
	new Response(page, { headers: { 'content-type': 'text/html; charset=utf-8' } });
