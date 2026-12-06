<script
	lang="ts"
	module
>
	import type { EditType } from '#lib/app';

	/**
	 * How the Details map looks (#592, Justin, 2026-12-02): `blend`, the editor's own black with the map fading out on
	 * every side "so it blends in", or `dark`, the prototype's darker map in a box, kept to switch back to.
	 */
	export type PhotoMapLookType = 'blend' | 'dark';

	/** The look the Details map starts in. */
	export const PHOTO_MAP_LOOK: PhotoMapLookType = 'blend';

	/** Where a photo was taken, or was put by hand (#593). */
	export type PhotoMapPlaceType = { latitude: number; longitude: number };

	/** Another of the stage's attachments with a place, a small pin beside the one open (#593). */
	export type PhotoMapPinType = PhotoMapPlaceType & {
		id: string;
		src: string;
		edit?: EditType;
		kind?: 'photo' | 'pdf' | 'video';
	};

	// The map's helper script, made once and kept: the map library starts every map's helpers from it.
	let workerUrl: string | undefined;
</script>

<script lang="ts">
	// #592 (Justin, 2026-12-02, the "Photo Details" prototype's Main screen): the photo editor's Details Preview, in
	// the picture's place. A real map, MapLibre drawing OpenStreetMap from OpenFreeMap's dark style as the Dashboard's
	// does (lib/app/map/map-world.svelte), recoloured to the editor; the photo pinned where its file says it was taken, 100
	// pixels with 16-pixel corners and a tail to the spot, its type and date in the corners and a way to open the
	// place in a maps app. Drag and pinch move and zoom it. A file that says no place keeps its photo the same size
	// in the middle, marked "No map data found". OpenStreetMap's credit stays in a corner, as its guidelines ask.
	// #593 (Justin, 2026-12-02: a photo with no map data "can be placed on the map", several "to one spot"): the
	// stage's other attachments with a place stand on it as small pins, beside the photo with none, round them the
	// map starts, else round the project's city. While it is placed (the editor's Place, under the map), the photo
	// stands still in the middle and the map moves under it; the editor's Set Place takes the spot under its tail.
	import { PhotoPicture as Picture } from '#lib/app';
	import type { Attachment } from 'svelte/attachments';
	import type { Map as MapType, Marker as MarkerType } from 'maplibre-gl';
	import { onMount, untrack } from 'svelte';

	type MarkerClassType = typeof import('maplibre-gl').Marker;

	let {
		place,
		src,
		edit,
		kind = 'photo',
		type = '',
		date = '',
		link = '',
		isReading = false,
		look = PHOTO_MAP_LOOK,
		others = [],
		home,
		isPlacing = false,
		onpick
	}: {
		/** Where it was taken, or was put by hand; none when nobody knows. */
		place?: PhotoMapPlaceType;
		/** The picture on the pin. */
		src: string;
		edit?: EditType;
		kind?: 'photo' | 'pdf' | 'video';
		/** Its type, top left ("JPEG"), and when it was taken, bottom right. */
		type?: string;
		date?: string;
		/** A maps app's address for the place, top right. */
		link?: string;
		/** The file's details are still on their way. */
		isReading?: boolean;
		look?: PhotoMapLookType;
		/** The stage's other attachments with a place, as small pins. */
		others?: PhotoMapPinType[];
		/** Where the map starts when neither it nor the others have a place: the project's city. */
		home?: PhotoMapPlaceType;
		/** The map is being moved under the photo, to the spot. */
		isPlacing?: boolean;
		/** A tap on another's pin. */
		onpick?: (id: string) => void;
	} = $props();

	const STYLE = 'https://tiles.openfreemap.org/styles/dark';
	// Where the map waits with no place to show: the middle of the United States, the whole of it in view.
	const NOWHERE: [number, number] = [-95.7, 37.1];
	const STREET = 15.5;
	const COUNTRY = 3;
	// How close the map starts round one other photo, round a city, and at most round several.
	const NEAR = 14;
	const CITY = 11;
	const CLOSEST = 15;
	// The spot sits this far below the map's middle, so the photo standing on it is whole in a short map too.
	const LIFT = 60;
	// With no place, the others sit this far right of the middle, beside the photo rather than behind it.
	const ASIDE = 110;
	// Each look's colours: the ground, what is built on it, water, roads, borders and names.
	const LOOKS: Record<
		PhotoMapLookType,
		{ ground: string; land: string; water: string; road: string; border: string; name: string }
	> = {
		blend: {
			ground: '#05070b',
			land: '#0a0d13',
			water: '#0a1524',
			road: '#1a212b',
			border: '#202835',
			name: '#5b6575'
		},
		dark: {
			ground: '#0b1016',
			land: '#111821',
			water: '#0c2135',
			road: '#2b3441',
			border: '#2b3441',
			name: '#66717f'
		}
	};
	// The fade on every side of the blended map, so it runs out into the black: one way on the map's box, the other on
	// the map, the two together fading every edge (one fade each works in every browser, iPhone Safari too).
	const FADE_ACROSS = 'linear-gradient(to right, transparent, #000 14%, #000 86%, transparent)';
	const FADE_DOWN = 'linear-gradient(to bottom, transparent, #000 14%, #000 86%, transparent)';

	let node: HTMLDivElement | undefined = $state();
	let pin: HTMLDivElement | undefined = $state();
	// The map's pins and the map, once their code is here: the others' pins are put on it then.
	let Marker: MarkerClassType | undefined = $state.raw();
	let map: MapType | undefined = $state.raw();
	let marker: MarkerType | undefined;
	let isGone = false;
	const colours = $derived(LOOKS[look]);

	// The map's code loads only once Details are opened; its helper runs from its own text, as the Dashboard's does.
	onMount(() => {
		void Promise.all([
			import('maplibre-gl'),
			import('maplibre-gl/dist/maplibre-gl-worker.mjs?raw'),
			import('maplibre-gl/dist/maplibre-gl.css')
		]).then(([maplibre, worker]) => {
			if (isGone || !node) return;
			workerUrl ??= URL.createObjectURL(new Blob([worker.default], { type: 'text/javascript' }));
			maplibre.setWorkerUrl(workerUrl);
			const at = untrack(() => place);
			const target = new maplibre.Map({
				container: node,
				style: STYLE,
				center: at ? [at.longitude, at.latitude] : NOWHERE,
				zoom: at ? STREET : COUNTRY,
				attributionControl: false,
				dragRotate: false,
				pitchWithRotate: false,
				touchPitch: false
			});
			target.touchZoomRotate.disableRotation();
			target.on('style.load', () => recolour(target));
			if (pin) marker = new maplibre.Marker({ element: pin, anchor: 'bottom' });
			Marker = maplibre.Marker;
			map = target;
			untrack(follow);
		});
		return () => {
			isGone = true;
			marker?.remove();
			map?.remove();
		};
	});

	// Another attachment, its details or the others' arriving: the pin moves to its place, or leaves the map with
	// none, the map then round the others. Never while the map is being moved to a spot.
	$effect(() => {
		void place;
		void others;
		void home;
		void isPlacing;
		untrack(follow);
	});

	// Where the map was last put, so it moves only for a new place, never for the same one given again.
	let shownAt = '';
	let wasPlacing = false;
	// The map's middle sits this far down, so the spot under it is where the photo's pin stands; with no place, this
	// far right.
	const PADDING = { top: LIFT * 2, bottom: 0, left: 0, right: 0 };
	const BESIDE = { top: 0, bottom: 0, left: ASIDE * 2, right: 0 };

	function follow() {
		if (!map || !marker) return;
		// Placing starts where the photo is, or where the others are: under the photo's tail.
		if (isPlacing) {
			if (wasPlacing) return;
			wasPlacing = true;
			const { lng, lat } = map.getCenter();
			const center: [number, number] = place ? [place.longitude, place.latitude] : [lng, lat];
			map.jumpTo({ center, padding: PADDING });
			return;
		}
		if (wasPlacing) {
			wasPlacing = false;
			shownAt = '';
		}
		if (place) {
			const spot: [number, number] = [place.longitude, place.latitude];
			const at = `at ${spot}`;
			if (at === shownAt) return;
			shownAt = at;
			marker.setLngLat(spot).addTo(map);
			map.jumpTo({ center: spot, zoom: STREET, padding: PADDING });
			return;
		}
		const { center, zoom } = aroundOf(map);
		const at = `round ${center} ${zoom}`;
		if (at === shownAt) return;
		shownAt = at;
		marker.remove();
		map.jumpTo({ center, zoom, padding: BESIDE });
	}

	// Where a photo with no place waits: round the others with a place, else round the project's city, else the
	// whole country.
	function aroundOf(target: MapType): { center: [number, number]; zoom: number } {
		const spots = others.map((each): [number, number] => [each.longitude, each.latitude]);
		if (!spots.length && home) return { center: [home.longitude, home.latitude], zoom: CITY };
		if (!spots.length) return { center: NOWHERE, zoom: COUNTRY };
		const lngs = spots.map(([lng]) => lng);
		const lats = spots.map(([, lat]) => lat);
		const west = Math.min(...lngs);
		const east = Math.max(...lngs);
		const south = Math.min(...lats);
		const north = Math.max(...lats);
		const center: [number, number] = [(west + east) / 2, (south + north) / 2];
		if (spots.length === 1 || (west === east && south === north)) return { center, zoom: NEAR };
		const camera = target.cameraForBounds(
			[
				[west, south],
				[east, north]
			],
			{ padding: { top: 40, bottom: 40, left: ASIDE * 2 + 40, right: 40 } }
		);
		return { center, zoom: Math.min(CLOSEST, camera?.zoom ?? NEAR) };
	}

	/**
	 * The spot under the photo's tail, to six places (about ten centimetres), for the editor's Set Place: the map stays
	 * where it is as the photo is put there.
	 */
	export function takeSpot(): PhotoMapPlaceType | undefined {
		if (!map) return undefined;
		const { lng, lat } = map.getCenter();
		const at = { latitude: Math.round(lat * 1e6) / 1e6, longitude: Math.round(lng * 1e6) / 1e6 };
		shownAt = `at ${[at.longitude, at.latitude]}`;
		wasPlacing = false;
		marker?.setLngLat([at.longitude, at.latitude]).addTo(map);
		return at;
	}

	// Another's small pin, on the map once it is here, off it when that attachment leaves.
	function pinAt(spot: [number, number]): Attachment<HTMLElement> {
		return (element) => {
			if (!Marker || !map) return;
			const other = new Marker({ element, anchor: 'bottom' }).setLngLat(spot).addTo(map);
			return () => other.remove();
		};
	}

	// The style's own colours, set to the look's: names of places kept quiet, of roads, water and shops left off.
	function recolour(target: MapType) {
		for (const layer of target.getStyle().layers ?? []) {
			const { id, type: kindOf } = layer;
			const isWater = /water|ocean|sea|river|lake/.test(id);
			if (kindOf === 'background') target.setPaintProperty(id, 'background-color', colours.ground);
			else if (kindOf === 'fill')
				target.setPaintProperty(id, 'fill-color', isWater ? colours.water : colours.land);
			else if (kindOf === 'line')
				target.setPaintProperty(
					id,
					'line-color',
					isWater ? colours.water : /boundary|admin/.test(id) ? colours.border : colours.road
				);
			else if (kindOf === 'symbol') {
				if (/highway|road|shield|airport|water|poi|transit|rail/.test(id))
					target.setLayoutProperty(id, 'visibility', 'none');
				else {
					target.setPaintProperty(id, 'text-color', colours.name);
					target.setPaintProperty(id, 'text-halo-color', colours.ground);
				}
			}
		}
	}
</script>

{#snippet card(isPinned: boolean)}
	<span
		class="relative block size-[100px] overflow-hidden rounded-2xl bg-base-600 shadow-[0_10px_30px_rgb(0_0_0/0.55)] ring-2 {isPinned
			? 'ring-surface'
			: 'ring-on-shade/40'}"
	>
		{#if src}
			<Picture
				{src}
				{edit}
				class="pointer-events-none size-full"
			/>
		{/if}
		{#if kind === 'video'}
			<span
				class="absolute top-1/2 left-1/2 grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-on-shade/90 text-secondary"
				><span class="icon-[mdi--play] size-4"></span></span
			>
		{/if}
	</span>
{/snippet}

<!-- The photo on its tail, standing on the spot. -->
{#snippet standing()}
	<div class="flex flex-col items-center">
		{@render card(true)}
		<span class="-mt-px size-0 border-x-8 border-t-[10px] border-x-transparent border-t-surface"
		></span>
		<span class="mt-0.5 size-2.5 rounded-full bg-label-sky-400 shadow-[0_0_0_3px_rgb(5_7_11/0.7)]"
		></span>
	</div>
{/snippet}

{#snippet chip(icon: string, words: string, where: string)}
	<span
		class="absolute {where} flex items-center gap-1 rounded-full bg-shade/70 px-2 py-1 text-[11px] leading-none font-semibold text-on-shade backdrop-blur"
		><span class="{icon} size-3.5 shrink-0"></span>{words}</span
	>
{/snippet}

<div
	class="absolute overflow-hidden {look === 'dark' ? 'inset-x-3 inset-y-1 rounded-2xl' : 'inset-0'}"
	style:background-color={colours.ground}
	role="region"
	aria-label="Map"
	data-photo-map={look}
>
	<!-- The map library sets its own box's position, so the map fills a box of its own. -->
	<div
		class="absolute inset-0"
		style:mask-image={look === 'blend' ? FADE_ACROSS : undefined}
		style:-webkit-mask-image={look === 'blend' ? FADE_ACROSS : undefined}
	>
		<div
			bind:this={node}
			class="size-full"
			style:mask-image={look === 'blend' ? FADE_DOWN : undefined}
			style:-webkit-mask-image={look === 'blend' ? FADE_DOWN : undefined}
		></div>
	</div>

	<!-- The pin, which the map carries to the place: the photo, and a tail to the spot. Hidden while it is moved. -->
	<div class="hidden">
		<div
			bind:this={pin}
			class="pointer-events-none z-10 {isPlacing ? 'invisible' : ''}"
			data-pin
		>
			{@render standing()}
		</div>
		<!-- The others with a place, small, each its own way to it. -->
		{#each others as each (each.id)}
			<div>
				<button
					type="button"
					class="flex flex-col items-center opacity-90 transition hover:opacity-100 {isPlacing
						? 'pointer-events-none'
						: ''}"
					aria-label="Go to {each.kind === 'pdf'
						? 'the PDF'
						: each.kind === 'video'
							? 'the video'
							: 'the photo'} placed here"
					data-pin-other={each.id}
					onclick={() => onpick?.(each.id)}
					{@attach pinAt([each.longitude, each.latitude])}
				>
					<span
						class="relative block size-9 overflow-hidden rounded-lg bg-base-600 shadow-[0_6px_16px_rgb(0_0_0/0.5)] ring-2 ring-on-shade/70"
					>
						{#if each.src}
							<Picture
								src={each.src}
								edit={each.edit}
								class="pointer-events-none size-full"
							/>
						{/if}
					</span>
					<span
						class="-mt-px size-0 border-x-[5px] border-t-[6px] border-x-transparent border-t-on-shade/70"
					></span>
				</button>
			</div>
		{/each}
	</div>

	{#if isPlacing}
		<!-- Being placed: the photo held still, its tail on the spot the map is moved under. -->
		<div
			class="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-full"
			style:top="calc(50% + {LIFT}px)"
			data-pin-placing
		>
			{@render standing()}
		</div>
	{:else if !place}
		<!-- No place: the photo stays the same size in the middle, off the map. -->
		<div
			class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2.5"
		>
			{@render card(false)}
			<span
				class="flex items-center gap-1 rounded-full bg-shade/70 px-2.5 py-1 text-xs font-semibold text-neutral-300"
				><span
					class="{isReading
						? 'icon-[svg-spinners--ring-resize]'
						: 'icon-[mdi--map-marker-off-outline]'} size-4"
				></span>{isReading ? 'Reading the details' : 'No map data found'}</span
			>
		</div>
	{/if}

	{#if type && !isPlacing}
		{@render chip(
			kind === 'video'
				? 'icon-[mdi--video-outline]'
				: kind === 'pdf'
					? 'icon-[mdi--file-pdf-box]'
					: 'icon-[mdi--image-outline]',
			type,
			'top-3 left-3'
		)}
	{/if}
	{#if date && !isPlacing}
		{@render chip('icon-[mdi--calendar-clock]', date, 'right-3 bottom-3')}
	{/if}
	{#if place && link && !isPlacing}
		<a
			class="absolute top-3 right-3 grid size-8 place-items-center rounded-full bg-shade/70 text-on-shade backdrop-blur transition hover:bg-shade"
			href={link}
			target="_blank"
			rel="noopener noreferrer"
			aria-label="Open in Maps"
			title="Open in Maps"><span class="icon-[mdi--open-in-new] size-4"></span></a
		>
	{/if}
	<a
		class="absolute bottom-1 left-3 text-[9px] leading-4 text-neutral-500 hover:text-neutral-300"
		href="https://www.openstreetmap.org/copyright"
		target="_blank"
		rel="noreferrer">© OpenStreetMap</a
	>
</div>
