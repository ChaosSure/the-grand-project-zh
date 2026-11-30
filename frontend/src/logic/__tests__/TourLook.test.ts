import { describe, expect, it } from "vitest";
import {
	clockDeg,
	clockNotches,
	curveBottom,
	drumDelta,
	drumLook,
	drumSelected,
	drumStops,
	panApproach,
	TOUR_H,
	TOUR_NOTCHES_MAX,
	TOUR_SECS_MAX,
	TOUR_SECS_MIN,
	TOUR_SEL_FADE,
	tourArrows,
	tourClip,
	tourDrum,
	tourSecs,
	tourSelector,
	tourSides,
	tourTotal,
} from "@/logic/TourLook";

describe("TourLook", () => {
	it("the bottom curve is the top one mirrored, carried on to the picture's bottom (user)", () => {
		const bot = curveBottom();
		expect(bot[0]).toEqual([2, 73.25]); // the top's last point (2, 42.75) mirrored about row 58
		expect(bot[bot.length - 1][1]).toBe(118.5);
		expect(bot[bot.length - 1][0]).toBeCloseTo(43.26, 1);
		for (let i = 1; i < bot.length; i++) expect(bot[i][1]).toBeGreaterThan(bot[i - 1][1]); // down all the way
	});

	it("the trim: both ends traced, the right one mirrored, scaled to the header", () => {
		const clip = tourClip();
		expect(clip.startsWith("polygon(")).toBe(true);
		expect(clip).toContain("2.00px 42.75px"); // the top curve's end at the left side, 1:1 at 118 px
		expect(clip).toContain("calc(100% - 2.00px) 42.75px"); // and at the right
		expect(tourClip(TOUR_H / 2)).toContain("1.00px 21.38px"); // half as tall: half as far
	});

	it("the selector: the bars on the rims' thin lines, the frame between them, the chevrons on its notch", () => {
		const s = tourSelector();
		expect(s.barsTop + 2 * s.b).toBeCloseTo(12, 6); // the bars' outer bright line at header row 12
		expect(s.barsTop + 156 * s.b).toBeCloseTo(103, 6); // and at the bottom, row 102's end
		expect(s.frameTop - (s.barsTop + 8 * s.b)).toBeCloseTo(5 * s.b, 6); // 5 bar px under the top bar
		expect(s.cy).toBeCloseTo(57.5, 1); // the rims' middle
		expect(s.barsLeft + 84.5 * s.b).toBeCloseTo(-s.frame / 2 + (72 * s.frame) / 141, 6); // chevron on the notch
		expect(s.pic).toBeCloseTo(68, 0);
	});

	it("up to 3 stops each side, none twice", () => {
		expect([1, 2, 3, 4, 9, 40].map(tourSides)).toEqual([
			[0, 0],
			[0, 1],
			[1, 1],
			[1, 2],
			[3, 3],
			[3, 3],
		]);
	});

	it("the drum: side stops mirrored either side, smaller, fainter and turned away the further out", () => {
		const d = tourDrum(9);
		expect(d.map((s) => s.k).sort()).toEqual([-1, -2, -3, 1, 2, 3].sort());
		const right = d.filter((s) => s.k > 0).sort((a, b) => a.k - b.k);
		const left = d.filter((s) => s.k < 0).sort((a, b) => b.k - a.k);
		right.forEach((r, i) => {
			expect(left[i].x).toBeCloseTo(-r.x, 6);
			expect(left[i].turn).toBe(-r.turn);
		});
		for (let i = 1; i < 3; i++) {
			expect(right[i].size).toBeLessThan(right[i - 1].size);
			expect(right[i].opacity).toBeLessThan(right[i - 1].opacity);
			expect(right[i].x).toBeGreaterThan(right[i - 1].x);
		}
		expect(tourDrum(1)).toEqual([]);
	});

	it("the drum's look between places: the middle's, a side one's, and halfway between them", () => {
		const mid = drumLook(0);
		const one = tourDrum(9).find((d) => d.k === 1);
		expect(mid).toMatchObject({ x: 0, opacity: 1, turn: 0 });
		expect(mid.size).toBeCloseTo(tourSelector().pic, 6);
		expect(drumLook(1)).toMatchObject({ x: one?.x, size: one?.size, opacity: one?.opacity, turn: one?.turn });
		const half = drumLook(0.5);
		expect(half.x).toBeCloseTo((one?.x ?? 0) / 2, 6);
		expect(half.size).toBeCloseTo((mid.size + (one?.size ?? 0)) / 2, 6);
		expect(drumLook(-0.5).x).toBeCloseTo(-half.x, 6); // left: mirrored
		expect(drumLook(4).opacity).toBe(0); // past the side places: gone
	});

	it("the stops on the drum: steady places while it turns, none past the group's sides", () => {
		const rest = drumStops(2, 9);
		expect(rest.map((d) => d.k)).toEqual([-3, -2, -1, 0, 1, 2, 3]);
		expect(rest.map((d) => d.i)).toEqual([8, 0, 1, 2, 3, 4, 5]); // round the ends
		const turning = drumStops(2.5, 9);
		expect(turning.map((d) => d.j)).toEqual([-1, 0, 1, 2, 3, 4, 5, 6]); // one fading in, one out
		expect(turning[0].opacity).toBeLessThan(0.1); // (fading out past the far place)
		expect(turning[turning.length - 1].opacity).toBeLessThan(0.1);
		expect(drumStops(0, 1).map((d) => d.k)).toEqual([0]); // one stop: just it
		expect(drumStops(0.5, 3).every((d) => d.opacity >= 0)).toBe(true);
	});

	it("a stop's frame turns into the selected one only in the middle (user: with the snap)", () => {
		expect(drumSelected(0)).toBe(1);
		expect(drumSelected(TOUR_SEL_FADE / 2)).toBeCloseTo(0.5, 6);
		expect(drumSelected(-TOUR_SEL_FADE)).toBe(0);
		expect(drumSelected(0.5)).toBe(0);
	});

	it("the drum turns the shorter way round", () => {
		expect(drumDelta(2, 3, 9)).toBe(1);
		expect(drumDelta(8, 0, 9)).toBe(1); // past the end: on, not back 8
		expect(drumDelta(0, 8, 9)).toBe(-1);
		expect(drumDelta(2.4, 3, 9)).toBeCloseTo(0.6, 6); // from part-way
		expect(drumDelta(9, 2, 9)).toBe(2); // (from an unwrapped place)
	});

	it("how far the stop has come to the middle, on screen, 0..1", () => {
		expect(panApproach(1100, 1100, 20)).toBe(0);
		expect(panApproach(1100, 20, 20)).toBe(1); // there
		expect(panApproach(1100, 110, 20)).toBeCloseTo(1 - Math.log(5.5) / Math.log(55), 6); // log: even through a zoom
		expect(panApproach(1100, 2000, 20)).toBe(0); // (further than at the start: not back past 0)
		expect(panApproach(15, 300, 20)).toBe(1); // there already
	});

	it("the gold arrows where their art was before its margins were cut, 0.6 of the end in", () => {
		const { back, next } = tourArrows();
		expect(back.left).toBeCloseTo(61.8 + (6 * 67) / 103, 6);
		expect(next.right).toBeCloseTo(61.8, 6);
		expect(back.height).toBeCloseTo((97 * 67) / 103, 6);
	});

	it("the clock: filled round to the stop shown, a notch a stop up to 24", () => {
		expect(clockDeg(2, 9)).toBe(120);
		expect(clockDeg(8, 9)).toBe(360);
		expect(clockDeg(0, 0)).toBe(0);
		expect(clockNotches(9)).toHaveLength(9);
		expect(clockNotches(TOUR_NOTCHES_MAX + 1)).toEqual([]);
		expect(clockNotches(1)).toEqual([]);
	});

	it("the whole tour's time as m:ss, the waits between the stops", () => {
		expect(tourTotal(9, 2.4)).toBe("0:19");
		expect(tourTotal(3, 3.5)).toBe("0:07");
		expect(tourTotal(40, 3)).toBe("1:57");
		expect(tourTotal(1, 5)).toBe("0:00");
	});

	it("a typed time is kept within range; not a number is none", () => {
		expect(tourSecs("2")).toBe(2);
		expect(tourSecs("0.2")).toBe(TOUR_SECS_MIN);
		expect(tourSecs("100")).toBe(TOUR_SECS_MAX);
		expect(tourSecs("")).toBeNull();
		expect(tourSecs("x")).toBeNull();
	});
});
