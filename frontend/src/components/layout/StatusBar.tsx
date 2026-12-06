import { useAppState } from "@/hooks/app/UseAppState";
import { useCursorAt } from "@/hooks/map/UseCursorAt";
import { useTranslation } from "@/i18n/Locale";
import { modeHint } from "@/logic/ModeHint";
import { useAppStore } from "@/store/AppStore";

/** The status line, the mode's hint, and where the mouse is on the atlas. */
export function StatusBar({ connected }: { connected: boolean }) {
	const { t } = useTranslation();
	const state = useAppState().data;
	const mode = useAppStore((s) => s.mode);

	const hint = modeHint(mode);

	return (
		<footer className="flex h-7 shrink-0 items-center gap-4 border-t border-[var(--tab-edge)] poe-grain px-3 font-mono text-xs text-muted-foreground">
			{!connected && <span className="text-destructive">{t("not connected to the app")}</span>}
			<span className="truncate text-foreground">{hint || t(state?.status || "")}</span>
			<span className="flex-1" />
			{state?.busy && <span className="text-gold">{t("working…")}</span>}
			<CursorAt />
		</footer>
	);
}

/** The mouse's place on the atlas (redrawn alone on every mouse move). */
function CursorAt() {
	return <span>{useCursorAt()}</span>;
}
