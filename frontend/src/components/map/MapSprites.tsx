import type { MapStyleImageMissingEvent } from "maplibre-gl";
import { useEffect, useRef } from "react";
import nodePicture from "@/assets/map_node_icon.webp";
import ringSelected from "@/assets/poe/atlasfavouredmapglow.png";
import ringHover from "@/assets/poe/gembgroundglow.png";
import ringSearch from "@/assets/poe/gembgroundglowsearch.png";
import { useAppClient } from "@/hooks/app/UseAppClient";
import { useSettings } from "@/hooks/app/UseSettings";
import { mapAlive, useMapLibre } from "@/hooks/map/UseMapLibre";
import { useMapView } from "@/hooks/map/UseMapView";
import { discImage, OWN_IMAGES, squareImage } from "@/logic/map/Pictures";
import { hexRgb, RING_TINT, tintPixels } from "@/logic/map/RingTint";
import { RING_PX } from "@/logic/map/Sizes";
import { symbolImage } from "@/logic/Symbols";

/**
 * The pictures the map's layers draw: its own (the squares map style, the game's map node picture) and the map
 * content icons'. An icon picture MapLibre asks for is handed out blank at once (styleimagemissing), and the real one
 * replaces it when it has come in (the tiles using it are laid out again: an update in place left the ones on screen
 * with the old picture). Another icon style or art loads every picture again.
 */
export function MapSprites() {
	const map = useMapLibre();
	const app = useAppClient();
	const { info } = useMapView();
	const style = String(useSettings()?.style.icon_style ?? "game art");
	const art = info.sprite.art;
	const S = info.sprite.size;
	const asked = useRef(new Set<string>()); // the pictures MapLibre asked for

	useEffect(() => {
		if (!map.hasImage("node-square")) map.addImage("node-square", squareImage(), { sdf: true });
		if (!map.hasImage("ring-disc")) map.addImage("ring-disc", discImage(RING_PX), { sdf: true });
		if (!map.hasImage("node-square-solid")) map.addImage("node-square-solid", squareImage(true), { sdf: true });
		void map
			.loadImage(nodePicture)
			.then((img) => {
				if (mapAlive(map) && !map.hasImage("node-picture")) map.addImage("node-picture", img.data);
			})
			.catch(() => undefined); // the "map icons" style then draws nothing
		// the map rings: the game's glows (hovered, selected, Find's results), each added RING_PX across whatever its
		// own size (its pixel ratio), so one icon-size draws them alike (Sizes.ringIconSize)
		for (const [name, url] of [
			["ring-hover", ringHover],
			["ring-selected", ringSelected],
			["ring-search", ringSearch],
		] as const)
			void map
				.loadImage(url)
				.then((img) => {
					if (mapAlive(map) && !map.hasImage(name))
						map.addImage(name, img.data, { pixelRatio: img.data.width / RING_PX });
				})
				.catch(() => undefined); // (no ring drawn)
	}, [map]);

	// the pictures in the current style replace the blank (or older) ones, several at once: another style or art loads
	// every picture again (the effect anew: the older one's late pictures are dropped by `live`, not by comparing a
	// ref made anew every render, which dropped pictures after any re-render: CodeRabbit)
	// coloured rings ("ring-tint:#rrggbb"): the gem glow in that colour, made when a layer first asks (blank until the
	// glow has loaded: then put in)
	useEffect(() => {
		let live = true;
		const glow = map.loadImage(ringHover).then((r) => r.data);
		const tinted = (name: string, img: HTMLImageElement | ImageBitmap) => {
			const rgb = hexRgb(name.slice(RING_TINT.length));
			const c = document.createElement("canvas");
			c.width = img.width;
			c.height = img.height;
			const ctx = c.getContext("2d");
			if (!rgb || !ctx) return null;
			ctx.drawImage(img, 0, 0);
			const px = ctx.getImageData(0, 0, c.width, c.height);
			return { width: c.width, height: c.height, data: new Uint8Array(tintPixels(px.data, rgb).buffer) };
		};
		const missing = (e: MapStyleImageMissingEvent) => {
			if (!e.id.startsWith(RING_TINT) || map.hasImage(e.id)) return;
			map.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) });
			void glow
				.then((img) => {
					const pic = tinted(e.id, img);
					if (!live || !pic || !mapAlive(map) || !map.hasImage(e.id)) return;
					map.removeImage(e.id);
					map.addImage(e.id, pic, { pixelRatio: pic.width / RING_PX });
				})
				.catch(() => undefined);
		};
		map.on("styleimagemissing", missing);
		return () => {
			live = false;
			map.off("styleimagemissing", missing);
		};
	}, [map]);

	useEffect(() => {
		let live = true;
		const loadPicture = (name: string) =>
			map.loadImage(app.spriteUrl(name, style, art)).then((r) => [name, r.data] as const);
		// replaced, not updated in place: updateImage reached only tiles laid out after it, and the ones on screen kept
		// the older picture, so the map showed the style picked before (user: "lagged behind by 1 step"; a size change,
		// laying the icons out again, put it right). A removed and added picture has MapLibre lay out again the tiles
		// that use it; all of a batch in one go, so that happens once (one by one, a new style took ~6 s to show).
		const put = (pics: (readonly [string, HTMLImageElement | ImageBitmap])[]) => {
			if (!live || !mapAlive(map)) return;
			for (const [name, data] of pics) {
				if (!map.hasImage(name)) continue;
				map.removeImage(name);
				map.addImage(name, data);
			}
		};
		// pictures MapLibre asks for while laying out: gathered for a moment, then put in together
		let waiting: (readonly [string, HTMLImageElement | ImageBitmap])[] = [];
		let timer: ReturnType<typeof setTimeout> | null = null;
		const missing = (e: MapStyleImageMissingEvent) => {
			if (OWN_IMAGES.has(e.id) || e.id.startsWith(RING_TINT) || map.hasImage(e.id)) return;
			// a bookmark's symbol in its colour ("sym:<name>:<colour>"): drawn here, not fetched
			if (e.id.startsWith("sym:")) {
				const pic = symbolImage(e.id);
				if (pic) map.addImage(e.id, pic);
				return;
			}
			map.addImage(e.id, { width: S, height: S, data: new Uint8Array(S * S * 4) });
			asked.current.add(e.id);
			loadPicture(e.id)
				.then((pic) => {
					waiting.push(pic);
					timer ??= setTimeout(() => {
						timer = null;
						const batch = waiting;
						waiting = [];
						put(batch);
					}, 50);
				})
				.catch(() => undefined); // no picture: it stays blank
		};
		map.on("styleimagemissing", missing);
		// another style or art: every picture asked for so far, all put in once they have all come
		const names = [...asked.current];
		if (names.length)
			void Promise.allSettled(names.map(loadPicture)).then((all) =>
				put(all.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []))),
			);
		return () => {
			live = false;
			if (timer) clearTimeout(timer);
			map.off("styleimagemissing", missing);
		};
	}, [map, app, S, style, art]);

	return null;
}
