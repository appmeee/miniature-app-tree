import { test, expect } from "@playwright/test";

// Helper to login before tests that require authentication
async function login(page: import("@playwright/test").Page) {
  await page.goto("/auth/signin");
  await page
    .getByRole("textbox", { name: "Email" })
    .fill(process.env.TEST_USER_EMAIL || "e2e-test@appmeee.com");
  await page
    .getByRole("textbox", { name: "Password" })
    .fill(process.env.TEST_USER_PASSWORD || "X9#kL2$mNp@vQ7!wR4");
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/.*\/app/, { timeout: 15000 });
}

test.describe("App - Unauthenticated", () => {
  test("should redirect to signin when accessing app without auth", async ({
    page,
  }) => {
    await page.goto("/app");

    // Should redirect to signin
    await expect(page).toHaveURL(/.*auth\/signin/, { timeout: 10000 });
  });
});

test.describe("App - Authenticated", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("should display main app layout", async ({ page }) => {
    // Check for sidebar
    await expect(page.getByRole("complementary").first()).toBeVisible();

    // Check for main content area
    await expect(page.getByRole("main")).toBeVisible();

    // Check for user info in sidebar (multiple matches - name and email)
    await expect(page.getByText(/test user|e2e/i).first()).toBeVisible();
  });

  test("should display channel list in sidebar", async ({ page }) => {
    // Check for Channels heading
    await expect(
      page.getByRole("heading", { name: /channels/i }),
    ).toBeVisible();

    // Check for All Messages option
    await expect(
      page.getByRole("button", { name: /all messages/i }),
    ).toBeVisible();

    // Check for platform channels
    await expect(page.getByRole("button", { name: /gmail/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /discord/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /slack/i })).toBeVisible();
  });

  test("should display inbox area", async ({ page }) => {
    // Check for Inbox heading
    await expect(page.getByRole("heading", { name: /inbox/i })).toBeVisible();

    // Check for filter buttons (All, Starred)
    await expect(
      page.getByRole("button", { name: /all/i }).first(),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /starred/i })).toBeVisible();
  });

  test("should display command center header", async ({ page }) => {
    // Check for command center
    await expect(page.getByText(/command center/i)).toBeVisible();

    // Check for search functionality
    await expect(page.getByRole("button", { name: /search/i })).toBeVisible();
  });

  test("should display AI assistant section", async ({ page }) => {
    // Check for AI assistant controls
    await expect(page.getByText(/ai assistant/i)).toBeVisible();

    // Check for action buttons
    await expect(
      page.getByRole("button", { name: /prioritize/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /summarize/i }),
    ).toBeVisible();
  });

  test("should have working sign out button", async ({ page }) => {
    // Find and click sign out
    await page.getByRole("button", { name: /sign out/i }).click();

    // Should redirect to signin or home
    await expect(page).toHaveURL(/.*auth\/signin|^\/$/, { timeout: 10000 });
  });

  test("should have settings access", async ({ page }) => {
    // Look for settings button
    const settingsBtn = page.getByRole("button", { name: /settings/i });
    await expect(settingsBtn).toBeVisible();
  });
});

test.describe("App - Recovery Key Dialog", () => {
  test("should show recovery key dialog for new users", async ({ page }) => {
    // Create a fresh account to test recovery key flow
    await page.goto("/auth/signup");

    const uniqueEmail = `e2e-recovery-${Date.now()}@appmeee.com`;

    await page
      .getByRole("textbox", { name: /full name/i })
      .fill("Recovery Test User");
    await page.getByRole("textbox", { name: "Email" }).fill(uniqueEmail);
    await page
      .getByRole("textbox", { name: "Password", exact: true })
      .fill("Str0ng!P@ssw0rd#123");
    await page
      .getByRole("textbox", { name: /confirm password/i })
      .fill("Str0ng!P@ssw0rd#123");

    await page.getByRole("button", { name: /create account/i }).click();

    // Should redirect to signin
    await expect(page).toHaveURL(/.*auth\/signin/, { timeout: 10000 });

    // Login with new account
    await page.getByRole("textbox", { name: "Email" }).fill(uniqueEmail);
    await page
      .getByRole("textbox", { name: "Password" })
      .fill("Str0ng!P@ssw0rd#123");
    await page.getByRole("button", { name: /sign in/i }).click();

    // Wait for app to load
    await page.waitForURL(/.*\/app/, { timeout: 20000 });

    // Should show recovery key dialog
    await expect(page.getByRole("dialog")).toBeVisible({ timeout: 10000 });
    await expect(
      page.getByRole("heading", { name: /secure your messages/i }),
    ).toBeVisible();

    // Should have options for security key or passphrase
    await expect(
      page.getByRole("button", { name: /generate.*security key/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /passphrase/i }),
    ).toBeVisible();

    // Should have skip option
    await expect(page.getByRole("button", { name: /skip/i })).toBeVisible();
  });
});
