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
