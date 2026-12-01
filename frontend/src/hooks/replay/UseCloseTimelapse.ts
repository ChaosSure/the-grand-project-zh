import { useCallback } from "react";
import { sameAtlas } from "@/api/Http";
import { useAppClient } from "@/hooks/app/UseAppClient";
import { useAppStore } from "@/store/AppStore";

/** Close the timelapse: the app's (the map shows everything again), then the page's (its panel ends a recording or an
 * export with it). Its tab's button, its panel's, and a bookmark tour starting (useStartTour) close it alike.
 * Resolves true once closed. False when the app couldn't (the error shown): it stays open on both sides, its button
 * there to try again (the page closed first left the app refusing edits with no timelapse to close: CodeRabbit). False
 * too when another atlas came in meanwhile: that closed it, and a timelapse open now is the new atlas's. */
export function useCloseTimelapse(): () => Promise<boolean> {
	const app = useAppClient();
	const setReplay = useAppStore((s) => s.setReplay);
	const showError = useAppStore((s) => s.showError);
	return useCallback(async () => {
		const same = sameAtlas();
		try {
			await app.closeReplay();
		} catch (e) {
			showError(e);
			return false;
		}
		if (!same()) return false;
		setReplay(null);
		return true;
	}, [app, setReplay, showError]);
}
