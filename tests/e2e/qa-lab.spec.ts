import { test, expect } from "@playwright/test";

test("QA lab is reachable from the portfolio", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Explore QA Lab" }).click();
  await expect(page).toHaveURL(/\/qa-lab\/?$/);
  await expect(page.getByRole("heading", { name: "QA Automation Lab", level: 1 })).toBeVisible();
});

test("demo login, cart, checkout and reset", async ({ page }) => {
  await page.goto("/qa-lab/");
  await page.getByLabel("Email", { exact: true }).fill("demo@example.com");
  await page.getByLabel("Password", { exact: true }).fill("wrong");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await expect(page.locator("#login-status")).toHaveText("Invalid email or password.");
  await page.getByLabel("Password", { exact: true }).fill("Demo123!");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await expect(page.locator("#login-status")).toHaveText("Signed in successfully.");
  await page.getByLabel("Search products").fill("Keyboard");
  await expect(page.getByRole("button", { name: "Add Mouse to cart" })).toHaveCount(0);
  await page.getByTestId("add-keyboard").click();
  await expect(page.locator("#total")).toHaveText("Total: $49.00");
  await page.getByLabel("Name", { exact: true }).fill("Demo Customer");
  await page.getByLabel("Shipping address (fictional)").fill("123 Demo Street");
  await page.getByRole("button", { name: "Place demo order" }).click();
  await expect(page.locator("#order-status")).toHaveText("Demo order placed successfully.");
  await expect(page.locator("#total")).toHaveText("Total: $0.00");
  await page.getByRole("button", { name: "Reset demo" }).click();
  await expect(page.getByRole("button", { name: "Login", exact: true })).toBeVisible();
});
