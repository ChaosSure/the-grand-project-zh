import { useQueryClient } from "@tanstack/react-query";
import { Undo2Icon } from "lucide-react";
import { AppQueryKeys } from "@/api/AppQueryKeys";
import { sameAtlas } from "@/api/Http";
import tablet from "@/assets/tablet.png";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAppClient } from "@/hooks/app/UseAppClient";
import { useAppState } from "@/hooks/app/UseAppState";
import { useAtlasActions } from "@/hooks/atlas/UseAtlasActions";
import { useAtlases } from "@/hooks/atlas/UseAtlases";
import { localeOptions, setLocale, useTranslation } from "@/i18n/Locale";
import { useAppStoreCalm } from "@/store/AppStore";
import { MapTools } from "./MapTools";
import { UpdateButton } from "./UpdateButton";

/** The File and Atlas menus, and the buttons used most (undo, city biome lasso, replay). */
export function TopBar() {
	const { language, t } = useTranslation();
	const app = useAppClient();
	const queryClient = useQueryClient();
	const state = useAppState().data;
	const atlases = useAtlases();
	const actions = useAtlasActions();
	const s = useAppStoreCalm();
	const fail = (e: unknown) => s.showError(e);
	const open = !!state?.atlas;
	const busy = !!state?.busy;
	const refresh = () => queryClient.invalidateQueries({ queryKey: AppQueryKeys.state });
	// while adding runs it doesn't start: cancel, or queue it to start once adding is done (you)
	// the box and its Queue are for the atlas Fix seams was asked for: another opened meanwhile, nothing is queued
	// for it (the Queue went out with the new atlas's generation: CodeRabbit)
	const fixSeams = () => {
		const same = sameAtlas();
		return app
			.fixSeams()
			.then((r) => {
				if (!same()) return;
				if (r.adding)
					s.askConfirm({
						title: t("Fix seams"),
						text: t(
							"Adding is running. Fix seams can start once it is done (Stop fixing seams takes it off the queue).",
						),
						yes: t("Queue"),
						onYes: () => {
							if (same()) void app.fixSeams(true).then(refresh).catch(fail);
						},
					});
				else void refresh();
			})
			.catch(fail);
	};

	const undo = () =>
		s.askConfirm({
			title: t("Undo last add"),
			text: t("Remove the screenshot(s) added last?\n\n{1}", (state?.undo.at(-1) ?? []).join("\n")),
			yes: t("Undo"),
			onYes: () => void app.undo().catch(fail),
		});

	return (
		// its bottom edge the bar the map tools' stash tabs stand on (user's design: PoE's stash tabs), textured as they
		// are; on the panels' dark grain (Theme.css .poe-header)
		<header className="poe-header flex h-11 shrink-0 items-center gap-1.5 px-2 shadow-[0_1px_0_rgb(0_0_0/0.8)]">
			{/* its name as the game titles a tablet (user's mock-up): one line in the unique items' copper frame, the
			    in-game tablet the program is named after inside it */}
			<span className="poe-title mr-2 shrink-0">
				<img src={tablet} alt="" className="size-6" />
				{t("The Grand Project")}
			</span>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button size="sm" variant="ghost">
						{/* the game's own menu button (its HUD's: user) */}
						<span className="poe-hamburger" aria-hidden="true" />
						{t("File")}
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="start" className="w-64">
					<DropdownMenuItem onSelect={actions.askNewAtlas}>{t("New atlas…")}</DropdownMenuItem>
					<DropdownMenuItem onSelect={actions.askOpenAtlas}>{t("Open atlas…")}</DropdownMenuItem>
					<DropdownMenuItem onSelect={actions.askOpenFolder}>{t("Open a screenshot folder…")}</DropdownMenuItem>
					<DropdownMenuSeparator />
					<DropdownMenuItem disabled={busy} onSelect={actions.askAddScreenshots}>
						{t("Add screenshots…")}
					</DropdownMenuItem>
					<DropdownMenuItem disabled={!open} onSelect={actions.askPlaceByHand}>
						{t("Place a screenshot by hand…")}
					</DropdownMenuItem>
					<DropdownMenuSeparator />
					<DropdownMenuItem disabled={!open} onSelect={() => void app.saveAtlas().catch(fail)}>
						{t("Save")}
					</DropdownMenuItem>
					<DropdownMenuItem disabled={!open || !state?.atlas?.shots} onSelect={() => void app.exportPngs().catch(fail)}>
						{t("Export map PNGs")}
					</DropdownMenuItem>
					<DropdownMenuItem
						disabled={!open || busy || !state?.atlas?.shots}
						onSelect={() => state?.atlas && s.askRecheck(state.atlas.path)}
					>
						{t("Re-check the whole atlas")}
					</DropdownMenuItem>
					{/* screenshots safe to delete: copies kept, the detected ones moved to used/ (user's design) */}
					<DropdownMenuItem disabled={!open || busy || !state?.atlas?.shots} onSelect={() => s.askKeep(true)}>
						{t("Keep copies of the screenshots…")}
					</DropdownMenuItem>
					{state?.seams ? (
						<DropdownMenuItem onSelect={() => void app.stopSeams().catch(fail)}>
							{t("Stop fixing seams")}
						</DropdownMenuItem>
					) : (
						<DropdownMenuItem disabled={!open || !state?.atlas?.shots} onSelect={() => void fixSeams()}>
							{t("Fix seams (clean map)")}
						</DropdownMenuItem>
					)}
					<DropdownMenuSeparator />
					<DropdownMenuItem disabled={!open || busy} onSelect={() => void actions.closeAtlas()}>
						{t("Close atlas")}
					</DropdownMenuItem>
					<DropdownMenuItem
						onSelect={() =>
							s.askConfirm({
								title: t("Quit"),
								text: busy
									? t("Screenshots are still being processed: the step in progress is finished and saved first. Quit?")
									: t("Save and quit the app? (This page stops working until you start it again.)"),
								yes: t("Quit"),
								onYes: () => void app.quit().catch(fail),
							})
						}
					>
						{t("Quit the app")}
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button size="sm" variant="ghost">
						{state?.atlas ? t("Atlas: {1}", state.atlas.name) : t("Atlas")} ▾
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="start" className="w-64">
					{atlases.data?.map((a) => (
						<DropdownMenuSub key={a.json}>
							<DropdownMenuSubTrigger>{(a.open ? "● " : "   ") + a.name}</DropdownMenuSubTrigger>
							<DropdownMenuSubContent>
								<DropdownMenuItem disabled={a.open || busy} onSelect={() => void actions.openAtlas(a.json)}>
									{t("Open")}
								</DropdownMenuItem>
								<DropdownMenuItem
									disabled={busy}
									onSelect={() => void actions.openFolder(a.json.replace(/[\\/][^\\/]*$/, ""))}
								>
									{t("Add new screenshots from its folder")}
								</DropdownMenuItem>
								<DropdownMenuItem
									onSelect={() =>
										s.ask({
											title: t("Rename atlas"),
											label: t("Name in this list:"),
											value: a.name,
											onOk: (n) => void app.renameAtlas(a.json, n).catch(fail),
										})
									}
								>
									{t("Rename…")}
								</DropdownMenuItem>
								<DropdownMenuItem onSelect={() => s.askDeleteAtlas(a.json)}>{t("Remove / delete…")}</DropdownMenuItem>
							</DropdownMenuSubContent>
						</DropdownMenuSub>
					))}
					{!!atlases.data?.length && <DropdownMenuSeparator />}
					<DropdownMenuItem onSelect={actions.askOpenFolder}>
						{t("Add new atlas… (choose its screenshot folder)")}
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
			<span className="mx-1 h-5 w-px bg-border" />
			<Button
				size="sm"
				variant="ghost"
				disabled={!state?.undo.length || busy}
				onClick={undo}
				title={t("Undo last add")}
			>
				<Undo2Icon />
				{t("Undo")}
			</Button>
			{/* what a click on the map does (Biome select and Route were buttons of their own: user's design) */}
			<MapTools />
			<span className="flex-1" />
			{state?.atlas && (
				<span className="truncate text-xs text-muted-foreground max-[1500px]:hidden" title={state.atlas.path}>
					{t(
						"{1} maps · {2} icons · {3} landmarks · {4} screenshots",
						state.atlas.maps,
						state.atlas.icons,
						state.atlas.landmarks,
						state.atlas.shots,
					)}
				</span>
			)}
			{/* the version, and whether it is the latest (user's mockup: as Path of Building's update corner) */}
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button size="sm" variant="ghost" aria-label={t("Language")} title={t("Language")}>
						{localeOptions.find((option) => option.value === language)?.label} ▾
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end">
					{localeOptions.map(({ value, label }) => (
						<DropdownMenuItem key={value} lang={value} disabled={value === language} onSelect={() => setLocale(value)}>
							{label}
						</DropdownMenuItem>
					))}
				</DropdownMenuContent>
			</DropdownMenu>
			<UpdateButton />
		</header>
	);
}
