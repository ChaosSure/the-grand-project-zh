import { type ReactNode, useMemo } from "react";
import veiled from "@/assets/poe/veileditemsymbol.png";
import { IconPicture } from "@/components/common/IconPicture";
import { useTypes } from "@/hooks/find/UseTypes";
import { hasAbyss, kindLine, type MapLandmark, type Rarity, rarityOf } from "@/logic/MapRarity";
import { cn } from "@/utils/Cn";

/** What a map's header shows: its rarity (the header's art), the abyss symbol, its number and its kind. */
export interface MapLook {
	rarity: Rarity;
	veiled: boolean;
	kind: string;
}

/** A map's look from its icons (each one: `count`) and landmark (user's rules: MapRarity). */
export function mapLook(icons: string[], count: number, landmark?: MapLandmark | null): MapLook {
	return { rarity: rarityOf(count, icons), veiled: hasAbyss(icons), kind: kindLine(icons, landmark) };
}

/**
 * A map's two-line header (user's design, the game's item tooltips): the header's art by its rarity, its number and
 * kind in the rarity's colour, the abyss symbol in its ends for an Abyss map. `children`: more in it (the close button).
 */
export function MapHeader({
	look,
	title,
	mark,
	children,
}: {
	look: MapLook;
	title: string;
	/** In the header's left end, where the abyss symbol goes (a bookmarked map's mark: user). */
	mark?: ReactNode;
	children?: ReactNode;
}) {
	return (
		<div className={cn("poe-hdr", `poe-hdr-${look.rarity}`)}>
			{mark ? (
				<span className="absolute top-1/2 left-[9px] flex size-7 -translate-y-1/2 items-center justify-center">
					{mark}
				</span>
			) : (
				look.veiled && <img src={veiled} alt="" aria-hidden className="poe-hdr-emb left-[11px]" />
			)}
			{look.veiled && <img src={veiled} alt="" aria-hidden className="poe-hdr-emb right-[11px]" />}
			<span>{title}</span>
			<span className="poe-hdr-sub">{look.kind}</span>
			{children}
		</div>
	);
}

/**
 * A map's tip (user's design): its header, Paths, the separator (always, under Paths) and its icons as blue mod lines.
 * The hover tip, and on a right-click the same tip with the menu under it (a small left-click + gear: user).
 */
export function PeekCard({
	look,
	title,
	paths,
	icons,
	labels,
	mark,
}: {
	look: MapLook;
	title: string;
	paths: number;
	icons: string[];
	labels: Map<string, string>;
	mark?: ReactNode;
}) {
	return (
		<div className="w-full">
			<MapHeader look={look} title={title} mark={mark} />
			<div className="poe-tip-body">
				<div className="poe-prop">
					Paths: <b>{paths}</b>
				</div>
				<Separator rarity={look.rarity} />
				{icons.length > 0 && <IconLines icons={icons} labels={labels} />}
			</div>
		</div>
	);
}

/** The one-line white header (the details beside the selected box, items other than maps). */
export function OneLineHeader({ children, mark }: { children: ReactNode; mark?: ReactNode }) {
	return (
		<div className="poe-hdr poe-hdr-one">
			{mark && (
				<span className="absolute top-1/2 left-[5px] flex size-6 -translate-y-1/2 items-center justify-center">
					{mark}
				</span>
			)}
			{children}
		</div>
	);
}

/** The separator between a tooltip's parts, in the rarity's colour. */
export const Separator = ({ rarity }: { rarity: Rarity }) => <div className={cn("poe-sep", `poe-sep-${rarity}`)} />;

/** The icon types' names (Find's Map icons list), by raw name. */
export function useIconLabels(): Map<string, string> {
	const types = useTypes();
	return useMemo(
		() =>
			new Map((types.data?.sections.find((s) => s.title === "Map icons")?.rows ?? []).map((r) => [r.icon, r.label])),
		[types.data],
	);
}

/** A map's icons as the game's blue mod lines, each with its picture (each type once). */
export function IconLines({ icons, labels }: { icons: string[]; labels: Map<string, string> }) {
	return (
		<>
			{[...new Set(icons)].map((ic) => (
				<div key={ic} className="poe-mod flex items-center justify-center gap-1.5 leading-[1.5]">
					<IconPicture name={ic} size={22} />
					{labels.get(ic) ?? ic}
				</div>
			))}
		</>
	);
}
