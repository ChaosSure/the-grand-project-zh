import { describe, expect, it } from "vitest";
import type { SourceShot } from "@/domain/find/Sources";
import { screenshotGroups, sourcesTitle } from "@/logic/ScreenshotGroups";

const shot = (name: string, found?: boolean, clear?: boolean): SourceShot => ({
	name,
	w: 1920,
	h: 1080,
	px: 1,
	py: 2,
	exists: true,
	...(found === undefined ? {} : { found, clear }),
});

describe("screenshotGroups", () => {
	it("a map: the clear ones, then the rest of its area saying why, each in the order sent (user's split)", () => {
		const shots = [
			shot("hud", true, false),
			shot("a", true, true),
			shot("missed", false, false),
			shot("b", true, true),
		];
		const groups = screenshotGroups(shots, true);
		expect(groups.map((g) => [g.title, g.rows.map((r) => [r.shot.name, r.why])])).toEqual([
			[
				"Shows the map clearly",
				[
					["a", null],
					["b", null],
				],
			],
			[
				"Also in the area",
				[
					["hud", "under the HUD"],
					["missed", "not found"],
				],
			],
		]);
	});

	it("a spot on no map: its area alone (user: one count)", () => {
		const groups = screenshotGroups([shot("x"), shot("y")], false);
		expect(groups.map((g) => [g.title, g.rows.map((r) => r.shot.name)])).toEqual([["Covers the area", ["x", "y"]]]);
		expect(groups[0].rows.every((r) => r.why === null)).toBe(true);
	});

	it("the window's title is its spot, rounded (user: the place covers maps and areas)", () => {
		expect(sourcesTitle({ at: [-12963.4, 579.6], map: 780 })).toBe("Screenshots of -12963, 580");
	});
});
