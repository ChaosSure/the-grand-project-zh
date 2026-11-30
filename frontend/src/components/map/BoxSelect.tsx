import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Source } from "react-map-gl/maplibre";
import { BookmarkAll } from "@/components/find/ResultRows";
import { Button } from "@/components/ui/button";
import type { ResultRow } from "@/domain/find/SearchResult";
import { useAppClient } from "@/hooks/app/UseAppClient";
import { useMeta } from "@/hooks/app/UseMeta";
import { useSettings } from "@/hooks/app/UseSettings";
import { useBookmarks } from "@/hooks/bookmarks/UseBookmarks";
import { useRouteGraph } from "@/hooks/map/UseGraph";
import { useMapLibre } from "@/hooks/map/UseMapLibre";
import { useMapView } from "@/hooks/map/UseMapView";
import { bookmarksOn } from "@/logic/BookmarkOf";
import { collection, EMPTY, point } from "@/logic/map/Features";
import { boxPickedLayer, pickedMapLayers } from "@/logic/map/OverlayLayers";
import { useAppStore } from "@/store/AppStore";
import { MapLayer, MapLayers } from "./layers/MapLayer";

/** Less than this many screen px across is a click, not a box. */
const LEAST = 6;

type Box = { x0: number; y0: number; x1: number; y1: number };

/** The maps whose spot on the screen is in a box (screen px, the map's own corner at 0, 0). */
export function mapsInBox(at: [number, number][], ids: number[], b: Box): number[] {
	const [l, r] = [Math.min(b.x0, b.x1), Math.max(b.x0, b.x1)];
	const [t, d] = [Math.min(b.y0, b.y1), Math.max(b.y0, b.y1)];
	return ids.filter((_, i) => at[i][0] >= l && at[i][0] <= r && at[i][1] >= t && at[i][1] <= d);
}

/**
 * Box select (MapLibre's "Select features with boxZoomEnd"): Shift-drag a box on the map to pick every map in it.
 * They are ringed, and a bar over the map's bottom says how many with Bookmark all (into a group), Un-bookmark all
 * (the bookmarks on them) and its x to let them go (Esc too: MapInteraction's, with every other selected map; and a
 * click on the ground, off the maps: MapInteraction). Shift-drag again for another box; Shift held, the map doesn't pan (MapPan) and MapLibre's own
 * Shift-drag zoom is off (AtlasMap).
 */
export function BoxSelect() {
	const map = useMapLibre();
	const { geo } = useMapView();
	const graph = useRouteGraph(true);
	const picked = useAppStore((s) => s.boxPicked);
	const setPicked = useAppStore((s) => s.setBoxPicked);
	const [box, setBox] = useState<Box | null>(null);

	useEffect(() => {
		const el = map.getCanvasContainer();
		let drag: Box | null = null;
		const local = (e: MouseEvent): [number, number] => {
			const r = el.getBoundingClientRect();
			return [e.clientX - r.left, e.clientY - r.top];
		};
		const down = (e: MouseEvent) => {
			if (e.button !== 0 || !e.shiftKey || useAppStore.getState().mode.kind !== "normal") return;
			e.preventDefault();
			const [x, y] = local(e);
			drag = { x0: x, y0: y, x1: x, y1: y };
			setBox(drag);
		};
		const move = (e: MouseEvent) => {
			if (!drag) return;
			const [x, y] = local(e);
			drag = { ...drag, x1: x, y1: y };
			setBox(drag);
		};
		const up = () => {
			const b = drag;
			drag = null;
			setBox(null);
			if (!b || !graph || Math.max(Math.abs(b.x1 - b.x0), Math.abs(b.y1 - b.y0)) < LEAST) return;
			const all = graph.positions();
			const at = all.map(([, [x, y]]) => {
				const p = map.project(geo.toLngLat(x, y));
				return [p.x, p.y] as [number, number];
			});
			setPicked(
				mapsInBox(
					at,
					all.map(([id]) => id),
					b,
				),
			);
		};
		el.addEventListener("mousedown", down);
		window.addEventListener("mousemove", move);
		window.addEventListener("mouseup", up);
		return () => {
			el.removeEventListener("mousedown", down);
			window.removeEventListener("mousemove", move);
			window.removeEventListener("mouseup", up);
		};
	}, [map, geo, graph, setPicked]);

	const { rings, rows } = useMemo(() => {
		if (!graph || !picked.length) return { rings: EMPTY, rows: [] as ResultRow[] };
		const at = picked.flatMap((id) => {
			const p = graph.at(id);
			return p ? [[id, p] as const] : [];
		});
		return {
			rings: collection(at.map(([id, [x, y]]) => point(geo.toLngLat(x, y), { id }))),
			rows: at.map(([id, [x, y]]): ResultRow => ({ kind: "node", id, label: `Map #${id}`, x, y })),
		};
	}, [graph, picked, geo]);
	const spec = useMemo(() => boxPickedLayer(geo), [geo]);
	const meta = useMeta().data;
	const style = useSettings()?.style;
	const app = useAppClient();
	const queryClient = useQueryClient();
	const askConfirm = useAppStore((s) => s.askConfirm);
	const showError = useAppStore((s) => s.showError);
	// the bookmarks on the picked maps: Un-bookmark all takes them off (user)
	const marks = useBookmarks(picked.length > 0).data;
	const onPicked = useMemo(
		() =>
			marks && graph && picked.length
				? bookmarksOn(
						picked.flatMap((id) => {
							const p = graph.at(id);
							return p ? [[p[0], p[1]] as [number, number]] : [];
						}),
						marks.groups.flatMap((g) => g.items),
					)
				: [],
		[marks, graph, picked],
	);
	const unBookmark = () =>
		askConfirm({
			title: "Un-bookmark all",
			text: `Remove the ${onPicked.length === 1 ? "bookmark" : `${onPicked.length} bookmarks`} on the picked maps?`,
			yes: "Remove",
			danger: true,
			onYes: () =>
				void app
					.deleteBookmarks(onPicked.map((b) => b.id))
					.then(() => {
						setPicked([]);
						return queryClient.invalidateQueries({ queryKey: ["bookmarks"] });
					})
					.catch(showError),
		});
	const mapSpecs = useMemo(
		() => (meta && style && picked.length ? pickedMapLayers(geo, meta, style, picked) : []),
		[geo, meta, style, picked],
	);

	return (
		<>
			<MapLayers specs={mapSpecs} />
			<Source id="box-picked" type="geojson" data={rings}>
				<MapLayer spec={spec} />
			</Source>
			{box && (
				<div
					data-testid="box-select"
					className="pointer-events-none absolute z-20 border-2 border-dashed border-[#4da3ff] bg-[#4da3ff]/10"
					style={{
						left: Math.min(box.x0, box.x1),
						top: Math.min(box.y0, box.y1),
						width: Math.abs(box.x1 - box.x0),
						height: Math.abs(box.y1 - box.y0),
					}}
				/>
			)}
			{picked.length > 0 && (
				// the game's look (user's pick: the framed bar, the atlas hover's grey label and white value)
				<div
					role="toolbar"
					aria-label="Maps picked"
					className="poe-panel poe-panel-sm absolute bottom-10 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 px-2.5 py-1 shadow-float"
				>
					<span className="poe-prop font-[Fontin_SmallCaps,Fontin,Palatino_Linotype,serif] whitespace-nowrap">
						Picked:{" "}
						<b>
							{picked.length} map{picked.length === 1 ? "" : "s"}
						</b>
					</span>
					{/* bookmarked, the maps picked let go and the bar with them (user: it stayed after) */}
					<BookmarkAll rows={rows} name="Picked" what="maps" onDone={() => setPicked([])} />
					{onPicked.length > 0 && (
						<Button
							size="xs"
							variant="destructive"
							title={`Remove the bookmarks on the picked maps (${onPicked.length})`}
							onClick={unBookmark}
						>
							Un-bookmark all
						</Button>
					)}
					<button
						type="button"
						aria-label="Let the picked maps go"
						title="Let them go (Esc)"
						onClick={() => setPicked([])}
						className="poe-close"
						style={{ width: 22, height: 22 }}
					/>
				</div>
			)}
		</>
	);
}
