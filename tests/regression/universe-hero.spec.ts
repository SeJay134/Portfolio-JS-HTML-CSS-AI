import { test, expect } from "@playwright/test";

// Gate the Chromium-specific launch flags before Playwright creates a page.
test.skip(({ browserName }) => browserName !== "chromium", "WebGL smoke check in Chromium");
test.use({ launchOptions: { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } });

test("project map replaces the portrait and works on small screens", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.text().includes("THREE.WebGLProgram: Shader Error")) errors.push(message.text());
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const map = page.getByRole("group", { name: "Interactive project map" });
  const canvas = map.locator("canvas");
  await expect(canvas).toBeVisible({ timeout: 15000 });
  await expect(map.locator("img")).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => (await canvas.boundingBox())?.width).toBeGreaterThan(300);
  await map.getByRole("combobox").selectOption("PYTHON");
  await expect(map.getByRole("link", { name: /World GDP Dashboard/ })).toBeVisible();
  const sheet = map.getByRole("dialog", { name: "Python projects" });
  await expect(sheet.getByRole("link")).toHaveCount(3);
  await expect.poll(() => sheet.locator("img").evaluateAll(images =>
    images.every(img => (img as HTMLImageElement).naturalWidth > 0)
  )).toBe(true);
  await map.getByRole("button", { name: /Orbit/ }).click();
  await expect(map.getByRole("link")).toHaveCount(0);
  await map.getByRole("button", { name: "Pause" }).click();
  await expect(map.getByRole("button", { name: "Resume" })).toBeVisible();
  await map.getByRole("button", { name: "Fullscreen", exact: true }).click();
  await map.getByRole("button", { name: "Exit fullscreen" }).click();
  await map.getByRole("combobox").selectOption("AI");
  await expect(page.getByRole("dialog", {name:"Ask AI UI preview"})).toBeVisible();
  await page.getByRole("button", {name:"Close chat"}).click();
  await expect(page.getByRole("navigation", {name:"Mobile navigation"})).toBeVisible();
  expect(errors).toEqual([]);
});
