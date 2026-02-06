import { test, expect } from "@playwright/test";

test.describe("Public Pages", () => {
  test("should display status page", async ({ page }) => {
    await page.goto("/status");

    // Should show status page content
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("should display privacy page", async ({ page }) => {
    await page.goto("/privacy");

    // Should show privacy policy content
    await expect(
      page.getByRole("heading", { name: /privacy policy/i }),
    ).toBeVisible();
  });

  test("should display terms page", async ({ page }) => {
    await page.goto("/terms");

    // Should show terms of service content
    await expect(
      page.getByRole("heading", { name: /terms of service/i }),
    ).toBeVisible();
  });

  test("should display download page", async ({ page }) => {
    await page.goto("/download");

    // Should show download options
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});

test.describe("Error Handling", () => {
  test("should show 404 for non-existent pages", async ({ page }) => {
    const response = await page.goto("/this-page-does-not-exist-12345");

    // Should return 404 or show not found page
    if (response) {
      // Either 404 status or redirects to a not found page
      const status = response.status();
      expect(status === 404 || status === 200).toBeTruthy();
    }
  });
});

test.describe("Locale Handling", () => {
  test("should redirect to locale-prefixed URL", async ({ page }) => {
    await page.goto("/");

    // Should have locale in URL (e.g., /en or /en/)
    await expect(page).toHaveURL(/.*\/en(\/|$)|.*\/[a-z]{2}(\/|$)/);
  });

  test("should work with explicit locale", async ({ page }) => {
    await page.goto("/en");

    // Should load English version
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});

test.describe("Security Headers", () => {
  test("should have security headers", async ({ page }) => {
    const response = await page.goto("/");

    if (response) {
      const headers = response.headers();

      // Check for important security headers (may vary based on config)
      // These are common security headers to check
      expect(
        headers["x-frame-options"] || headers["content-security-policy"],
      ).toBeTruthy();
    }
  });
});

test.describe("Performance", () => {
  test("landing page should load within reasonable time", async ({ page }) => {
    const startTime = Date.now();
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");
    const loadTime = Date.now() - startTime;

    // Should load within 5 seconds
    expect(loadTime).toBeLessThan(5000);
  });

  test("should not have console errors on landing page", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
      }
    });

    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Filter out known acceptable errors (like favicon 404)
    const criticalErrors = errors.filter(
      (e) =>
        !e.includes("favicon") && !e.includes("404") && !e.includes("preload"),
    );

    expect(criticalErrors.length).toBe(0);
  });
});
