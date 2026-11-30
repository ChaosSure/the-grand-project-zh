import { useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import arrowBack from "@/assets/poe/goldscrollarrowleft.png";
import arrowNext from "@/assets/poe/goldscrollarrowright.png";
import sideFrame from "@/assets/poe/skillunselected.png";
import bars from "@/assets/poe/tourbars.png";
import clockFace from "@/assets/poe/tourclockface.png";
import clockFill from "@/assets/poe/tourclockfill.png";
import clockNotch from "@/assets/poe/tourclocknotch.png";
import selFrame from "@/assets/poe/tourframe.png";
import type { Bookmark } from "@/domain/bookmarks/Bookmarks";
import { useAppClient } from "@/hooks/app/UseAppClient";
import { useAppState } from "@/hooks/app/UseAppState";
import { useBookmarks } from "@/hooks/bookmarks/UseBookmarks";
import { mapAlive } from "@/hooks/map/UseMapLibre";
import { MapViewContext } from "@/hooks/map/UseMapView";
import type { Point } from "@/logic/Geo";
import {
	type Box,
	clockDeg,
	clockNotches,
	drumDelta,
	drumSelected,
	drumStops,
	panApproach,
	TOUR_H,
	TOUR_PAN_WAIT_MS,
	TOUR_SEL_FRAME,
	TOUR_SIDE_FRAME,
	TOUR_SNAP_AT,
	TOUR_SNAP_MS,
	TOUR_TURN_MS,
	tourArrows,
	tourClip,
	tourSecs,
	tourSelector,
	tourTotal,
} from "@/logic/TourLook";
import { useAppStore } from "@/store/AppStore";

/**
 * A bookmark group's tour (MapLibre's "Jump to a series of locations"): the camera flies to each bookmark of the group
 * in turn and selects it. User's design: a panel (the count clock with Play under it, the stop's name, the time between
 * maps and the whole tour's) above the keystone header holding the drum of stops (the selected one framed between the
 * selection bars, the others turning away) with the gold arrows for Back and Next (or ← →); a side stop's click goes
 * there; the x (or Esc) ends it. Started from a group's tour button in Bookmarks; a saved route has no spot of its own,
 * so it is left out.
 */
export function BookmarkTour() {
	const app = useAppClient();
	const tour = useAppStore((s) => s.tour);
	const setTour = useAppStore((s) => s.setTour);
	const secs = useAppStore((s) => s.tourSecs);
	const flyTo = useAppStore((s) => s.flyTo);
	const selectLoaded = useAppStore((s) => s.selectLoaded);
	const showError = useAppStore((s) => s.showError);
	const bookmarks = useBookmarks(!!tour);
	const [playing, setPlaying] = useState(false);

	const stops = useMemo(
		() => bookmarks.data?.groups.find((g) => g.name === tour?.group)?.items.filter((b) => !b.route) ?? [],
		[bookmarks.data, tour?.group],
	);
	const n = stops.length;
	const at = tour ? Math.min(tour.at, Math.max(0, n - 1)) : 0;
	const stop = n ? stops[at] : null;
	const goTo = (i: number) => tour && n && setTour({ group: tour.group, at: ((i % n) + n) % n });
	const go = (by: number) => goTo(at + by);

	// each stop: the camera there, the bookmark selected (once a stop: not again when the list refreshes)
	const shown = useRef<number | null>(null);
	useEffect(() => {
		if (!stop) {
			shown.current = null;
			return;
		}
		if (shown.current === stop.id) return;
		shown.current = stop.id;
		flyTo(stop.x, stop.y, 1);
		selectLoaded(app.getInfo("bookmark", stop.id)).catch(showError);
	}, [stop, flyTo, selectLoaded, app, showError]);

	// the group gone, or emptied: the tour ends
	useEffect(() => {
		if (tour && bookmarks.data && !n) setTour(null);
	}, [tour, bookmarks.data, n, setTour]);
	useEffect(() => {
		if (!tour) setPlaying(false);
	}, [tour]);

	// playing: on to the next by itself, the time between maps apart
	useEffect(() => {
		if (!playing || !tour || n < 2) return;
		const t = setTimeout(() => setTour({ group: tour.group, at: (at + 1) % n }), secs * 1000);
		return () => clearTimeout(t);
	}, [playing, tour, at, n, secs, setTour]);

	// ← → Esc while it runs (not while typing)
	useEffect(() => {
		if (!tour) return;
		const key = (e: KeyboardEvent) => {
			if (e.defaultPrevented) return; // (a dialog's Esc, say: not the tour's)
			const t = e.target as HTMLElement | null;
			if (t?.closest?.("input, textarea, select, [contenteditable='true']")) return;
			if (e.key === "ArrowRight") go(1);
			else if (e.key === "ArrowLeft") go(-1);
			else if (e.key === "Escape") setTour(null);
			else return;
			e.preventDefault();
		};
		window.addEventListener("keydown", key);
		return () => window.removeEventListener("keydown", key);
	});

	if (!tour || !stop) return null;
	return (
		<div
			role="toolbar"
			aria-label="Bookmark tour"
			className="absolute bottom-8 left-1/2 z-30 flex w-[calc(100%-2rem)] max-w-[700px] -translate-x-1/2 flex-col items-center gap-1.5"
		>
			<TourPanel
				group={tour.group}
				stop={stop}
				at={at}
				n={n}
				secs={secs}
				playing={playing}
				onPlay={() => setPlaying(!playing)}
				onEnd={() => setTour(null)}
			/>
			<TourHeader stops={stops} at={at} onGo={goTo} />
		</div>
	);
}

/** The panel: the count clock with Play (Pause) under it | the stop's name and where it is in the group | the time
 * between maps (typed) and the whole tour's, the x off the first box's corner. */
function TourPanel(p: {
	group: string;
	stop: Bookmark;
	at: number;
	n: number;
	secs: number;
	playing: boolean;
	onPlay: () => void;
	onEnd: () => void;
}) {
	const setSecs = useAppStore((s) => s.setTourSecs);
	const id = useId();
	// what is typed, used as it changes when it is a number (kept within range); back to the setting on leaving the box
	const [text, setText] = useState(String(p.secs));
	const typing = useRef(false);
	useEffect(() => {
		if (!typing.current) setText(String(p.secs));
	}, [p.secs]);
	return (
		<div className="poe-panel poe-panel-sm poe-tour-panel">
			<span style={{ gridColumn: 1, gridRow: "1 / 3", alignSelf: "end", justifySelf: "center" }}>
				<TourClock at={p.at} n={p.n} />
			</span>
			<button
				type="button"
				className="poe-btn inline-flex items-center justify-center gap-1 whitespace-nowrap"
				// (as wide for Pause as for Play: nothing moves when its word changes)
				style={{ gridColumn: 1, gridRow: 4, height: 30, ["--btn-h" as string]: "30px", minWidth: 96 }}
				aria-label={p.playing ? "Pause" : "Play"}
				title={p.playing ? "Pause" : "Go on by itself"}
				onClick={p.onPlay}
			>
				<svg viewBox="0 0 24 24" width={11} height={11} fill="currentColor" aria-hidden="true">
					<path d={p.playing ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M6 4l14 8-14 8z"} />
				</svg>
				{p.playing ? "Pause" : "Play"}
			</button>
			<span className="poe-tour-seam" style={{ gridColumn: 2 }} aria-hidden="true" />
			<div
				className="poe-tour-text flex min-w-[170px] flex-col items-center"
				style={{ gridColumn: 3, gridRow: 2, alignSelf: "baseline" }}
			>
				<span className="text-base text-[#f1dfb0]">{p.stop.name}</span>
				<span className="text-[13px] text-[#7f7f7f]">
					{p.group} · stop <b className="font-normal text-white">{p.at + 1}</b> of {p.n}
				</span>
			</div>
			<span className="poe-tour-seam" style={{ gridColumn: 4 }} aria-hidden="true" />
			<label
				htmlFor={id}
				className="poe-tour-text text-sm text-[#9a968c]"
				style={{ gridColumn: 5, gridRow: 2, alignSelf: "baseline", justifySelf: "end" }}
			>
				Between maps
			</label>
			<span className="poe-tour-text relative inline-flex" style={{ gridColumn: 6, gridRow: 2, alignSelf: "baseline" }}>
				<span className="poe-input poe-tour-box w-full">
					<input
						id={id}
						type="number"
						inputMode="decimal"
						step={0.5}
						value={text}
						onChange={(e) => {
							typing.current = true;
							setText(e.target.value);
							const v = tourSecs(e.target.value);
							if (v !== null) setSecs(v);
						}}
						onBlur={() => {
							typing.current = false;
							setText(String(p.secs));
						}}
					/>
					<span className="select-none text-[14px] text-[#8c8574]">s</span>
				</span>
				{/* the x on the first box's top-right corner's diagonal: a 22 px circle touching the corner (user) */}
				<button
					type="button"
					aria-label="End the tour"
					title="End the tour (Esc)"
					onClick={p.onEnd}
					className="poe-close absolute"
					style={{ width: 22, height: 22, left: "calc(100% - 3.2px)", top: -18.8 }}
				/>
			</span>
			<span
				className="poe-tour-text text-sm text-[#9a968c]"
				style={{ gridColumn: 5, gridRow: 4, alignSelf: "center", justifySelf: "end" }}
			>
				Whole tour
			</span>
			<span className="poe-tour-text inline-flex" style={{ gridColumn: 6, gridRow: 4, alignSelf: "stretch" }}>
				{/* worked out, not typed: in a softer colour (user) */}
				<output className="poe-input poe-tour-box w-full text-[#b3a993]" aria-label="Whole tour">
					{tourTotal(p.n, p.secs)}
				</output>
			</span>
		</div>
	);
}

/** The count clock (user's pick): the boss tracker's ring round the stone middle, its teal fill round to the stop shown,
 * a notch between stops (up to 24), "3/9" in the middle. */
function TourClock({ at, n, size = 50 }: { at: number; n: number; size?: number }) {
	const deg = clockDeg(at, n);
	const mask = `conic-gradient(#000 0 ${deg}deg, transparent ${deg}deg 360deg)`;
	const u = size / 111; // (the pictures' 111 px box)
	const nw = Math.max(1.6, 3 * u);
	const out = 56 * u; // the notch's outer end from the middle (the ring's band: 42..56 of the box)
	const img = { position: "absolute", inset: 0, width: "100%", height: "100%" } as const;
	return (
		<span
			role="img"
			className="relative inline-block"
			style={{ width: size, height: size }}
			aria-label={`stop ${at + 1} of ${n}`}
		>
			<img src={clockFace} alt="" style={img} />
			<img src={clockFill} alt="" style={{ ...img, WebkitMaskImage: mask, maskImage: mask }} />
			{clockNotches(n).map((a) => (
				<img
					key={a}
					src={clockNotch}
					alt=""
					style={{
						position: "absolute",
						left: size / 2 - nw / 2,
						top: size / 2 - out,
						width: nw,
						height: 15 * u,
						transformOrigin: `${nw / 2}px ${out}px`,
						transform: `rotate(${a}deg)`,
					}}
				/>
			))}
			<span
				className="poe-tour-text absolute inset-0 grid place-items-center text-white"
				style={{ fontSize: Math.round(size * 0.25), fontVariant: "normal" }}
			>
				{at + 1}/{n}
			</span>
		</span>
	);
}

/**
 * Where the drum stands (the shown stop's index, fractional while it turns, not wrapped round). User: the pictures turn
 * smoothly from one place to the next with the camera, the stop snapping into the frame's notches when the map has
 * finished its pan there, and resting there, lit, while the camera only zooms in. So a new stop (the arrows, ← →, a
 * side stop, Play) starts the drum turning the shorter way round, keeping pace with the stop's way to the screen's
 * middle (panApproach: on screen, so evenly through the flight's zoom out, pan and zoom in; TOUR_SNAP_AT of the turn),
 * the rest snapping in once it is there (TOUR_PAN_DONE_PX), though the camera may still be zooming; with no pan to
 * follow, it turns by itself.
 */
function useDrumPos(at: number, n: number, stop: Bookmark | undefined): number {
	const map = useAppStore((s) => s.map);
	const view = useContext(MapViewContext); // (none outside the map: the drum steps)
	const [pos, setPos] = useState(at);
	const now = useRef(at);
	const flight = useRef<{ from: number; to: number; end: Point; start: number; done: number } | null>(null);
	const frame = useRef(0);
	const put = (p: number) => {
		now.current = p;
		setPos(p);
	};
	const turn = (to: number, ms: number) => {
		cancelAnimationFrame(frame.current);
		const [from, t0] = [now.current, performance.now()];
		// (timed by performance.now, not the frame's own time: a frame's time can be from before the turn began, which
		// sent the drum the wrong way: self review)
		const step = () => {
			const u = Math.min(1, Math.max(0, (performance.now() - t0) / ms));
			put(from + (to - from) * (1 - (1 - u) ** 3)); // (easing out: it settles)
			if (u < 1) frame.current = requestAnimationFrame(step);
		};
		frame.current = requestAnimationFrame(step);
	};
	const turnRef = useRef(turn);
	turnRef.current = turn;
	// px on screen between a spot and the screen's middle
	const offRef = useRef<(end: Point) => number>(() => 0);
	offRef.current = (end: Point) => {
		if (!map || !view) return 0;
		const [a, b] = [map.project(view.geo.toLngLat(end[0], end[1])), map.project(map.getCenter())];
		return Math.hypot(a.x - b.x, a.y - b.y);
	};

	// a new stop: from where the drum stands to it, the shorter way round, following the stop's way to the middle
	const stopX = stop?.x;
	const stopY = stop?.y;
	useEffect(() => {
		if (!n || stopX === undefined || stopY === undefined) return;
		const from = now.current;
		const to = from + drumDelta(from, at, n);
		if (Math.abs(to - from) < 1e-6) return;
		cancelAnimationFrame(frame.current);
		if (!map || !view || !mapAlive(map)) {
			now.current = to;
			setPos(to);
			return;
		}
		const end: Point = [stopX, stopY];
		const f = { from, to, end, start: offRef.current(end), done: 0 };
		flight.current = f;
		// no pan comes (the camera there already): it turns by itself
		const wait = setTimeout(() => {
			if (flight.current === f && f.done === 0) {
				flight.current = null;
				turnRef.current(to, TOUR_TURN_MS);
			}
		}, TOUR_PAN_WAIT_MS);
		return () => clearTimeout(wait);
	}, [at, n, stopX, stopY, map, view]);

	useEffect(() => {
		if (!map || !view) return;
		const onMove = () => {
			const f = flight.current;
			if (!f) return;
			// how far the stop has come to the middle (never back: the flight's zoom can stretch what is left)
			f.done = Math.max(f.done, panApproach(f.start, offRef.current(f.end)));
			// there, with only the zoom left: it snaps into the frame now, the border lit, and rests while the camera
			// zooms in (user: it crept on through the zoom and lit only when the camera stopped)
			if (f.done >= 1) {
				flight.current = null;
				turnRef.current(f.to, TOUR_SNAP_MS);
				return;
			}
			now.current = f.from + (f.to - f.from) * f.done * TOUR_SNAP_AT;
			setPos(now.current);
		};
		// the camera stopped: there, the stop snaps in. Not there (a flight stopped for the next one, a drag): the rest
		// turns by itself unless the camera moves on
		let check: ReturnType<typeof setTimeout> | undefined;
		const onEnd = () => {
			const f = flight.current;
			if (!f) return;
			clearTimeout(check);
			if (panApproach(f.start, offRef.current(f.end)) >= 1) {
				flight.current = null;
				turnRef.current(f.to, TOUR_SNAP_MS);
				return;
			}
			check = setTimeout(() => {
				if (flight.current === f && !map.isMoving()) {
					flight.current = null;
					turnRef.current(f.to, TOUR_TURN_MS);
				}
			}, TOUR_PAN_WAIT_MS / 2);
		};
		map.on("move", onMove);
		map.on("moveend", onEnd);
		return () => {
			clearTimeout(check);
			map.off("move", onMove);
			map.off("moveend", onEnd);
		};
	}, [map, view]);
	useEffect(() => () => cancelAnimationFrame(frame.current), []);
	return pos;
}

/** The keystone header (trimmed along its own curve), the gold arrows and the drum of stops, each in its frame: the
 * shown one in the selected frame (the mirrored one, its notches under the selection bars' chevrons; the bars stay in
 * the middle, on the rims' thin lines), the others in the plain frame turning away and fading, each clickable; the
 * drum turns with the camera (useDrumPos). */
function TourHeader({ stops, at, onGo }: { stops: Bookmark[]; at: number; onGo: (i: number) => void }) {
	const n = stops.length;
	const pos = useDrumPos(at, n, stops[at]);
	const s = tourSelector();
	const arrows = tourArrows();
	const box = (b: Box) => ({ left: b.left, right: b.right, top: b.top, width: b.width, height: b.height });
	return (
		<div className="poe-tour-header w-full" style={{ ["--tour-h" as string]: `${TOUR_H}px`, clipPath: tourClip() }}>
			<button
				type="button"
				className="poe-tour-arrow"
				style={box(arrows.back)}
				aria-label="Back"
				title="Back (←)"
				onClick={() => onGo(at - 1)}
			>
				<img src={arrowBack} alt="" />
			</button>
			{drumStops(pos, n).map((d) => {
				const shown = Math.abs(d.k) < 0.5; // (in the middle: not one to go to)
				return (
					<button
						key={d.j}
						type="button"
						data-k={d.k.toFixed(2)}
						aria-label={shown ? undefined : `Go to ${stops[d.i].name}`}
						aria-hidden={shown || undefined}
						tabIndex={shown ? -1 : undefined}
						title={stops[d.i].name}
						onClick={() => !shown && onGo(d.i)}
						className="absolute"
						style={{
							left: `calc(50% + ${d.x}px)`,
							top: s.cy,
							width: d.size,
							height: d.size,
							opacity: d.opacity,
							zIndex: 3 - Math.round(Math.abs(d.k)),
							transform: `translate(-50%, -50%) perspective(320px) rotateY(${d.turn}deg)`,
						}}
					>
						<StopPicture stop={stops[d.i]} />
						{/* its frame moves with it: the plain one, and in the middle the selected one with its notches and
						    gold (user: the frame and picture move, the indent and colour coming once it is in the middle) */}
						{(
							[
								[sideFrame, "side", TOUR_SIDE_FRAME, 1 - drumSelected(d.k)],
								[selFrame, "selected", TOUR_SEL_FRAME, drumSelected(d.k)],
							] as const
						).map(([src, kind, scale, opacity]) => (
							<img
								key={kind}
								src={src}
								alt=""
								data-frame={kind}
								// (max-w-none: the base style caps a picture at its box's width, which squeezed the
								// frame round the picture to 100% and let the picture show at its right: self review)
								className="pointer-events-none absolute max-w-none"
								style={{
									inset: `${(-(scale - 1) / 2) * 100}%`,
									width: `${scale * 100}%`,
									height: `${scale * 100}%`,
									opacity,
								}}
							/>
						))}
					</button>
				);
			})}
			<img
				src={bars}
				alt=""
				className="pointer-events-none absolute z-[5]"
				style={{ left: `calc(50% + ${s.barsLeft}px)`, top: s.barsTop, width: s.barsW, height: s.barsH }}
			/>
			<button
				type="button"
				className="poe-tour-arrow"
				style={box(arrows.next)}
				aria-label="Next"
				title="Next (→)"
				onClick={() => onGo(at + 1)}
			>
				<img src={arrowNext} alt="" />
			</button>
		</div>
	);
}

/** A stop's map preview, as Find's rows show it (the ground round it from the map's own tiles); blank while none. */
function StopPicture({ stop }: { stop: Bookmark }) {
	const app = useAppClient();
	const state = useAppState().data;
	const [failed, setFailed] = useState("");
	const gen = state?.generation;
	const url = gen === undefined ? "" : app.cropUrl(stop.x, stop.y, gen, state?.terrain_version ?? 0);
	// (pinned to its box: in a grid its 64 px picture set the track and spilled past a smaller side frame: self review)
	if (!url || failed === url) return <span className="absolute inset-0 bg-map" />;
	return (
		<img src={url} alt="" onError={() => setFailed(url)} className="absolute inset-0 size-full bg-map object-cover" />
	);
}
