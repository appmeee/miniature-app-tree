import { test, expect } from "@playwright/test";

test.describe("Landing Page", () => {
  test("should display the one big message", async ({ page }) => {
    await page.goto("/");

    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toBeVisible();
    await expect(heading).toHaveText("All your messages. Under your rules.");
    await expect(page.getByText("Power. Governed.")).toBeVisible();
    await expect(
      page.getByText("15+ platforms. One inbox. AI with safety rails."),
    ).toBeVisible();
    const getStarted = page.getByRole("link", { name: "Get Started" });
    await expect(getStarted).toBeVisible();
    await expect(getStarted).toHaveAttribute("href", /\/setup$/);
  });

  test("should navigate to signin page", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("link", { name: /sign in/i }).click();

    await expect(page).toHaveURL(/.*auth\/signin/);
  });

  test("should be responsive on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const sidewaysScroll = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sidewaysScroll).toBeLessThanOrEqual(0);
  });

  test("should display platform integrations", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByText("Discord").first()).toBeVisible();
    await expect(page.getByText("Slack").first()).toBeVisible();
    await expect(page.getByText("Gmail").first()).toBeVisible();
  });

  test("should play the product simulation under the message", async ({ page }) => {
    await page.goto("/");

    await expect(
      page.getByRole("button", { name: "Pause the simulation" }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("list", { name: "What the simulation shows" })
        .getByRole("listitem"),
    ).toHaveCount(6);
  });

  test("should open the simulation full screen and return focus on close", async ({
    page,
  }) => {
    await page.goto("/");

    const watch = page.getByRole("button", { name: "Watch it work", exact: true });
    await watch.click();
    const dialog = page.getByRole("dialog", { name: "Watch it work" });
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("list", { name: "Chapters" }).getByRole("button"),
    ).toHaveCount(6);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(watch).toBeFocused();
  });

  test("should have working footer links", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("link", { name: /privacy/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /terms/i })).toBeVisible();
  });
});
