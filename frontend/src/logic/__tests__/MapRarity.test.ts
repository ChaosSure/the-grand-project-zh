import { describe, expect, it } from "vitest";
import { hasAbyss, kindLine, plural, rarityOf } from "@/logic/MapRarity";

describe("MapRarity", () => {
	it("rarity by how many icons, runic with an Expedition (user's rule)", () => {
		expect([0, 1, 2, 3, 4, 7].map((n) => rarityOf(n, []))).toEqual([
			"normal",
			"normal",
			"magic",
			"rare",
			"unique",
			"unique",
		]);
		expect(rarityOf(1, ["Expedition"])).toBe("runic");
		expect(rarityOf(5, ["Expedition", "Breach"])).toBe("runic");
	});

	it("the second line: the first kind in the user's order, else Map", () => {
		expect(kindLine(["MapBossSpecial", "Irradiated"], { kind: "City", name: "Vaal city" })).toBe("Vaal City");
		expect(kindLine(["MapBossSpecial", "Expedition"])).toBe("Deadly Boss");
		expect(kindLine(["Expedition", "Abyss"])).toBe("Grand Expedition");
		expect(kindLine(["AbyssOverrun", "Hideout"])).toBe("Abyssal Map");
		expect(kindLine(["Hideout"], { kind: "Breach stronghold", name: "Breach stronghold" })).toBe("Breach Stronghold");
		expect(kindLine(["HideoutRed", "Corruption"])).toBe("Hideout");
		expect(kindLine(["CorruptionNexus", "Sanctification"])).toBe("Corrupted Map");
		expect(kindLine(["SanctificationBoss", "Irradiated"])).toBe("Cleansed Map");
		expect(kindLine(["Irradiated", "Delirium"])).toBe("Irradiated Map");
		expect(kindLine(["Delirium", "Breach"])).toBe("Delirious Map");
		expect(kindLine(["Breach", "StrongBox"])).toBe("Map");
		expect(kindLine([])).toBe("Map");
	});

	it("an Abyss icon of any of its kinds; plurals", () => {
		expect(["Abyss", "AbyssOverrun", "AbyssalDepths"].map((i) => hasAbyss([i]))).toEqual([true, true, true]);
		expect(hasAbyss(["Breach"])).toBe(false);
		expect([plural(1, "path"), plural(3, "path")]).toEqual(["1 path", "3 paths"]);
	});
});
