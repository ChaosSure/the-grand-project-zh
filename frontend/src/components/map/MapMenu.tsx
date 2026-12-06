import { useQueryClient } from "@tanstack/react-query";
import { AppQueryKeys } from "@/api/AppQueryKeys";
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
import type { Meta } from "@/domain/app/Meta";
import type { ItemInfo } from "@/domain/map/ItemInfo";
import { useAppClient } from "@/hooks/app/UseAppClient";
import { logOnPage } from "@/hooks/app/UsePageLog";
import { useBookmarkActions } from "@/hooks/bookmarks/UseBookmarkActions";
import { useDebugMarks } from "@/hooks/debug/UseDebugMarks";
import { useGoToMap } from "@/hooks/map/UseGoToMap";
import { useRoutes } from "@/hooks/map/UseRoutes";
import { useTranslation } from "@/i18n/Locale";
import { bookmarkOf, newBookmark } from "@/logic/BookmarkOf";
import type { Point } from "@/logic/Geo";
import { infoLook } from "@/logic/MapRarity";
import { useAppStoreCalm, useEditsRefused } from "@/store/AppStore";
import { BookmarkMark } from "./BookmarkMark";
import { PeekCard } from "./MapTooltip";
import { deleteMapText } from "./SelectionBox";

interface Props {
	x: number;
	y: number;
	at: Point;
	hit: ItemInfo | null;
	meta: Meta;
	debug: boolean;
	onClose: () => void;
}

/** The right-click menu: bookmarks, screenshots of the spot, routes, maps deleted or added, landmark and city edits,
 * debug marks. On a map, its tip on top (user: the tip and the right-click menu, a small left-click + gear). */
export function MapMenu({ x, y, at, hit, meta, debug, onClose }: Props) {
	const { t } = useTranslation();
	const app = useAppClient();
	const s = useAppStoreCalm();
	const routes = useRoutes();
	const node = hit?.kind === "node" ? hit.id : (hit?.node ?? null);
	const peek = hit?.kind === "node" ? <MenuPeek hit={hit} /> : null;
	// the bookmark this is, or the one on this map (user: a bookmarked map offered to bookmark it again, and had no
	// way to remove it)
	// (an icon has no bookmark of its own to edit: its map has; user)
	const icon = hit?.kind === "icon";
	const mark = icon ? null : bookmarkOf(hit);
	const goToMap = useGoToMap();
	const bookmarks = useBookmarkActions();
	const viewOnly = useEditsRefused() !== null; // (the timelapse in view: its edits left out)

	const run = (fn: () => Promise<unknown>) => () => {
		fn().catch((e) => s.showError(e));
	};
	// a map deleted by hand (user: ghost maps from detection could not be taken away); its landmark goes with it
	const deleteMap = () =>
		hit?.kind === "node" &&
		s.askConfirm({
			title: t("Delete map"),
			text: deleteMapText(hit),
			yes: t("Delete map"),
			danger: true,
			onYes: run(() => app.editMap(hit.x, hit.y, "remove")),
		});
	// a map added by hand where the detector missed one (user), plain or with a landmark on it
	const addKinds = ["Map", ...meta.landmark_kinds.filter((k) => k !== "Locked stronghold")];

	return (
		<DropdownMenu open onOpenChange={(open) => !open && onClose()}>
			<DropdownMenuTrigger asChild>
				<span className="pointer-events-none absolute size-px" style={{ left: x, top: y }} />
			</DropdownMenuTrigger>
			<DropdownMenuContent
				align="start"
				className={peek ? "w-max max-w-96 min-w-60" : "w-60"}
				// what was chosen goes in the log (user: I'm here and Route here left no line of their own); submenus
				// open, they aren't a choice
				onClickCapture={(e) => {
					const item = (e.target as HTMLElement).closest("[role=menuitem]");
					if (!item || item.hasAttribute("aria-haspopup")) return;
					const on = hit ? hit.title : `the spot (${Math.round(at[0])}, ${Math.round(at[1])})`;
					// (the choice first, what it was on after: a map's title has a colon of its own: app check)
					logOnPage(app, [`Right-click menu: ${item.textContent?.replace(/^● /, "")} (on ${on})`]);
				}}
			>
				{peek && <div className="-mx-1 -mt-1 mb-1">{peek}</div>}
				{/* (while the timelapse is open, no edit: it only shows the atlas, user) */}
				{mark ? (
					!viewOnly && (
						<>
							<DropdownMenuItem onSelect={() => s.editBookmark(mark)}>{t("Edit bookmark…")}</DropdownMenuItem>
							<DropdownMenuItem
								variant="destructive"
								onSelect={() =>
									bookmarks.remove([mark.id as number], {
										title: t("Remove bookmark"),
										text: t('Remove the bookmark "{1}"?', mark.name),
										yes: t("Remove"),
									})
								}
							>
								{t("Remove bookmark")}
							</DropdownMenuItem>
						</>
					)
				) : icon && hit?.bookmark_of && node !== null ? (
					<DropdownMenuItem onSelect={() => goToMap(node)}>
						{t("Go to map #")}
						{node}
					</DropdownMenuItem>
				) : viewOnly ? null : hit && hit.kind !== "path" ? (
					<DropdownMenuItem onSelect={() => s.editBookmark(newBookmark(hit, at))}>
						{t("Bookmark this…")}
					</DropdownMenuItem>
				) : (
					<DropdownMenuItem onSelect={() => s.editBookmark(newBookmark(null, at))}>
						{t("Add bookmark here…")}
					</DropdownMenuItem>
				)}
				{/* (on a map: its own screenshots, from its spot, as its box's Screenshots; user's split. On a bookmark: its
				    own spot, as its box's: its pin is drawn above it, the click's spot was off, app check) */}
				<DropdownMenuItem
					onSelect={() =>
						hit?.kind === "node"
							? s.showSources([hit.x, hit.y], hit.id)
							: s.showSources(hit?.kind === "bookmark" ? [hit.x, hit.y] : at)
					}
				>
					{t("Screenshots of this spot")}
				</DropdownMenuItem>
				{/* (not on an icon: its map is where you go and where you are: user; none in the timelapse, as edits:
				    user, a route or your position there would conflict) */}
				{node !== null && !icon && !viewOnly && (
					<>
						<DropdownMenuSeparator />
						{routes.player?.node === node ? (
							<DropdownMenuItem onSelect={routes.clearPlayer}>{t("I'm not here")}</DropdownMenuItem>
						) : (
							<DropdownMenuItem onSelect={() => routes.setPlayer(node)}>{t("I'm here")}</DropdownMenuItem>
						)}
						<DropdownMenuItem onSelect={() => routes.routeTo(node)}>{t("Route here")}</DropdownMenuItem>
					</>
				)}
				{hit?.kind === "node" && !hit.removed && !viewOnly && (
					<>
						<DropdownMenuSeparator />
						<DropdownMenuItem variant="destructive" onSelect={deleteMap}>
							{t("Delete map")}
						</DropdownMenuItem>
					</>
				)}
				{/* on empty ground or a path only: an icon, a pin or a landmark stand on a map (refused: self review) */}
				{(!hit || hit.kind === "path") && !viewOnly && (
					<>
						<DropdownMenuSeparator />
						<DropdownMenuSub>
							<DropdownMenuSubTrigger>{t("Add here")}</DropdownMenuSubTrigger>
							<DropdownMenuSubContent>
								{addKinds.map((k) => (
									<DropdownMenuItem
										key={k}
										onSelect={run(() => app.editMap(at[0], at[1], "add", k === "Map" ? "" : k))}
									>
										{k}
									</DropdownMenuItem>
								))}
							</DropdownMenuSubContent>
						</DropdownMenuSub>
					</>
				)}
				{!viewOnly && <MapEditItems hit={hit} at={at} meta={meta} debug={debug} bookmark={false} />}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

/**
 * A map's (or a landmark's, a path's) edit items: what it is (a landmark kind, normal map, city type), and the debug
 * marks. In the right-click menu, and in the selected box's gear menu (user: the box's edit functions, the right-click
 * menu's others being in the box already).
 */
export function MapEditItems({
	hit,
	at,
	meta,
	debug,
	bookmark = true,
}: {
	hit: ItemInfo | null;
	at: Point;
	meta: Meta;
	debug: boolean;
	/** Its bookmark's Edit / Remove too (the gear: user, there was no Remove bookmark on a clicked map; the
	 * right-click menu has them at its top). */
	bookmark?: boolean;
}) {
	const { t } = useTranslation();
	const app = useAppClient();
	const queryClient = useQueryClient();
	const s = useAppStoreCalm();
	const node = hit?.kind === "node" ? hit.id : (hit?.node ?? null);
	const reasons: Record<string, string[]> = useDebugMarks(debug).data?.reasons ?? {};
	const run = (fn: () => Promise<unknown>) => () => {
		fn().catch((e) => s.showError(e));
	};
	// the landmark this is, or the one on this map: a click on a landmark selects its map, whose menu could only
	// make it a landmark, never back (user: false Cities that couldn't be made normal maps)
	const lm = hit?.kind === "landmark" ? hit : (hit?.on_landmark ?? null);
	const removed = hit?.kind === "landmark" && !!hit.removed;
	const deleteLandmark = (what: string) =>
		lm &&
		s.askConfirm({
			title: what,
			text: t(
				"Make this {1} a normal map? (Kept in the atlas: Layers > Removed shows it; right-click it to bring it back.)",
				lm.title,
			),
			yes: t("Normal map"),
			danger: true,
			onYes: run(() => app.setLandmark(lm.x, lm.y, "")),
		});
	const withNote = (title: string, fn: (note: string) => Promise<unknown>) => () =>
		s.ask({
			title: t("Debug mark"),
			label: t("{1} - note (optional)", title),
			value: "",
			onOk: (note) => void fn(note).catch(s.showError),
		});
	const refreshDebug = () => queryClient.invalidateQueries({ queryKey: AppQueryKeys.debug });
	const mark = bookmark ? bookmarkOf(hit) : null;
	const bookmarks = useBookmarkActions();

	return (
		<>
			{mark?.id != null && (
				<>
					<DropdownMenuItem onSelect={() => s.editBookmark(mark)}>{t("Edit bookmark…")}</DropdownMenuItem>
					<DropdownMenuItem
						variant="destructive"
						onSelect={() =>
							bookmarks.remove([mark.id as number], {
								title: t("Remove bookmark"),
								text: t('Remove the bookmark "{1}"?', mark.name),
								yes: t("Remove"),
							})
						}
					>
						{t("Remove bookmark")}
					</DropdownMenuItem>
				</>
			)}
			{lm && (
				<>
					<DropdownMenuSeparator />
					<DropdownMenuSub>
						<DropdownMenuSubTrigger>
							{hit?.kind === "node" ? t("This map is a…") : t("Change to")}
						</DropdownMenuSubTrigger>
						<DropdownMenuSubContent>
							{meta.landmark_kinds.map((k) => (
								<DropdownMenuItem key={k} onSelect={run(() => app.setLandmark(lm.x, lm.y, k))}>
									{k === lm.landmark_kind && !removed ? `● ${k}` : k}
								</DropdownMenuItem>
							))}
							{!removed && (
								<>
									<DropdownMenuSeparator />
									<DropdownMenuItem onSelect={() => deleteLandmark("Normal map")}>{t("Normal map")}</DropdownMenuItem>
								</>
							)}
						</DropdownMenuSubContent>
					</DropdownMenuSub>
					{removed ? (
						<DropdownMenuItem onSelect={run(() => app.setLandmark(lm.x, lm.y, lm.landmark_kind ?? "City"))}>
							{t("Restore landmark")}
						</DropdownMenuItem>
					) : (
						<DropdownMenuItem variant="destructive" onSelect={() => deleteLandmark("Delete landmark")}>
							{t("Delete landmark")}
						</DropdownMenuItem>
					)}
					{lm.landmark_kind === "City" && !removed && (
						<DropdownMenuSub>
							<DropdownMenuSubTrigger>{t("City type")}</DropdownMenuSubTrigger>
							<DropdownMenuSubContent>
								{meta.city_types.map((t) => (
									<DropdownMenuItem key={t} onSelect={run(() => app.setCityType(lm.id, t))}>
										{lm.city_type === t ? `● ${t}` : t}
									</DropdownMenuItem>
								))}
								<DropdownMenuSeparator />
								<DropdownMenuItem onSelect={run(() => app.setCityType(lm.id, null))}>
									{lm.city_type ? t("Automatic") : t("● Automatic")}
								</DropdownMenuItem>
							</DropdownMenuSubContent>
						</DropdownMenuSub>
					)}
				</>
			)}
			{hit?.kind === "node" && !lm && (
				<>
					<DropdownMenuSeparator />
					<DropdownMenuSub>
						<DropdownMenuSubTrigger>{t("This map is a…")}</DropdownMenuSubTrigger>
						<DropdownMenuSubContent>
							{meta.landmark_kinds.map((k) => (
								<DropdownMenuItem key={k} onSelect={run(() => app.setLandmark(hit.x, hit.y, k, "map"))}>
									{k}
								</DropdownMenuItem>
							))}
						</DropdownMenuSubContent>
					</DropdownMenuSub>
				</>
			)}
			{debug && (
				<>
					<DropdownMenuSeparator />
					<DropdownMenuSub>
						<DropdownMenuSubTrigger>{t("Debug")}</DropdownMenuSubTrigger>
						<DropdownMenuSubContent className="w-72">
							{node !== null && (
								<>
									{(reasons["wrong map"] ?? []).map((r) => (
										<DropdownMenuItem
											key={r}
											onSelect={withNote(`Map: ${r}`, async (note) => {
												await app.addDebugMark({ kind: "wrong map", reason: r, note, maps: [node] });
												await refreshDebug();
											})}
										>
											{t("Map:")} {r}…
										</DropdownMenuItem>
									))}
									<DropdownMenuItem
										onSelect={withNote("Missing path from here", async (note) =>
											s.setMode({ kind: "debug-link", from: node, note }),
										)}
									>
										{t("Missing path from here: click the other map")}
									</DropdownMenuItem>
									<DropdownMenuSeparator />
								</>
							)}
							{hit?.kind === "path" &&
								(reasons["wrong path"] ?? []).map((r) => (
									<DropdownMenuItem
										key={r}
										onSelect={withNote(`Path: ${r}`, async (note) => {
											await app.addDebugMark({ kind: "wrong path", reason: r, note, path: hit.id });
											await refreshDebug();
										})}
									>
										{t("Path:")} {r}…
									</DropdownMenuItem>
								))}
							{(reasons["missing map"] ?? []).map((r) => (
								<DropdownMenuItem
									key={r}
									onSelect={withNote(`Add a map here: ${r}`, async (note) => {
										await app.addDebugMark({ kind: "missing map", reason: r, note, x: at[0], y: at[1] });
										await refreshDebug();
									})}
								>
									{t("Add a map here:")} {r}…
								</DropdownMenuItem>
							))}
						</DropdownMenuSubContent>
					</DropdownMenuSub>
				</>
			)}
		</>
	);
}

/** A right-clicked map's tip, from what the click found (its icons, its landmark, the maps its paths lead to). */
function MenuPeek({ hit }: { hit: ItemInfo }) {
	const { t } = useTranslation();
	const look = infoLook(hit);
	const icons = hit.icons ?? [];
	return (
		look && (
			<PeekCard
				look={look}
				title={t("Map #{1}", hit.id)}
				paths={hit.connected?.length ?? 0}
				icons={icons.map((i) => i.name)}
				labels={new Map(icons.map((i) => [i.name, i.label]))}
				mark={hit.bookmark_of ? <BookmarkMark info={hit} /> : undefined}
			/>
		)
	);
}
