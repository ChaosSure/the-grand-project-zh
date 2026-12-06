import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { setLocale, translate, useTranslation } from "@/i18n/Locale";

afterEach(() => {
	setLocale("en");
	localStorage.removeItem("grand-project.locale");
});

test("subscribers switch languages without reloading and the selection is saved", () => {
	const { result } = renderHook(useTranslation);
	act(() => setLocale("zh-CN"));
	expect(result.current.t("Route here")).toBe("规划到这里的路线");
	expect(document.documentElement.lang).toBe("zh-CN");
	expect(localStorage.getItem("grand-project.locale")).toBe("zh-CN");
	act(() => setLocale("zh-TW"));
	expect(result.current.t("Atlas")).toBe("輿圖");
	act(() => setLocale("en"));
	expect(result.current.t("Route here")).toBe("Route here");
});

test("interpolation leaves user data alone and unknown text falls back", () => {
	setLocale("zh-CN");
	expect(translate('{1} match(es) for "{2}"', 2, "{1}")).toBe("“{1}”有 2 条结果");
	expect(translate("untranslated details")).toBe("untranslated details");
});
