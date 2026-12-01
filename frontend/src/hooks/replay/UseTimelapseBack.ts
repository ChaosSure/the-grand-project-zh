import { useEffect, useRef } from "react";
import { useAppClient } from "@/hooks/app/UseAppClient";
import { useAppState } from "@/hooks/app/UseAppState";
import { inTimelapseOrder } from "@/hooks/replay/TimelapseOrder";
import { useAppStore } from "@/store/AppStore";

/** A page loaded while the app has a timelapse open (reloaded, or crashed, with it open): it comes back, at its end as
 * when opened (user: a reload brings back what was on). Without it the app stayed in timelapse mode, refusing every
 * edit, with no timelapse on the page to close (app check). The app's own record says what is open: opening another
 * atlas closes it there, so one open is the open atlas's (a close dropped as stale can't leave one behind). Asked once
 * per page, first in the timelapse's order; not over one opened meanwhile. */
export function useTimelapseBack(): void {
	const app = useAppClient();
	const loaded = !!useAppState().data;
	const asked = useRef(false);
	useEffect(() => {
		if (!loaded || asked.current) return;
		asked.current = true;
		void inTimelapseOrder(async () => {
			const { setReplay, showError } = useAppStore.getState();
			try {
				const plan = await app.getReplay();
				if (plan && !useAppStore.getState().replay)
					setReplay({ plan, pos: plan.n_steps, playing: false, recording: false });
			} catch (e) {
				showError(e);
			}
		}, undefined);
	}, [loaded, app]);
}
