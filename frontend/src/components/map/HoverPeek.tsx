import type { MapLayerMouseEvent } from "maplibre-gl";
import { useEffect, useMemo, useRef, useState } from "react";
import { Source } from "react-map-gl/maplibre";
import { LookMark } from "@/components/bookmarks/LookPicker";
import { useMeta } from "@/hooks/app/UseMeta";
import { useBookmarks } from "@/hooks/bookmarks/UseBookmarks";
import { useRouteGraph } from "@/hooks/map/UseGraph";
import { useMapLibre } from "@/hooks/map/UseMapLibre";
import { useMapView } from "@/hooks/map/UseMapView";
import { bookmarkLook } from "@/logic/BookmarkLook";
import { bookmarksOn } from "@/logic/BookmarkOf";
import { collection, EMPTY, line, point } from "@/logic/map/Features";
import { hoverLayers } from "@/logic/map/OverlayLayers";
import { STYLE_PX } from "@/logic/map/Sizes";
import { useAppStore } from "@/store/AppStore";
import { MapLayer } from "./layers/MapLayer";
import { mapLook, OneLineHeader, PathEnd, PathMark, PeekCard, useIconLabels } from "./MapTooltip";

/** The layers a map node is drawn in (the style picked shows one of them). */
const MAP_LAYERS = ["maps", "maps-square", "maps-icon"];
/** Screen px between the mouse and the tip. */
const OFF = 14;
/** Near the map's right or bottom edge (this many px of it), the tip goes to the mouse's other side. */
const FLIP_X = 320;
const FLIP_Y = 260;
/** The 3D view (no flat map layer to ask): how many screen px from the mouse a map's spot can be and still be the
 * one hovered. */
const REACH = 18;

/** The map whose spot on the screen is nearest a point, within `reach` px (`spots`: [id, x, y]); null: none. */
export function nearestSpot(spots: [number, number, number][], x: number, y: number, reach: number): number | null {
	let best: number | null = null;
	let bestD = reach;
	for (const [id, sx, sy] of spots) {
		const d = Math.hypot(sx - x, sy - y);
		if (d <= bestD) [best, bestD] = [id, d];
	}
	return best;
}

/**
 * Hover peek (MapLibre's "Create a hover effect" and "Display a popup on hover"): the map under the mouse glows, its
 * paths and the maps they go to light up in teal, and a tip by the mouse in the game's item tooltip look (user's
 * design: the header by the map's rarity and kind, its paths, its icons) names it, to read the atlas without clicking
 * every map. With no map mode on and no button held. Flat, the map drawn under the mouse; in 3D
 * (user: it didn't work there), the map whose spot is nearest the mouse on the screen, within REACH px.
 */
export function HoverPeek() {
	const map = useMapLibre();
	const { geo } = useMapView();
	const graph = useRouteGraph(true);
	const labels = useIconLabels();
	// a map, or a path (path: its id, the flat map only: user, paths need the same hover)
	const [hover, setHover] = useState<{ id: number; x: number; y: number; path?: boolean } | null>(null);
	// the selected map has no tip (its box says it), the others still do (user): a click selecting the map under the
	// mouse takes its tip away at once
	const selectedMap = useAppStore((s) => (s.selected?.kind === "node" ? s.selected.id : null));
	useEffect(() => {
		if (selectedMap !== null) setHover((h) => (h && !h.path && h.id === selectedMap ? null : h));
	}, [selectedMap]);

	const graphRef = useRef(graph);
	graphRef.current = graph;

	useEffect(() => {
		const layers = () => MAP_LAYERS.filter((id) => map.getLayer(id));
		// the maps near the ground under the mouse (a few REACH across, in atlas units there), put on the screen
		const spotNear = (x: number, y: number): number | null => {
			const g = graphRef.current;
			if (!g) return null;
			const here = map.unproject([x, y]);
			const side = map.unproject([x + REACH * 3, y]);
			const [ax, ay] = geo.toAtlas(here.lng, here.lat);
			const [bx, by] = geo.toAtlas(side.lng, side.lat);
			const r = Math.hypot(bx - ax, by - ay);
			if (!Number.isFinite(r)) return null; // (the sky, over the horizon)
			const spots = g.positions().flatMap(([id, [px, py]]): [number, number, number][] => {
				if (Math.hypot(px - ax, py - ay) > r) return [];
				const s = map.project(geo.toLngLat(px, py));
				return [[id, s.x, s.y]];
			});
			return nearestSpot(spots, x, y, REACH);
		};
		const move = (e: MapLayerMouseEvent) => {
			// not with a map mode on or a button held; not on the selected map (user: its box says it already)
			const st = useAppStore.getState();
			// only zoomed in, from where maps take their style (user: far out, the tips were too much)
			const near = geo.pxPerUnit(map.getZoom()) >= STYLE_PX;
			const calm = near && st.mode.kind === "normal" && !(e.originalEvent?.buttons ?? 0);
			const own = st.selected?.kind === "node" ? st.selected.id : null;
			const ownPath = st.selected?.kind === "path" ? st.selected.id : null;
			const flat = map.getPitch() <= 1 && layers().length > 0;
			let id: unknown = null;
			let path: unknown = null;
			if (calm && flat) id = map.queryRenderedFeatures(e.point, { layers: layers() })[0]?.properties?.id;
			else if (calm) id = spotNear(e.point.x, e.point.y);
			// off the maps, a path drawn under the mouse (a few px round it: a dashed line is thin)
			if (calm && flat && typeof id !== "number" && map.getLayer("paths")) {
				const box: [[number, number], [number, number]] = [
					[e.point.x - 4, e.point.y - 4],
					[e.point.x + 4, e.point.y + 4],
				];
				path = map.queryRenderedFeatures(box, { layers: ["paths"] })[0]?.properties?.id;
			}
			setHover((h) => {
				if (typeof id === "number" && id !== own) return { id, x: e.point.x, y: e.point.y };
				if (typeof path === "number" && path !== ownPath && graphRef.current?.pathEnds(path))
					return { id: path, x: e.point.x, y: e.point.y, path: true };
				return h ? null : h;
			});
		};
		const out = () => setHover(null);
		// zoomed out past it with the mouse still: the tip goes
		const zoomed = () => {
			if (geo.pxPerUnit(map.getZoom()) < STYLE_PX) setHover(null);
		};
		map.on("mousemove", move);
		map.on("mouseout", out);
		map.on("zoom", zoomed);
		// a right-click: the menu shows the tip itself (MapMenu)
		map.on("contextmenu", out);
		return () => {
			map.off("mousemove", move);
			map.off("mouseout", out);
			map.off("zoom", zoomed);
			map.off("contextmenu", out);
		};
	}, [map, geo]);

	const id = hover && !hover.path ? hover.id : null;
	const pathEnds = hover?.path ? graph?.pathEnds(hover.id) : undefined;
	const lit = useMemo(() => {
		if (pathEnds && graph) {
			// a path: lit end to end, both its maps ringed (none the "here" one)
			const [a, b] = pathEnds;
			return collection([
				line(graph.line([a, b]).map(([x, y]) => geo.toLngLat(x, y))),
				...[a, b].flatMap((n) => {
					const p = graph.at(n);
					return p ? [point(geo.toLngLat(p[0], p[1]), { id: n, here: false })] : [];
				}),
			]);
		}
		if (id === null || !graph?.has(id)) return EMPTY;
		const at = (n: number) => {
			const p = graph.at(n);
			return p ? geo.toLngLat(p[0], p[1]) : null;
		};
		const next = graph.neighbours(id);
		return collection([
			...next.map((n) => line(graph.line([id, n]).map(([x, y]) => geo.toLngLat(x, y)))),
			...[id, ...next].flatMap((n) => {
				const c = at(n);
				return c ? [point(c, { id: n, here: n === id })] : [];
			}),
		]);
	}, [id, pathEnds, graph, geo]);
	const specs = useMemo(() => hoverLayers(geo), [geo]);
	const icons = id !== null && graph ? graph.iconsOf(id) : [];
	// a bookmark on it: its mark in the header's left end (user)
	const marks = useBookmarks(true).data;
	const meta = useMeta().data;
	const at = id !== null ? graph?.at(id) : undefined;
	const group = at && marks ? marks.groups.find((g) => bookmarksOn([at], g.items).length) : undefined;
	const own = at && group ? bookmarksOn([at], group.items)[0] : undefined;
	const markLook =
		own && group ? bookmarkLook(own, { ...group, colour: group.colour || meta?.colours.bookmark || "#f0c419" }) : null;
	const look = id !== null && graph ? mapLook(icons, graph.countOf(id), graph.landmarkOf(id)) : null;
	// near the map's right or bottom edge, on the mouse's other side (it ran off the map)
	const box = map.getContainer();
	const flipX = !!hover && box.clientWidth > 0 && hover.x > box.clientWidth - FLIP_X;
	const flipY = !!hover && box.clientHeight > 0 && hover.y > box.clientHeight - FLIP_Y;

	return (
		<>
			<Source id="hover-peek" type="geojson" data={lit}>
				<MapLayer spec={specs.lines} />
				<MapLayer spec={specs.maps} />
				<MapLayer spec={specs.ring} />
			</Source>
			{hover && pathEnds && graph && (
				<div
					role="tooltip"
					className="pointer-events-none absolute z-30 w-max drop-shadow-[0_2px_8px_rgb(0_0_0/0.7)]"
					style={{
						left: flipX ? undefined : hover.x + OFF,
						right: flipX ? box.clientWidth - hover.x + OFF : undefined,
						top: flipY ? undefined : hover.y + OFF,
						bottom: flipY ? box.clientHeight - hover.y + OFF : undefined,
					}}
				>
					<OneLineHeader mark={<PathMark />}>Path</OneLineHeader>
					<div className="poe-tip-body flex flex-col items-center gap-0.5">
						{pathEnds.map((n) => (
							<PathEnd key={n} id={n} icons={graph.iconsOf(n)} landmark={graph.landmarkOf(n)} />
						))}
					</div>
				</div>
			)}
			{hover && look && (
				<div
					role="tooltip"
					className="pointer-events-none absolute z-30 w-max drop-shadow-[0_2px_8px_rgb(0_0_0/0.7)]"
					style={{
						left: flipX ? undefined : hover.x + OFF,
						right: flipX ? box.clientWidth - hover.x + OFF : undefined,
						top: flipY ? undefined : hover.y + OFF,
						bottom: flipY ? box.clientHeight - hover.y + OFF : undefined,
					}}
				>
					<PeekCard
						look={look}
						title={`Map #${hover.id}`}
						paths={graph ? graph.neighbours(hover.id).length : 0}
						icons={icons}
						labels={labels}
						mark={markLook ? <LookMark {...markLook} size={20} /> : undefined}
					/>
				</div>
			)}
		</>
	);
}
