import { useMemo } from "react";
import { useAppClient } from "@/hooks/app/UseAppClient";
import { useAppStore } from "@/store/AppStore";

/** A question asked before removing: its title, text and the yes button's word. */
export type RemoveAsk = { title: string; text: string; yes: string };

/**
 * The bookmark changes the map offers (the selected box, the right-click menu, box select's bar), done one way: asked
 * first where they remove, an error shown; the list, the map and the details follow by themselves (the app's
 * "bookmarks" event refreshes them: each place refreshed them by hand as well, self review).
 */
export function useBookmarkActions() {
	const app = useAppClient();
	const askConfirm = useAppStore((s) => s.askConfirm);
	const showError = useAppStore((s) => s.showError);
	return useMemo(
		() => ({
			/** Remove bookmarks after asking; `done` once they are gone. */
			remove: (ids: number[], ask: RemoveAsk, done?: () => void) =>
				askConfirm({
					...ask,
					danger: true,
					onYes: () =>
						void app
							.deleteBookmarks(ids)
							.then(() => done?.())
							.catch(showError),
				}),
			/** Hide a bookmark, or show it again. */
			toggle: (id: number) => void app.toggleBookmark(id).catch(showError),
		}),
		[app, askConfirm, showError],
	);
}
