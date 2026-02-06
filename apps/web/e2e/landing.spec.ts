import { test, expect } from "@playwright/test";

test.describe("Landing Page", () => {
  test("should display the hero section", async ({ page }) => {
    await page.goto("/");

    // Check for main heading
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // Check for CTA buttons (multiple exist, just need one visible)
    await expect(
      page
        .getByRole("link", { name: /get started|sign up|start free/i })
        .first(),
    ).toBeVisible();
  });

  test("should navigate to signin page", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("link", { name: /sign in/i }).click();

    // URL is /auth/signin (with locale prefix)
    await expect(page).toHaveURL(/.*auth\/signin/);
  });

  test("should be responsive on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/");

    // Hero should still be visible on mobile
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("should display platform integrations", async ({ page }) => {
    await page.goto("/");

    // Check for platform logos/names
    await expect(page.getByText("Discord").first()).toBeVisible();
    await expect(page.getByText("Slack").first()).toBeVisible();
    await expect(page.getByText("Gmail").first()).toBeVisible();
  });

  test("should have working footer links", async ({ page }) => {
    await page.goto("/");

    // Check footer links exist
    await expect(page.getByRole("link", { name: /privacy/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /terms/i })).toBeVisible();
  });
});
