import { test, expect } from "@playwright/test";

test.describe("Vaultora Marketplace Responsive & Multi-Role Flows", () => {
  test("public pages and storefront render cleanly without horizontal overflow and hide mobile buttons on desktop site", async ({
    page,
  }, testInfo) => {
    const isMobileView = testInfo.project.name === "mobile-chrome";

    for (const path of [
      "/",
      "/explore",
      "/stores",
      "/pricing",
      "/affiliate-program",
      "/product/obsidian-fintech-ui-kit",
      "/product/saas-design-tokens-cheatsheet-free",
      "/product/design-founders-vip-telegram",
      "/store/aarav-ui-studio",
    ]) {
      await page.goto(path);
      await expect(page.locator("h1").first()).toBeVisible();
      const overflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > window.innerWidth + 2;
      });
      expect(overflow, `Horizontal overflow detected on ${path}`).toBe(false);
    }

    // Verify Desktop Site (both 1440px and 980px mobile-desktop-site) hides mobile menu button & shows full nav
    await page.goto("/");
    if (isMobileView) {
      await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
    } else {
      await expect(page.getByRole("button", { name: "Open menu" })).toBeHidden();
      await expect(page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Explore Products" })).toBeVisible();
    }

    // Verify Storefront UI: Search input, SuperProfile bio links, Buy & Page buttons, Light/Dark toggle, and mobile-only bottom bar
    await page.goto("/store/aarav-ui-studio");
    await expect(page.getByPlaceholder("Search digital products...")).toBeVisible();
    await expect(page.getByText("Verified Creator").first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Buy" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Page" }).first()).toBeVisible();
    if (isMobileView) {
      await expect(page.getByRole("navigation", { name: "Store mobile navigation" })).toBeVisible();
    } else {
      await expect(page.getByRole("navigation", { name: "Store mobile navigation" })).toBeHidden();
    }
  });

  test("visitor -> signup -> minimal buyer dashboard -> seller onboarding preserving unified account -> open store", async ({
    page,
    browserName,
  }, testInfo) => {
    const unique = `${Date.now().toString(36)}_${testInfo.project.name.replace(/[^a-z0-9]/gi, "")}_${browserName}`;
    const email = `e2e-${unique}@vaultora.test`;

    // 1. Click Start Selling in footer while logged out -> routes through login with next=/seller/onboarding
    await page.goto("/");
    await page.locator("footer").getByRole("link", { name: "Start Selling" }).first().click();
    await expect(page).toHaveURL(/\/login\?next=\/seller\/onboarding/);

    // 2. Register new account cleanly on /signup
    await page.goto("/signup");
    await page.getByPlaceholder("Aarav Sharma").fill("E2E Buyer Creator");
    await page.getByPlaceholder("you@example.com").fill(email);
    await page.getByPlaceholder("StrongPass123").fill("VaultoraE2E#2026");
    await page.locator('input[type="checkbox"]').first().check();
    await page.getByRole("button", { name: /Create Account/i }).click();

    await expect(page).toHaveURL(/\/account/);
    await expect(page.getByRole("heading", { name: "Account Overview" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Seller Dashboard" })).toHaveCount(0);

    // 3. Convert Buyer to Seller via Seller Onboarding
    await page.goto("/seller/onboarding");
    const storeName = `E2E Store ${unique.slice(0, 12)}`;
    await page.getByPlaceholder("e.g. PixelCraft Studio").fill(storeName);
    await page
      .getByPlaceholder(/Describe the digital products/i)
      .fill("Automated end-to-end verified digital studio offering templates and guides.");
    await page.locator('input[type="checkbox"]').check();
    await page.getByRole("button", { name: /Create Store & Continue/i }).click();

    await expect(page).toHaveURL(/\/seller\/dashboard/);
    await expect(page.getByRole("heading", { name: `${storeName} Dashboard` })).toBeVisible();

    // 4. Verify Buyer capabilities remain intact & footer dynamically shows Open Your Store
    await page.goto("/account");
    await expect(page.getByRole("heading", { name: "Account Overview" })).toBeVisible();

    await page.goto("/");
    await expect(
      page.locator("footer").getByRole("link", { name: "Open Your Store" }).first()
    ).toBeVisible();

    // 5. Ordinary user cannot access /control-center
    await page.goto("/control-center");
    await expect(page.getByText(/403 — Access Denied/i)).toBeVisible();
  });
});
