/** The maps shown and the paths between them (routes are found on it). */
export interface Graph {
	nodes: GraphNode[];
	edges: GraphEdge[];
}

export interface GraphNode {
	id: number;
	x: number;
	y: number;
	icons: string[];
	status: string;
	/** How many icons it has, each one (icons: each type once): its rarity in the tooltip. */
	count?: number;
	/** The landmark it carries: its kind in the tooltip. */
	landmark?: { kind: string; name: string };
}

export interface GraphEdge {
	a: number;
	b: number;
	/** The path's id (the hover tip: a path drawn under the mouse). */
	id?: number;
	line?: [number, number][];
}
