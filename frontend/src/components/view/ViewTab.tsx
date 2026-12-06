import { type ComponentProps, type KeyboardEvent, useId } from "react";
import { PagePicker, pageIds } from "@/components/common/PagePicker";
import { Section } from "@/components/common/Section";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { Background } from "@/domain/app/UiSettings";
import { useMeta } from "@/hooks/app/UseMeta";
import { usePreviewSettings, useSettings, useUpdateSettings } from "@/hooks/app/UseSettings";
import { useFrames } from "@/hooks/replay/UseFrames";
import { useTranslation } from "@/i18n/Locale";
import { cityColours, landmarkColours, styleColour } from "@/logic/Colours";
import { PAGE_NAMES, useAppStore } from "@/store/AppStore";
import { ColourSwatch } from "./ColourSwatch";
import { RevealWhileUsed, useHoldWhileOpen } from "./RevealWhileUsed";
import { SettingSlider } from "./SettingSlider";
import { IconPreview, MapPreview, Path3DPreview, PathPreview } from "./StylePreview";

/** View: what the map shows and how (background, layers, paths, maps, colours, "Colour by"). */
/** Arrow keys in a radio group pick the next / previous choice and move the focus to it (CodeRabbit). */
function radioKeys(e: KeyboardEvent<HTMLDivElement>) {
	const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
	if (!step) return;
	const radios = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
	const at = radios.indexOf(document.activeElement as HTMLButtonElement);
	const next = radios[(Math.max(at, 0) + step + radios.length) % radios.length];
	if (!next) return;
	e.preventDefault();
	next.focus();
	next.click();
}

export function ViewTab() {
	const { language, t } = useTranslation();
	const meta = useMeta().data;
	const settings = useSettings();
	const update = useUpdateSettings();
	const preview = usePreviewSettings();
	const tint = settings?.style.age_tint ?? "off";
	const tilted = useAppStore((s) => (s.camera?.pitch ?? 0) > 1);
	const iconStyle =
		settings?.style.icon_style === "poe2db art" ? "game art" : String(settings?.style.icon_style ?? "game art");
	// the page kept in the store like the other tabs' pages (PagedTab); not picked yet, it follows the tilt
	const picked = useAppStore((s) => s.pages.view);
	const setPages = useAppStore((s) => s.setPage);
	const page: "2d" | "3d" = picked === "2d" || picked === "3d" ? picked : tilted ? "3d" : "2d";
	const setPage = (k: "2d" | "3d") => setPages("view", k);
	// view settings stay as they are while the timelapse is open (user: changing them while playing or recording
	// changed the replay under it); Colour by stays usable until recording
	const replay = useAppStore((s) => (s.replay ? (s.replay.recording ? "recording" : "open") : null));
	const lock = replay !== null;
	const lockNote = lock && (
		<p className="mb-2 text-xs text-gold">
			{replay === "recording"
				? t("View settings are locked while the timelapse records.")
				: t("View settings are locked while the timelapse is open (Colour by still works); close it to change them.")}
		</p>
	);
	const frames = useFrames(tint !== "off");
	const idBase = useId();
	const viewOpen = useAppStore((s) => s.viewOpen);
	const toggleViewSection = useAppStore((s) => s.toggleViewSection);
	if (!meta || !settings) return null;
	const st = settings.style;
	const set = (style: Record<string, string | number | boolean>) => {
		update.mutate({ style });
	};
	// a look shown while its slider is dragged, saved when let go
	const look = (style: Record<string, number>) => {
		preview({ style });
	};
	const bg = settings.ui.background ?? "picture";
	const backgroundLabel = (value: Background) =>
		t(value === "picture" ? "Picture" : value === "vector" ? "Vector" : "Off");
	const sideLabel = (value: "left" | "right") => t(value === "left" ? "Left" : "Right");
	const bookmarkPosition = st.bookmark_at === "map node" ? "map node" : "icon";

	const choice = (
		label: string,
		value: string,
		values: string[],
		onChange: (v: string) => void,
		optionLabel: (v: string) => string = t,
	) => (
		<div className="flex items-center gap-2">
			<span className="w-24 text-xs text-muted-foreground">{t(label)}</span>
			<HeldSelect value={value} onValueChange={onChange}>
				<SelectTrigger size="sm" className="min-w-36" aria-label={t(label)}>
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{values.map((v) => (
						<SelectItem key={v} value={v}>
							{optionLabel(v)}
						</SelectItem>
					))}
				</SelectContent>
			</HeldSelect>
		</div>
	);

	const slider = (
		label: string,
		key: string,
		lo: number,
		hi: number,
		stepv: number,
		dflt: number,
		fmt: (v: number) => string,
	) => {
		const v = Number(st[key] ?? dflt);
		return (
			<div key={key} className="flex items-center gap-2">
				<span className="w-24 text-xs text-muted-foreground">{t(label)}</span>
				<SettingSlider
					label={t(label)}
					min={lo}
					max={hi}
					step={stepv}
					value={v}
					onPreview={(x) => look({ [key]: x })}
					onCommit={(x) => set({ [key]: x })}
					format={fmt}
				/>
			</div>
		);
	};
	const times = (v: number) => `${v.toFixed(1)}x`;
	// a section that folds (banner's #51, user: "view folds i do like", all folded on first open): its title folds
	// it, its summary says what is set while folded; kept per page in the store
	const fold = (title: string, summary: string) => {
		const key = `${page}:${title}`;
		return {
			foldable: true,
			title: t(title),
			summary,
			open: viewOpen.includes(key),
			onToggle: () => toggleViewSection(key),
		};
	};
	const num = (key: string, dflt: number) => Number(st[key] ?? dflt);

	// two pages (user: the 3D view's settings mixed in with the flat map's): the flat map's, and what only the
	// tilted 3D view uses
	const tabs = (
		<PagePicker
			label={t("View settings")}
			pages={[
				["2d", PAGE_NAMES["2d"]],
				["3d", PAGE_NAMES["3d"]],
			]}
			value={page}
			onChange={setPage}
			idBase={idBase}
		/>
	);
	const panel = { id: pageIds(idBase, page).panel, role: "tabpanel", "aria-labelledby": pageIds(idBase, page).tab };

	if (page === "3d")
		return (
			<div className="flex flex-col gap-3">
				{tabs}
				<div {...panel} className="flex flex-col">
					{lockNote}
					{!tilted && (
						<p className="mb-2 text-xs text-gold">
							{t("These apply in the 3D view (the 3D button, or right-drag to tilt).")}
						</p>
					)}
					<RevealWhileUsed layer="Paths" view="3d">
						<Section
							{...fold("Paths", t("height {1} · reach {2}", num("d3_path_lift", 3), times(num("d3_path_far", 2.6))))}
							locked={lock}
						>
							<Path3DPreview st={st} meta={meta} />
							{slider("height", "d3_path_lift", 0, 30, 1, 3, (v) => `${v}`)}
							{slider("reach", "d3_path_far", 1, 6, 0.1, 2.6, times)}
							{slider("far thickness", "d3_path_taper", 0.1, 1, 0.05, 0.2, (v) => `${Math.round(v * 100)}%`)}
							{slider("dashes to line", "d3_solid_px", 0, 30, 1, 8, (v) => t("{1} px", v))}
						</Section>
					</RevealWhileUsed>
					<RevealWhileUsed layer="Icons" view="3d">
						<Section {...fold("Icons", t("size {1}", times(num("d3_icon_size", 1.5))))} locked={lock}>
							{slider("reach", "d3_icon_far", 1, 8, 0.1, 2.5, times)}
							{slider("size", "d3_icon_size", 0.5, 2.5, 0.1, 1.5, times)}
						</Section>
					</RevealWhileUsed>
					<Section
						{...fold(
							"Ground",
							num("d3_ground_far", 2.4) ? t("fades at {1}", times(num("d3_ground_far", 2.4))) : t("never fades"),
						)}
						locked={lock}
					>
						{slider("fades out at", "d3_ground_far", 0, 6, 0.1, 2.4, (v) => (v ? times(v) : t("never")))}
					</Section>
					<RevealWhileUsed layer="3D models" view="3d">
						<Section {...fold("3D models", t("size {1}", times(num("d3_model_size", 1))))} locked={lock}>
							{slider("reach", "d3_model_far", 1, 8, 0.1, 2.4, times)}
							{slider("size", "d3_model_size", 0.3, 3, 0.1, 1, times)}
							{slider("height", "d3_model_height", 0.2, 3, 0.1, 0.8, times)}
							<Label className="font-normal">
								<Switch
									checked={st.d3_beams !== false}
									onCheckedChange={(v) => set({ d3_beams: v === true })}
									aria-label={t("beams over halls and towers")}
								/>
								{t("beams over halls and towers")}
							</Label>
						</Section>
					</RevealWhileUsed>
					<p className="mt-3 text-xs text-muted-foreground">
						{t("Reach and fade: in times the distance from the camera to the middle of the view.")}
					</p>
					<Button
						size="sm"
						variant="outline"
						className="mt-4 self-start"
						disabled={lock}
						onClick={() => update.mutate({ style: { reset: true } })}
					>
						{t("Reset styles")}
					</Button>
				</div>
			</div>
		);

	return (
		<div className="flex flex-col gap-3">
			{tabs}
			<div {...panel} className="flex flex-col">
				{lockNote}
				<Section {...fold("Background", backgroundLabel(bg))} locked={lock}>
					<div className="flex gap-1.5" role="radiogroup" aria-label={t("Background")} onKeyDown={radioKeys}>
						{(["picture", "vector", "none"] as Background[]).map((b) => (
							<Button
								key={b}
								size="xs"
								role="radio"
								aria-checked={bg === b}
								// (an "off" chosen is red: user)
								variant={bg === b ? (b === "none" ? "destructive" : "default") : "outline"}
								onClick={() => update.mutate({ ui: { background: b } })}
							>
								{backgroundLabel(b)}
							</Button>
						))}
					</div>
				</Section>

				<Section {...fold("Side panel", sideLabel(settings.ui.side ?? "left"))}>
					<div className="flex gap-1.5" role="radiogroup" aria-label={t("Side panel")} onKeyDown={radioKeys}>
						{(["left", "right"] as const).map((side) => (
							<Button
								key={side}
								size="xs"
								role="radio"
								aria-checked={(settings.ui.side ?? "left") === side}
								variant={(settings.ui.side ?? "left") === side ? "default" : "outline"}
								onClick={() => update.mutate({ ui: { side } })}
							>
								{sideLabel(side)}
							</Button>
						))}
					</div>
					<p className="text-xs text-muted-foreground">
						{t("Drag the panel's edge to resize it (double-click: back to normal).")}
					</p>
				</Section>

				<RevealWhileUsed layer="Paths" view="2d">
					<Section
						{...fold(
							"Paths",
							`${t(st.path_style)} · ${Number(st.path_width) ? t("{1} px", st.path_width) : t("auto width")}`,
						)}
						locked={lock}
					>
						<PathPreview st={st} meta={meta} />
						<div className="flex flex-wrap items-center gap-3">
							<ColourSwatch
								label={t("colour")}
								value={styleColour(st, "path_col", meta.colours.path_multi)}
								onChange={(c) => set({ path_col: c })}
							/>
							<ColourSwatch
								label={t("1 shot")}
								value={styleColour(st, "path_col1", meta.colours.path_single)}
								onChange={(c) => set({ path_col1: c })}
							/>
						</div>
						{choice("style", st.path_style, ["solid", "dashed", "dotted"], (v) => set({ path_style: v }))}
						<div className="flex items-center gap-2">
							<span className="w-24 text-xs text-muted-foreground">{t("width (0 = auto)")}</span>
							<SettingSlider
								label={t("path width")}
								min={0}
								max={8}
								step={1}
								value={Number(st.path_width) || 0}
								onPreview={(v) => look({ path_width: v })}
								onCommit={(v) => set({ path_width: v })}
								format={(v) => (v ? String(v) : t("auto"))}
								valueWidth="w-6"
							/>
						</div>
						<div className="flex items-center gap-2">
							<span className="w-24 text-xs text-muted-foreground">{t("drawn by at least")}</span>
							{/* live while dragged (the page hides paths by their share), saved when let go */}
							<SettingSlider
								label={t("drawn by at least")}
								min={0}
								max={100}
								step={5}
								value={Math.round((Number(st.path_freq) || 0) * 100)}
								onPreview={(v) => look({ path_freq: v / 100 })}
								onCommit={(v) => set({ path_freq: v / 100 })}
								format={(v) => `${v}%`}
								valueWidth="w-10"
							/>
						</div>
						<p className="text-xs text-muted-foreground">{t("of the screenshots that show both maps")}</p>
					</Section>
				</RevealWhileUsed>

				<RevealWhileUsed layer="Icons" view="2d">
					<Section {...fold("Icons", `${t(iconStyle)} · ${times(Number(st.icon_size) || 1)}`)} locked={lock}>
						<IconPreview style={iconStyle} size={Number(st.icon_size) || 1} />
						{choice(
							"style",
							iconStyle,
							// (poe2db's art is the game's own: one choice)
							["game art", "from screenshots", "flat colour", "outline"],
							(v) => set({ icon_style: v }),
						)}
						{slider("size", "icon_size", 0.5, 2.5, 0.1, 1, times)}
					</Section>
				</RevealWhileUsed>

				<RevealWhileUsed layer="Nodes" view="2d">
					<Section {...fold("Maps", `${t(st.map_style)} · ${times(Number(st.map_size) || 1)}`)} locked={lock}>
						<MapPreview st={st} meta={meta} />
						<ColourSwatch
							label={t("colour")}
							value={styleColour(st, "map_col", meta.colours.node.confirmed)}
							onChange={(c) => set({ map_col: c })}
						/>
						{/* (no "hidden": unticking Maps in "Show on the map" does that, user) */}
						{choice("style", st.map_style, ["circles", "squares", "map icons"], (v) => set({ map_style: v }))}
						{choice(
							"fill",
							st.map_fill ?? "solid",
							["solid", "bordered"],
							(v) => set({ map_fill: v }),
							(v) => t(language !== "en" && v === "solid" ? "solid fill" : v),
						)}
						{st.map_fill === "bordered" && (
							<ColourSwatch
								label={t("border")}
								value={styleColour(st, "map_border", styleColour(st, "map_col", meta.colours.node.confirmed))}
								onChange={(c) => set({ map_border: c })}
							/>
						)}
						<div className="flex items-center gap-2">
							<span className="w-24 text-xs text-muted-foreground">{t("size")}</span>
							<SettingSlider
								label={t("map size")}
								min={0.5}
								max={2.5}
								step={0.1}
								value={Number(st.map_size) || 1}
								onPreview={(v) => look({ map_size: v })}
								onCommit={(v) => set({ map_size: v })}
							/>
						</div>
					</Section>
				</RevealWhileUsed>

				{/* bookmarks on the map (user): their pins' size, and whether a pin sits on the icon row above its
				    spot or on the map node itself */}
				<RevealWhileUsed layer="Bookmarks" view="2d">
					<Section
						{...fold("Bookmarks", `${t("on the {1}", t(bookmarkPosition))} · ${times(Number(st.bookmark_size) || 1)}`)}
						locked={lock}
					>
						{slider("size", "bookmark_size", 0.5, 3, 0.1, 1, times)}
						{choice("sits on the", bookmarkPosition, meta.bookmark_ats ?? ["icon", "map node"], (v) =>
							set({ bookmark_at: v }),
						)}
					</Section>
				</RevealWhileUsed>

				<Section {...fold("City biomes and landmarks", t("colours"))} locked={lock}>
					<div className="grid grid-cols-2 gap-2">
						{Object.entries(cityColours(meta, st)).map(([k, c]) => (
							<ColourSwatch
								key={k}
								label={t("{1} biome", t(k))}
								value={c}
								onChange={(v) => set({ [`city_col_${k}`]: v })}
							/>
						))}
						{Object.entries(landmarkColours(meta, st))
							.filter(([k]) => k !== "Locked stronghold")
							.map(([k, c]) => (
								<ColourSwatch key={k} label={t(k)} value={c} onChange={(v) => set({ [`lm_col_${k}`]: v })} />
							))}
					</div>
				</Section>

				<Section {...fold("Colour by", t(tint))} locked={replay === "recording"}>
					{choice("colour by", tint, meta.colour_by, (v) => set({ age_tint: v }))}
					{choice("colours", st.colour_spread, meta.colour_spreads, (v) => set({ colour_spread: v }))}
					<p className="text-xs text-muted-foreground">{t("colours: for oldest to newest and times seen")}</p>
					{tint === "by session" && frames.data && (
						<div className="flex flex-col gap-1">
							{frames.data.legend.map((l) => (
								<span key={l.label} className="flex items-center gap-2 text-xs">
									<span className="size-3 rounded-full" style={{ background: l.colour }} />
									{l.label}
								</span>
							))}
						</div>
					)}
					{(tint === "oldest to newest" || tint === "times seen") && frames.data && (
						<div className="flex flex-col gap-1">
							<div
								className="h-2.5 w-56 rounded"
								style={{
									background: `linear-gradient(to right, ${frames.data.ramp.filter((_, i) => i % 16 === 0).join(",")})`,
								}}
							/>
							<div className="flex w-56 justify-between text-xs text-muted-foreground">
								<span>{tint === "times seen" ? t("seen 1x") : frames.data.oldest}</span>
								<span>{tint === "times seen" ? t("{1}x", frames.data.heat_top) : frames.data.newest}</span>
							</div>
						</div>
					)}
				</Section>

				<Button
					size="sm"
					variant="outline"
					className="mt-4 self-start"
					disabled={lock}
					onClick={() => update.mutate({ style: { reset: true } })}
				>
					{t("Reset styles")}
				</Button>
			</div>
		</div>
	);
}

/** A View dropdown: open, the layer of its section shows (RevealWhileUsed). */
function HeldSelect(props: ComponentProps<typeof Select>) {
	const holdOpen = useHoldWhileOpen();
	return (
		<Select
			{...props}
			onOpenChange={(open) => {
				holdOpen(open);
				props.onOpenChange?.(open);
			}}
		/>
	);
}
