import { prerender } from '$app/server';
import { toPicturesLighter } from '#lib/app/pictures/pictures.utils.js';

export interface TeamMember {
	id: string;
	title: string;
	subtitle: string;
	image: string;
	icon: string; // Changed from linkedin to icon to match Card component
}

export const getTeamData = prerender(
	async () => {
		try {
			const response = await fetch(
				'https://sheetari.oneezy.deno.net/1BT2OPDOA-sEIF-JkyikVrB3StvsfdJNAnP4ih9bHhj4/team'
			);

			if (!response.ok) {
				console.warn(`Failed to fetch team: ${response.status}`);
				return [];
			}

			const data = await response.json();

			// Map the API data to match the expected Card component structure
			const validMembers = data.map((member: any): TeamMember => ({
				id: member.id,
				title: member.name, // API 'name' maps to Card 'title'
				subtitle: member.title, // API 'title' maps to Card 'subtitle'
				image: toPicturesLighter(member.src ?? ''), // API 'src' maps to Card 'image', a heavy one as its lighter copy (#574)
				icon: member.linkedin // API 'linkedin' maps to Card 'icon' (for LinkedIn URL)
			}));

			return validMembers;
		} catch (error) {
			// Return empty array as fallback to prevent build crashes
			console.warn(`Team fetch error during prerender: ${error}`);
			return [];
		}
	},
	{
		// This is crucial for no-argument prerender functions
		inputs: () => [undefined]
	}
);
