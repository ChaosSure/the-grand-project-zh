import { useCallback } from "react";
import { useCloseTimelapse } from "@/hooks/replay/UseCloseTimelapse";
import { useAppStore } from "@/store/AppStore";

/** Start a group's bookmark tour; the timelapse, open, closes first (both take the camera and the map: user; the
 * timelapse opening ends a tour in turn, AppStore.setReplay). Not closed (the app's error shown), no tour. */
export function useStartTour(): (group: string) => Promise<void> {
	const closeTimelapse = useCloseTimelapse();
	const startTour = useAppStore((s) => s.startTour);
	return useCallback(
		async (group: string) => {
			if (useAppStore.getState().replay && !(await closeTimelapse())) return;
			startTour(group);
		},
		[closeTimelapse, startTour],
	);
}
