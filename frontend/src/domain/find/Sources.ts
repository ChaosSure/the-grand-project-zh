/** A screenshot that shows a spot (px, py: the spot in its pixels). Of a map: found, detection saw the map in it;
 * clear, found and the game's HUD doesn't cover its spot (the map shows clearly in it: user's split). */
export interface SourceShot {
	name: string;
	w: number;
	h: number;
	px: number;
	py: number;
	exists: boolean;
	found?: boolean;
	clear?: boolean;
}

/** Where the Screenshots window is for: a spot, and the map there (null: a spot on no map, its area alone). */
export interface SourcesSpot {
	at: [number, number];
	map: number | null;
}
