import {
	LassoIcon,
	type LucideIcon,
	MapPinPlusIcon,
	MousePointer2Icon,
	MoveIcon,
	NavigationIcon,
	RouteIcon,
} from "lucide-react";
import { useAppState } from "@/hooks/app/UseAppState";
import { useAtlasActions } from "@/hooks/atlas/UseAtlasActions";
import { useTranslation } from "@/i18n/Locale";
import { type MapMode, refusedControl, useAppStore, useEditsRefused } from "@/store/AppStore";

type Tool = { kind: MapMode["kind"]; label: string; title: string; Icon: LucideIcon; start: () => void };

/**
 * What a click on the map does, as tabs in the top bar (banner's #51 had the idea; the user's design: PoE's stash
 * tabs, every tool named, the one on lit and open into the bar under it): select, a route, a bookmark, your position,
 * the biome of maps, a screenshot placed by hand. Clicked again, a tool on ends (as Select or Esc do). None but Select
 * while the timelapse is open (it takes the map) or with no atlas.
 */
export function MapTools() {
	const { t } = useTranslation();
	const state = useAppState().data;
	const mode = useAppStore((s) => s.mode);
	const setMode = useAppStore((s) => s.setMode);
	// the timelapse in view: the page's one check (it read the replay itself); a refused tool says why, in its tip and
	// when used (refusedControl: it was only greyed out, with no reason: app check)
	const refused = useEditsRefused();
	const actions = useAtlasActions();
	const open = !!state?.atlas;
	const end = () => setMode({ kind: "normal" });

	const tools: Tool[] = [
		{
			kind: "normal",
			label: t("Select"),
			title: t("Select: a click shows what is there"),
			Icon: MousePointer2Icon,
			start: end,
		},
		{
			kind: "route",
			label: t("Route"),
			title: t("Route: click the map it starts from, then the one it goes to"),
			Icon: RouteIcon,
			start: () => setMode({ kind: "route", from: null }),
		},
		{
			kind: "bookmark",
			label: t("Bookmark"),
			title: t("Add a bookmark: click a map, or a spot"),
			Icon: MapPinPlusIcon,
			start: () => setMode({ kind: "bookmark" }),
		},
		{
			kind: "player",
			label: t("I'm here"),
			title: t("Set your position: click the map you are on"),
			Icon: NavigationIcon,
			start: () => setMode({ kind: "player" }),
		},
		{
			kind: "lasso",
			// (not "City biome": strongholds aren't cities, user)
			label: t("Biome"),
			title: t("Biome select: draw around maps, then pick their city type, a Breach stronghold, or none"),
			Icon: LassoIcon,
			start: () => setMode({ kind: "lasso" }),
		},
		{
			kind: "ghost",
			label: t("Place"),
			title: t("Place a screenshot by hand"),
			Icon: MoveIcon,
			start: actions.askPlaceByHand,
		},
	];

	return (
		<div role="toolbar" aria-label={t("Map tools")} className="poe-tools">
			<span className="poe-bar" aria-hidden="true" />
			{tools.map((t) => {
				// (Select is on while no other tool is: route-edit and the debug link are Bookmarks' and Debug's own)
				const on =
					t.kind === "normal" ? !tools.some((o) => o.kind !== "normal" && o.kind === mode.kind) : mode.kind === t.kind;
				return (
					<button
						key={t.kind}
						type="button"
						aria-label={t.label}
						title={t.title}
						aria-pressed={on}
						data-on={on || undefined}
						disabled={t.kind !== "normal" && !open}
						onClick={on && t.kind !== "normal" ? end : t.start}
						{...(t.kind !== "normal" ? refusedControl(refused) : {})}
						className="poe-tab"
					>
						<t.Icon className="size-4" aria-hidden />
						<span className="max-[1180px]:hidden">{t.label}</span>
					</button>
				);
			})}
		</div>
	);
}
