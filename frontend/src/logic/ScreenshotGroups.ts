import type { SourceShot, SourcesSpot } from "@/domain/find/Sources";

/** One list of the Screenshots window: its heading, and its screenshots each with why it is there (or none). */
export interface ShotGroup {
	title: string;
	rows: { shot: SourceShot; why: string | null }[];
}

/** The Screenshots window's lists (user's split). Of a map: those that show it clearly (detection saw it, no HUD over
 * its spot), then the rest of its area, each saying why it isn't one: the HUD over it (detection missed it there too,
 * or saw it under the HUD), else not found (2's list, user: no screenshot twice). A spot on no map: its area alone, one
 * count. Each list best view first, as the app sends them. */
export function screenshotGroups(shots: SourceShot[], onMap: boolean): ShotGroup[] {
	if (!onMap) return [{ title: "Covers the area", rows: shots.map((shot) => ({ shot, why: null })) }];
	return [
		{ title: "Shows the map clearly", rows: shots.filter((s) => s.clear).map((shot) => ({ shot, why: null })) },
		{
			title: "Also in the area",
			rows: shots.filter((s) => !s.clear).map((shot) => ({ shot, why: shot.hud ? "under the HUD" : "not found" })),
		},
	];
}

/** The window's title, and its name in the Log tab: its spot (user: the place covers maps and areas alike). */
export function sourcesTitle(spot: SourcesSpot): string {
	return `Screenshots of ${spot.at[0].toFixed(0)}, ${spot.at[1].toFixed(0)}`;
}
