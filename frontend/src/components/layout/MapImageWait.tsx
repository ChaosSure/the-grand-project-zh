import { PART_QUIET_S, useParts } from "@/hooks/app/UseParts";
import { useTranslation } from "@/i18n/Locale";

/** Before there is a map: the map image being built, how far it is, or why it failed (that only reached the log). */
export function MapImageWait() {
	const { t } = useTranslation();
	const part = useParts(true).data?.parts.map_image;
	if (part?.state === "failed")
		return (
			<p className="text-destructive">
				{t("The map image could not be built:")} {part.error}
			</p>
		);
	return (
		<p>
			{t("Building the map image…")}
			{part?.state === "building" && part.quiet >= PART_QUIET_S
				? t(" (no progress for {1} s)", Math.round(part.quiet))
				: ""}
		</p>
	);
}
