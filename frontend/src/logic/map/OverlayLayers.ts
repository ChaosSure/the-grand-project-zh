import type { ExpressionSpecification, FilterSpecification, LayerSpecification } from "maplibre-gl";
import type { Meta } from "@/domain/app/Meta";
import type { Geo } from "@/logic/Geo";
import { findRing, ringSymbol, visibility } from "./AtlasLayers";
import { ringTint } from "./RingTint";
import { nodeRadius, ringRadius, worldSize } from "./Sizes";

/**
 * The layers of what the page draws over the tiles, each over a GeoJSON source of the same name (the source a layer
 * names is the one the component drawing it fills). `on` shows or hides them.
 */
type Spec = LayerSpecification;

const hollow = (colour: string, width: number) => ({
	"circle-color": "rgba(0,0,0,0)",
	"circle-stroke-color": colour,
	"circle-stroke-width": width,
});

/** The selection: the game's favoured-map glow on a map node or an icon (user's pick), or a whole path lit up (as the
 * old window). */
export function selectionLayers(geo: Geo, meta: Meta, ringOn: boolean): Spec[] {
	const ring = ringSymbol("selected", "ring-selected", { source: "selected" }, geo);
	return [
		{
			id: "selected-path",
			type: "line",
			source: "selected-path",
			layout: { "line-cap": "round", "line-join": "round" },
			paint: { "line-color": meta.colours.select, "line-width": 4, "line-opacity": 0.95 },
		},
		{ ...ring, layout: { ...ring.layout, visibility: visibility(ringOn) } } as Spec,
	];
}

/** A search's results, ringed as Find's highlight is. */
export const hitLayers = (geo: Geo, meta: Meta): Spec[] => findRing("hits", { source: "hits" }, geo, meta);

/** The red mark of a go-to. */
export const gotoLayer = (): Spec => ({
	id: "goto",
	type: "circle",
	source: "goto",
	paint: { "circle-radius": 12, ...hollow("#ff4040", 3) },
});

/** The route: a green line edged in black (`route`) and its maps ringed (`route-nodes`). */
export function routeLayers(geo: Geo, on: boolean): { line: Spec[]; nodes: Spec; here: Spec } {
	const layout = { visibility: visibility(on), "line-cap": "round" as const, "line-join": "round" as const };
	return {
		line: [
			{
				id: "route-casing",
				type: "line",
				source: "route",
				layout,
				paint: { "line-color": "#000000", "line-width": 9, "line-opacity": 0.7 },
			},
			{ id: "route", type: "line", source: "route", layout, paint: { "line-color": "#7cff6b", "line-width": 5 } },
		],
		nodes: {
			id: "route-nodes",
			type: "circle",
			source: "route-nodes",
			layout: { visibility: visibility(on) },
			paint: { "circle-radius": ringRadius(geo, 1), ...hollow("#7cff6b", 3) },
		},
		// the map you are on, on a route tracked: filled, so it stands out from the rings still to run
		here: {
			id: "route-here",
			type: "circle",
			source: "route-here",
			layout: { visibility: visibility(on) },
			paint: {
				"circle-radius": ringRadius(geo, 1),
				"circle-color": "#7cff6b",
				"circle-opacity": 0.55,
				"circle-stroke-color": "#000000",
				"circle-stroke-width": 2,
			},
		},
	};
}

/** Hover peek (HoverPeek): the map under the mouse in the game's glow (user's pick: gembgroundglow), its paths and
 * the maps they go to lit in teal. */
export function hoverLayers(geo: Geo): { lines: Spec; maps: Spec; ring: Spec } {
	return {
		lines: {
			id: "hover-lines",
			type: "line",
			source: "hover-peek",
			filter: ["==", ["geometry-type"], "LineString"],
			layout: { "line-cap": "round", "line-join": "round" },
			paint: { "line-color": "#5dcaa5", "line-width": 4, "line-opacity": 0.9 },
		},
		// its neighbours: the gem glow in teal (user: teal is fine, but the right picture)
		maps: ringSymbol(
			"hover-maps",
			ringTint("#5dcaa5"),
			{ source: "hover-peek", filter: ["all", ["==", ["geometry-type"], "Point"], ["!", ["get", "here"]]] },
			geo,
		),
		ring: ringSymbol(
			"hover-ring",
			"ring-hover",
			{ source: "hover-peek", filter: ["all", ["==", ["geometry-type"], "Point"], ["get", "here"]] },
			geo,
		),
	};
}

/** A colour turned inside out (white <-> black, blue <-> orange), worked out by MapLibre from any colour value. */
export function invertColour(c: string | ExpressionSpecification): ExpressionSpecification {
	const rgba: ExpressionSpecification = ["to-rgba", ["to-color", c] as ExpressionSpecification];
	const ch = (i: number): ExpressionSpecification => ["-", 255, ["at", i, rgba]];
	return ["rgb", ch(0), ch(1), ch(2)];
}

/** The colour box select fills a picked map's centre with in the map icons style. */
export const PICKED_FILL = "#4da3ff";

/**
 * The maps a shift-drag box picked, drawn again over themselves so they stand out in every map style (user): in the
 * map icons style their centre filled; as circles or squares in the inverted colours, the fill's and (bordered) the
 * border's. Over the atlas's own map layer, only the picked ones.
 */
export function pickedMapLayers(geo: Geo, meta: Meta, style: Record<string, unknown>, ids: number[]): Spec[] {
	const size = Number(style.map_size) || 1;
	const statusColour = ["match", ["get", "status"], ...Object.entries(meta.colours.node).flat(), "#ffffff"];
	const mapColour = (typeof style.map_col === "string" && style.map_col ? style.map_col : statusColour) as
		| string
		| ExpressionSpecification;
	const solid = style.map_fill !== "bordered";
	const iconFill: ExpressionSpecification = [
		"case",
		["==", ["get", "fill"], ""],
		meta.colours.no_icon,
		["get", "fill"],
	];
	const border = solid
		? "#000000"
		: typeof style.map_border === "string" && style.map_border
			? style.map_border
			: mapColour;
	const fill = solid ? mapColour : iconFill;
	const from = {
		source: "atlas",
		"source-layer": "maps",
		filter: ["in", ["get", "id"], ["literal", ids]] as FilterSpecification,
	};
	const kind = style.map_style;
	if (kind === "map icons")
		return [
			{
				id: "box-picked-maps",
				type: "circle",
				...from,
				paint: { "circle-radius": nodeRadius(geo, size * 0.75), "circle-color": PICKED_FILL, "circle-opacity": 0.85 },
			},
		];
	if (kind === "squares")
		return [
			{
				id: "box-picked-maps",
				type: "symbol",
				...from,
				layout: {
					"icon-image": solid ? "node-square-solid" : "node-square",
					"icon-size": worldSize(geo, (16 * size) / 32, (7 * size) / 32, 13 / 8),
					"icon-allow-overlap": true,
					"icon-ignore-placement": true,
				},
				paint: { "icon-color": invertColour(solid ? fill : border) },
			},
		];
	return [
		{
			id: "box-picked-maps",
			type: "circle",
			...from,
			paint: {
				"circle-radius": nodeRadius(geo, size),
				"circle-color": invertColour(fill),
				"circle-stroke-width": solid ? 0.6 : 2,
				"circle-stroke-color": invertColour(border),
			},
		},
	];
}

/** The maps a shift-drag box picked (BoxSelect): the gem glow in blue (as the other rings: the game's glows). */
export const boxPickedLayer = (geo: Geo): Spec =>
	ringSymbol("box-picked", ringTint("#4da3ff"), { source: "box-picked" }, geo);

/** The screenshots added last, outlined, the newest brightest. */
export const recentLayer = (meta: Meta, on: boolean): Spec => ({
	id: "recent",
	type: "line",
	source: "recent",
	layout: { visibility: visibility(on) },
	paint: {
		"line-color": ["case", ["get", "picked"], "#ffffff", meta.colours.recent],
		"line-width": ["case", ["==", ["get", "age"], 0], 3, 2],
		"line-opacity": ["get", "opacity"],
	},
});

/** The bookmarks, as dots a little above their spot. */
/** A bookmark pin's radius in screen px: `size` times the pin's atlas units, growing with the zoom as the map's
 * icons do (user: the pins were tiny and didn't scale), from 3 px far out to twice its units close in. */
const pinRadius = (geo: Geo, meta: Meta, size: number) => worldSize(geo, meta.bookmark_pin * size, 3 * size, 2);

export const bookmarkLayer = (geo: Geo, meta: Meta, on: boolean, size = 1): Spec => {
	return {
		id: "bookmarks",
		type: "circle",
		source: "bookmarks",
		// the pin: for a bookmark without an icon, or round its icon (not a symbol's, nor one without a ring)
		filter: ["any", ["==", ["get", "icon"], ""], ["==", ["get", "ring"], true]],
		layout: { visibility: visibility(on) },
		paint: {
			// (a pin with an icon: a ring of its colour round it, the icon inside: bookmarkIconLayer)
			"circle-radius": pinRadius(geo, meta, size),
			// its own colour, else its group's (BookmarkLayer), else the page's
			"circle-color": ["coalesce", ["get", "colour"], meta.colours.bookmark],
			"circle-stroke-color": "#000000",
			"circle-stroke-width": 1.5,
		},
	};
};

/** The icons of bookmarks that have one (their own or their group's: user), on their pins. The pictures are the map
 * icons' (MapSprites loads one when it is first asked for). */
export const bookmarkIconLayer = (geo: Geo, meta: Meta, on: boolean, size = 1): Spec => ({
	id: "bookmark-icons",
	type: "symbol",
	source: "bookmarks",
	filter: ["!=", ["get", "icon"], ""],
	layout: {
		visibility: visibility(on),
		"icon-image": ["get", "icon"],
		// the pictures are 64 px: 0.8 of the pin's width, growing with it
		"icon-size": worldSize(geo, (1.6 * meta.bookmark_pin * size) / 64, (4.8 * size) / 64, 2),
		"icon-allow-overlap": true,
		"icon-ignore-placement": true,
	},
});

/** The saved routes shown (Bookmarks: a route's eye): their lines, dashed in the bookmarks' colour, a branch (a map
 * added off a route's side) in its own colour (user's sketch: the branch apart from the main path), under the route
 * being tracked. */
export const savedRouteLayer = (meta: Meta, on: boolean): Spec => ({
	id: "saved-routes",
	type: "line",
	source: "saved-routes",
	layout: { visibility: visibility(on), "line-cap": "round", "line-join": "round" },
	paint: {
		"line-color": ["case", ["get", "branch"], ROUTE_BRANCH, meta.colours.bookmark],
		"line-width": 3,
		"line-opacity": 0.85,
		"line-dasharray": [2, 1.5],
	},
});

/** A saved route's branches on the map. */
export const ROUTE_BRANCH = "#4dff6a"; // green, as in the user's sketch (a light blue was lost among the paths)

/** The saved route lit up (clicked in Bookmarks, or its maps being changed): the route planner's look, whatever the
 * switches and its eye say. */
export function litRouteLayers(geo: Geo): Spec[] {
	// the route planner's look (routeLayers), as every route shown (user: a saved route showed the old look): green
	// edged in black, its maps ringed; branches in their own green
	const lineOf: FilterSpecification = ["==", ["geometry-type"], "LineString"];
	const layout = { "line-cap": "round" as const, "line-join": "round" as const };
	return [
		{
			id: "route-lit-casing",
			type: "line",
			source: "route-lit",
			filter: lineOf,
			layout,
			paint: { "line-color": "#000000", "line-width": 9, "line-opacity": 0.7 },
		},
		{
			id: "route-lit",
			type: "line",
			source: "route-lit",
			filter: lineOf,
			layout,
			paint: { "line-color": ["case", ["get", "branch"], ROUTE_BRANCH, "#7cff6b"], "line-width": 5 },
		},
		{
			id: "route-lit-maps",
			type: "circle",
			source: "route-lit",
			filter: ["==", ["geometry-type"], "Point"],
			paint: { "circle-radius": ringRadius(geo, 1), ...hollow("#7cff6b", 3) },
		},
	];
}

/** The debug marks: lines between two maps (dashed for a missing path) and rings on the spot. */
export function markLayers(on: boolean): Spec[] {
	const layout = { visibility: visibility(on) };
	const lineOf = ["==", ["geometry-type"], "LineString"];
	return [
		{
			id: "marks-line",
			type: "line",
			source: "marks",
			filter: ["all", lineOf, ["!=", ["get", "kind"], "missing path"]],
			layout,
			paint: { "line-color": "#ff00ff", "line-width": 2 },
		},
		{
			id: "marks-dashed",
			type: "line",
			source: "marks",
			filter: ["all", lineOf, ["==", ["get", "kind"], "missing path"]],
			layout,
			paint: { "line-color": "#ff00ff", "line-width": 2, "line-dasharray": [1, 2] },
		},
		{
			id: "marks-point",
			type: "circle",
			source: "marks",
			filter: ["==", ["geometry-type"], "Point"],
			layout,
			paint: { "circle-radius": 9, ...hollow("#ff00ff", 2) },
		},
	] as Spec[];
}

/** The outline of the screenshot being placed by hand. */
export const ghostLineLayer = (): Spec => ({
	id: "ghost-line",
	type: "line",
	source: "ghost-line",
	paint: { "line-color": "#ffdc00", "line-width": 2 },
});

/** A question's screenshot, outlined (the dialog says so), and the maps it agrees with: what it would join (user:
 * it wasn't visible what it connected to). */
export const previewLayers = (): Spec[] => [
	{
		id: "preview-line",
		type: "line",
		source: "preview-line",
		paint: { "line-color": "#ffdc00", "line-width": 2, "line-dasharray": [3, 2] },
	},
	{
		id: "preview-agree",
		type: "circle",
		source: "preview-agree",
		paint: { "circle-radius": 9, ...hollow("#ffdc00", 2.5) },
	},
];

/** The screenshots coming in while the timelapse plays: only the current step's outline shows (by opacity, at once:
 * setting new outline data on every step was handled in the background and trailed the replay, user). */
export const outlineLayer = (step: number | null): Spec => ({
	id: "outline",
	type: "line",
	source: "outline",
	paint: {
		"line-color": "#ffffff",
		"line-width": 1.2,
		"line-opacity": step === null ? 0 : ["case", ["==", ["get", "step"], step], 0.9, 0],
	},
});
