import { test, expect } from "@playwright/test";

test.describe("Authentication", () => {
  test("should show login form on Email tab", async ({ page }) => {
    await page.goto("/auth/signin");

    // Email tab should be selected by default
    await expect(page.getByRole("tab", { name: /email/i })).toBeVisible();

    // Check for email input (textbox with Email label)
    await expect(page.getByRole("textbox", { name: "Email" })).toBeVisible();

    // Check for password input
    await expect(page.getByRole("textbox", { name: "Password" })).toBeVisible();

    // Check for submit button
    await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
  });

  test("should show OAuth providers on OAuth tab", async ({ page }) => {
    await page.goto("/auth/signin");

    // Click on OAuth tab
    await page.getByRole("tab", { name: /oauth/i }).click();

    // Wait for tab content to load
    await page.waitForTimeout(500);

    // Check for OAuth buttons (Google, Discord)
    const oauthSection = page.getByRole("tabpanel");
    await expect(oauthSection.getByRole("button").first()).toBeVisible();
  });

  test("should show validation on empty form submit", async ({ page }) => {
    await page.goto("/auth/signin");

    // Try to submit empty form
    await page.getByRole("button", { name: /sign in/i }).click();

    // Form should still be on signin page (not redirected)
    await expect(page).toHaveURL(/.*auth\/signin/);
  });

  test("should show error for invalid credentials", async ({ page }) => {
    await page.goto("/auth/signin");

    // Fill in invalid credentials
    await page.getByRole("textbox", { name: "Email" }).fill("invalid@test.com");
    await page
      .getByRole("textbox", { name: "Password" })
      .fill("wrongpassword123");

    // Submit form
    await page.getByRole("button", { name: /sign in/i }).click();

    // Should show error message
    await expect(page.getByText(/invalid|error|incorrect/i)).toBeVisible({
      timeout: 10000,
    });
  });

  test("should navigate to signup page", async ({ page }) => {
    await page.goto("/auth/signin");

    // Click sign up link
    await page.getByRole("link", { name: /sign up/i }).click();

    // Should navigate to signup
    await expect(page).toHaveURL(/.*auth\/signup/);
  });

  test("should show signup form", async ({ page }) => {
    await page.goto("/auth/signup");

    // Check for signup form fields
    await expect(
      page.getByRole("textbox", { name: /full name|name/i }),
    ).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Email" })).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: "Password", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: /confirm password/i }),
    ).toBeVisible();

    // Check for create account button
    await expect(
      page.getByRole("button", { name: /create account/i }),
    ).toBeVisible();
  });

  test("should redirect to app after successful login", async ({ page }) => {
    // Skip if no test credentials provided
    test.skip(
      !process.env.TEST_USER_EMAIL,
      "Requires TEST_USER_EMAIL and TEST_USER_PASSWORD env vars",
    );

    await page.goto("/auth/signin");

    await page
      .getByRole("textbox", { name: "Email" })
      .fill(process.env.TEST_USER_EMAIL!);
    await page
      .getByRole("textbox", { name: "Password" })
      .fill(process.env.TEST_USER_PASSWORD!);
    await page.getByRole("button", { name: /sign in/i }).click();

    // Should redirect to app after login
    await expect(page).toHaveURL(/.*\/app/, { timeout: 15000 });
  });

  test("should show forgot password link", async ({ page }) => {
    await page.goto("/auth/signin");

    await expect(
      page.getByRole("link", { name: /forgot password/i }),
    ).toBeVisible();
  });
});
