/**
 * The bookmark tour's looks (user's design, nine rounds of mock-ups): the keystone header's trim, the selected stop's
 * frame and bars, the drum of stops, the gold arrows, the count clock and the times. Plain numbers worked out from the
 * game's pictures (tools.poe_art tour), so BookmarkTour only lays them out.
 */

/** px: the header's height, the 4k header picture's own (drawn 1:1, its rims whole pixels: user's pick). */
export const TOUR_H = 118;
/** s: the time between maps to start with, and what may be typed. */
export const TOUR_SECS = 3.5;
export const TOUR_SECS_MIN = 1;
export const TOUR_SECS_MAX = 60;
/** A notch per stop round the clock while there are this many stops or fewer (above, they would run together). */
export const TOUR_NOTCHES_MAX = 24;

/**
 * The header end's outer curve, traced row by row on the 4k picture (art px of its 103 x 118 left end, from where it
 * meets the top border round to the left side): the cut runs along the curve's outer edge, so neither a dark corner
 * stays outside it nor the curve's ends are cut (user: no round corner followed it, the curve isn't round). Its
 * straight side is at x 2, the end's two black outer columns cut there too (user: they stood out as a line).
 */
// biome-ignore format: a table of points
const CURVE_TOP: [number, number][] = [
	[39.69, -0.5], [37.9, 0.5], [36.11, 1.5], [34.32, 2.5], [32.53, 3.5], [30.91, 4.5], [28.51, 5.5], [27.16, 6.5],
	[25.93, 7.5], [24.3, 8.5], [22.95, 9.5], [21.93, 10.5], [20.84, 11.5], [19.73, 12.5], [18.56, 13.5], [17.56, 14.5],
	[16.49, 15.5], [15.66, 16.5], [14.74, 17.5], [13.82, 18.5], [12.9, 19.5], [11.9, 20.5], [11, 21.5], [10.19, 22.5],
	[9.68, 23.5], [8.96, 24.5], [8.11, 25.5], [7.56, 26.5], [6.78, 27.5], [6.43, 28.5], [5.98, 29.5], [5.79, 30.5],
	[5.5, 31.5], [5, 33.11], [4.5, 34.71], [4, 36.32], [3.5, 37.93], [3, 39.54], [2.5, 41.14], [2, 42.75],
];
/** art px: the bottom curve is the top one mirrored about this row (user: the bottom's own line fades and its own
 * trace cut into it; mirrored, the top's lies on it within half a pixel where it is solid). */
const CURVE_AXIS = 58;
/** art px: the header end's picture's height. */
const END_H = 118;

/** The bottom curve, from the left side round to the bottom edge: the top one mirrored, carried on along its own slope
 * past the picture's bottom (the mirror of the top edge lands short of it). */
export function curveBottom(top: [number, number][] = CURVE_TOP): [number, number][] {
	const bot = [...top].reverse().map(([x, y]): [number, number] => [x, 2 * CURVE_AXIS - y]);
	const [[x0, y0], [x1, y1]] = [bot[bot.length - 3], bot[bot.length - 1]];
	const slope = (x1 - x0) / (y1 - y0);
	for (let y = y1 + 1; bot[bot.length - 1][1] < END_H + 0.5; y++) bot.push([x1 + slope * (y - y1), y]);
	return bot;
}

/** The header's trim as a CSS clip-path for a header `h` px tall: the traced curve at both ends (the right end is the
 * left one mirrored: the game's two pictures are mirror copies). */
export function tourClip(h: number = TOUR_H): string {
	const a = h / END_H;
	const px = (v: number) => `${(v * a).toFixed(2)}px`;
	const left = ([x, y]: [number, number]) => `${px(x)} ${px(y)}`;
	const right = ([x, y]: [number, number]) => `calc(100% - ${px(x)}) ${px(y)}`;
	const bot = curveBottom();
	const pts = [
		...[...CURVE_TOP].reverse().map(left),
		...CURVE_TOP.map(right),
		...bot.map(right),
		...[...bot].reverse().map(left),
	];
	return `polygon(${pts.join(", ")})`;
}

/**
 * The selected stop, measured on the pictures (art rows of the 118 px header; px of the turned selection bars' picture):
 * the bars' outer bright line (their rows 2-3 / 154-155) on the rims' innermost thin lines (header rows 12-13 /
 * 101-102), so the two turn black above at the same row (user: "the gold rim and the arrow rim ... turning black at the
 * same time"); the frame between the bars 5 bar px off each (user's Photoshop picture), the picture in its opening.
 */
export function tourSelector(h: number = TOUR_H) {
	const a = h / END_H; // css px per header art px
	const b = (91 * a) / 154; // css px per bar px: bar rows 2..155 across header rows 12..103
	const barsTop = (12 - 2 * (91 / 154)) * a;
	const frame = 132 * b; // the frame (141 px picture) between the bars, 5 bar px off each
	const frameTop = barsTop + 13 * b;
	return {
		a,
		b,
		barsTop,
		barsW: 156 * b,
		barsH: 158 * b,
		/** the bars' left edge from the middle: their chevrons (at column 84 of the turned picture, not its middle) on
		 * the frame's notch (at 72 of its 141 px, 1.5 px right of its middle: user, the chevrons sat beside it) */
		barsLeft: -frame / 2 + (72 * frame) / 141 - 84.5 * b,
		frame,
		frameTop,
		/** the stops' middle line */
		cy: frameTop + frame / 2,
		/** the selected stop's picture, in the frame's opening (123 of its 141 px) */
		pic: (frame * 123) / 141,
	};
}

/** How many stops the drum shows left and right of the selected one: up to 3 each side, none twice. */
export function tourSides(n: number): [number, number] {
	const rest = Math.max(0, n - 1);
	return [Math.min(3, Math.floor(rest / 2)), Math.min(3, Math.ceil(rest / 2))];
}

/** A stop beside the selected one on the drum: `k` stops away (− left), its middle's offset from the drum's middle,
 * its size, how far it shows and its turn away (the turning drum: user's pick). */
export type DrumStop = { k: number; x: number; size: number; opacity: number; turn: number };

/** The side stops for `n` stops, nearest first on each side, turned and fading the further they are. */
export function tourDrum(n: number, h: number = TOUR_H): DrumStop[] {
	const { a, frame, pic } = tourSelector(h);
	const looks = [
		[0.74, 22, 0.85],
		[0.56, 42, 0.55],
		[0.42, 58, 0.32],
	];
	const [left, right] = tourSides(n);
	const out: DrumStop[] = [];
	let x = frame / 2 + 8 * a;
	looks.forEach(([f, turn, opacity], i) => {
		const size = pic * f;
		if (i < left) out.push({ k: -(i + 1), x: -(x + size / 2), size, opacity, turn });
		if (i < right) out.push({ k: i + 1, x: x + size / 2, size, opacity, turn: -turn });
		x += size + 7 * a;
	});
	return out;
}

/** A box in px: left / top from the header's left and top, or right from its right. */
export type Box = { left?: number; right?: number; top: number; width: number; height: number };

/**
 * The gold scroll arrows (B1: user's pick), at 0.6 of the end's width in from each end, as tall as 64 / 112 of the
 * header; their pictures cut to their art (the game's carry margins: the left one's art starts 6 px in and down of
 * its 103 x 103, the right one's 17 px in and 7 down of its 103 x 102), placed where the art was.
 */
export function tourArrows(h: number = TOUR_H): { back: Box; next: Box } {
	const cap = (h * 103) / END_H;
	const tall = Math.round((64 * h) / 112);
	const sl = tall / 103;
	const sr = tall / 102;
	return {
		back: { left: cap * 0.6 + 6 * sl, top: h / 2 - tall / 2 + 6 * sl, width: 85 * sl, height: 97 * sl },
		next: { right: cap * 0.6, top: h / 2 - tall / 2 + 7 * sr, width: 86 * sr, height: 95 * sr },
	};
}

/** The clock's teal fill: degrees round from the top, the stops toured so far (the one shown included). */
export function clockDeg(at: number, n: number): number {
	return n ? (360 * (Math.min(at, n - 1) + 1)) / n : 0;
}

/** The notches' angles, one between each two stops; none past TOUR_NOTCHES_MAX stops. */
export function clockNotches(n: number): number[] {
	return n > 1 && n <= TOUR_NOTCHES_MAX ? Array.from({ length: n }, (_v, i) => (i * 360) / n) : [];
}

/** The whole tour's time for `n` stops `secs` apart, as m:ss (the waits between them). */
export function tourTotal(n: number, secs: number): string {
	const t = Math.round(Math.max(0, n - 1) * secs);
	return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

/** A typed time between maps: kept within TOUR_SECS_MIN..MAX, or null when it isn't a number. */
export function tourSecs(text: string): number | null {
	const v = Number(text);
	if (text.trim() === "" || !Number.isFinite(v)) return null;
	return Math.min(TOUR_SECS_MAX, Math.max(TOUR_SECS_MIN, v));
}
