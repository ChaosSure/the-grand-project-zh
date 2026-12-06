import { expect, test } from "@playwright/test";

test("changes the UI language and searches the current atlas in Chinese", async ({ page }) => {
	await page.goto("/");
	await page.getByRole("button", { name: "Language", exact: true }).click();
	await page.getByRole("menuitem", { name: "简体中文" }).click();
	await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
	await expect(page.getByRole("button", { name: "文件", exact: true })).toBeVisible();
	await page.getByRole("tab", { name: "查找", exact: true }).click();
	await page.getByRole("textbox", { name: "查找" }).fill("瓦尔城市");
	await expect(page.getByRole("list", { name: "搜索结果" }).getByRole("button", { name: /瓦尔城市/ })).toBeVisible();
	await page.reload();
	await expect(page.getByRole("button", { name: "文件", exact: true })).toBeVisible();
	await page.getByRole("button", { name: "语言", exact: true }).click();
	await page.getByRole("menuitem", { name: "繁體中文" }).click();
	await expect(page.locator("html")).toHaveAttribute("lang", "zh-TW");
	await page.getByRole("button", { name: "語言", exact: true }).click();
	await page.getByRole("menuitem", { name: "English" }).click();
	await expect(page.getByRole("button", { name: "File", exact: true })).toBeVisible();
});

test("localizes map settings and saves the original setting values", async ({ page }) => {
	await page.goto("/");
	await page.getByRole("button", { name: "Language", exact: true }).click();
	await page.getByRole("menuitem", { name: "简体中文" }).click();
	await page.getByRole("tab", { name: "视图", exact: true }).click();
	await page.getByRole("tab", { name: "地图设置", exact: true }).click();
	const mapSettings = page.getByRole("tabpanel", { name: "地图设置" });
	for (const name of [
		"背景 原始截图",
		"侧栏 左侧",
		"连线 实线 · 自动宽度",
		"图标 游戏原图 · 1.0x",
		"地图 圆形 · 1.0x",
		"书签 位于图标上 · 1.0x",
		"城市地貌与地标 颜色",
		"着色方式 关闭",
	]) {
		await expect(mapSettings.getByRole("button", { name, exact: true })).toBeVisible();
	}

	await mapSettings.getByRole("button", { name: /^城市地貌与地标/ }).click();
	await expect(mapSettings.getByLabel("瓦尔地貌", { exact: true })).toBeVisible();
	await mapSettings.getByRole("button", { name: /^连线/ }).click();
	await mapSettings.getByRole("combobox", { name: "样式", exact: true }).click();
	const saved = page.waitForResponse(
		(response) => response.url().endsWith("/api/settings") && response.request().method() === "PATCH" && response.ok(),
	);
	await page.getByRole("option", { name: "虚线", exact: true }).click();
	await expect(mapSettings.getByRole("combobox", { name: "样式", exact: true })).toHaveText("虚线");
	expect((await saved).request().postDataJSON()).toEqual({ style: { path_style: "dashed" } });

	await page.getByRole("tab", { name: "3D 视图设置", exact: true }).click();
	await expect(page.getByRole("button", { name: /^地形 在 .+ 处淡出$/ })).toBeVisible();
	await page.getByRole("button", { name: "语言", exact: true }).click();
	await page.getByRole("menuitem", { name: "繁體中文" }).click();
	await expect(page.getByRole("button", { name: /^地形 在 .+ 處淡出$/ })).toBeVisible();
	await page.getByRole("button", { name: "語言", exact: true }).click();
	await page.getByRole("menuitem", { name: "English" }).click();
	await page.getByRole("tab", { name: "Map settings", exact: true }).click();
	const englishSettings = page.getByRole("tabpanel", { name: "Map settings" });
	const paths = englishSettings.getByRole("button", { name: "Paths", exact: true });
	await expect(paths).toHaveAttribute("aria-expanded", "true");
	const style = englishSettings.getByRole("combobox", { name: "style", exact: true });
	await expect(style).toHaveText("dashed");
	await style.click();
	await page.getByRole("option", { name: "solid", exact: true }).click();
});
