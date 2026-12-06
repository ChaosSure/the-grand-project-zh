import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { AppQueryKeys } from "@/api/AppQueryKeys";
import { Section } from "@/components/common/Section";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAppClient } from "@/hooks/app/UseAppClient";
import { useAppState } from "@/hooks/app/UseAppState";
import { useAtlasActions } from "@/hooks/atlas/UseAtlasActions";
import { useTranslation } from "@/i18n/Locale";
import { useAppStoreCalm } from "@/store/AppStore";
import { plural } from "@/utils/Format";

/** Auto-add (the watched folder), the screenshots added lately and those waiting for a place. */
export function AutoAddTab() {
	const { t } = useTranslation();
	const app = useAppClient();
	const queryClient = useQueryClient();
	const state = useAppState().data;
	const actions = useAtlasActions();
	const s = useAppStoreCalm();
	// the picked waiting screenshot by its file: a list position pointed at another one once the list changed
	const [waitPath, setWaitPath] = useState<string | null>(null);
	if (!state) return null;
	const fail = (e: unknown) => s.showError(e);
	const refresh = () => queryClient.invalidateQueries({ queryKey: AppQueryKeys.state });
	const w = state.watch;
	const waitPick = waitPath === null ? -1 : state.waiting.findIndex((x) => x.path === waitPath);

	return (
		<div className="flex flex-col gap-5">
			<Section title={t("Auto-add")}>
				<Label className="font-normal">
					<Switch
						checked={w.on}
						disabled={!state.atlas}
						onCheckedChange={(on) => void app.setWatch(on).then(refresh).catch(fail)}
						aria-label={t("Add new screenshots automatically")}
					/>
					{t("Add new screenshots automatically")}
				</Label>
				<p className="text-xs break-all text-muted-foreground">
					{w.folder
						? `${w.picked ? "watching: " : "watching this atlas's folder: "}${w.folder}`
						: t("open an atlas first")}
				</p>
				<p className="text-xs text-muted-foreground">
					{t(
						"Set Steam to save screenshots in this folder while you map: each new one is added. One that might be wrong is shown on the map before it is added.",
					)}
				</p>
				<div className="flex flex-wrap gap-1.5">
					<Button
						size="xs"
						variant="outline"
						disabled={!state.atlas}
						onClick={() =>
							s.pickFiles({
								title: t("Folder your screenshots are saved to"),
								folders: true,
								start: w.folder,
								onPick: ([f]) => f && void app.setWatchFolder(f).then(refresh).catch(fail),
							})
						}
					>
						{t("Watch another folder…")}
					</Button>
					{w.picked && (
						<Button size="xs" variant="outline" onClick={() => void app.setWatchFolder(null).then(refresh).catch(fail)}>
							{t("Atlas folder")}
						</Button>
					)}
				</div>
			</Section>

			{s.mode.kind === "ghost" && (
				<div className="rounded border border-gold/60 p-2 text-xs text-gold">
					{s.mode.ghost.name}
					{t(": drag it roughly where it belongs, then press Enter or double-click (Esc cancels).")}
				</div>
			)}

			<Section
				title={t("Recently added")}
				actions={
					<Button size="xs" variant="outline" disabled={!state.undo.length || state.busy} onClick={() => askUndo()}>
						{t("Undo last add")}
					</Button>
				}
			>
				{!state.recent.length && <p className="text-muted-foreground">{t("Nothing added in this session yet.")}</p>}
				<ul className="max-h-56 overflow-y-auto rounded border font-mono text-xs">
					{state.recent.map((name, k) => (
						<li key={name}>
							<button
								type="button"
								className="w-full truncate px-2 py-0.5 text-left hover:bg-accent"
								onClick={() =>
									void app
										.gotoRecent(name)
										.then(({ centre }) => s.flyTo(centre[0], centre[1], 0.25))
										.catch(fail)
								}
							>
								{k === 0 ? t("NEWEST  ") : `${String(k).padStart(4)}    `}
								{name}
							</button>
						</li>
					))}
				</ul>
			</Section>

			<Section title={t("Waiting for a place")}>
				{!state.waiting.length ? (
					<p className="text-muted-foreground">{t("No screenshot is waiting.")}</p>
				) : (
					<>
						<ul className="max-h-48 overflow-y-auto rounded border text-xs">
							{state.waiting.map((wt, k) => (
								<li key={wt.path}>
									<button
										type="button"
										className={`w-full truncate px-2 py-0.5 text-left hover:bg-accent ${waitPick === k ? "bg-accent" : ""}`}
										onClick={() => setWaitPath(wt.path)}
									>
										{wt.name}{" "}
										<span className="text-muted-foreground">
											- {wt.tries ? t("waiting, tried {1}x", wt.tries) : t("queued")}
										</span>
									</button>
								</li>
							))}
						</ul>
						<div className="flex flex-wrap gap-1.5">
							<Button
								size="xs"
								variant="outline"
								disabled={waitPick < 0}
								onClick={() => void app.retryWaiting([waitPick]).catch(fail)}
							>
								{t("Retry")}
							</Button>
							<Button size="xs" variant="outline" onClick={() => void app.retryWaiting(null).catch(fail)}>
								{t("Retry all")}
							</Button>
							<Button
								size="xs"
								variant="outline"
								disabled={waitPick < 0}
								onClick={() =>
									waitPick >= 0 &&
									void app
										.takeWaiting(waitPick)
										.then(({ path }) => {
											setWaitPath(null);
											return actions.startGhost(path);
										})
										.catch(fail)
								}
							>
								{t("Place by hand")}
							</Button>
						</div>
						<p className="text-xs text-muted-foreground">
							{plural(state.waiting.length, "screenshot")} {t("waiting.")}
						</p>
					</>
				)}
			</Section>
		</div>
	);

	function askUndo() {
		const names = state?.undo.at(-1) ?? [];
		s.askConfirm({
			title: t("Undo last add"),
			text: t("Remove the screenshot(s) added last?\n\n{1}", names.join("\n")),
			yes: t("Undo"),
			onYes: () => void app.undo().catch(fail),
		});
	}
}
