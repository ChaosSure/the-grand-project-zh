import { useCallback } from "react";
import { useAppClient } from "@/hooks/app/UseAppClient";
import { useRouteGraph } from "@/hooks/map/UseGraph";
import { useAppStore } from "@/store/AppStore";

/** Go to a map: the camera there and the map selected (a map named in the selected box, or the right-click menu's Go to
 * map: one way, each had its own). */
export function useGoToMap(): (id: number) => void {
	const app = useAppClient();
	const graph = useRouteGraph();
	const flyTo = useAppStore((s) => s.flyTo);
	const selectLoaded = useAppStore((s) => s.selectLoaded);
	const showError = useAppStore((s) => s.showError);
	return useCallback(
		(id: number) => {
			const p = graph?.at(id);
			if (p) flyTo(p[0], p[1], 1);
			selectLoaded(app.getInfo("node", id)).catch(showError);
		},
		[app, graph, flyTo, selectLoaded, showError],
	);
}
