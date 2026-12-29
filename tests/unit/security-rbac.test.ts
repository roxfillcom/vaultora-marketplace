import { describe, expect, it } from "vitest";
import { assertSameOrigin, getCapabilities } from "@/server/rbac/guards";

describe("RBAC & CSRF Security Controls", () => {
  it("blocks cross-origin state-changing requests (CSRF)", () => {
    const reqSame = new Request("https://vaultora.local/api/seller/products", {
      method: "POST",
      headers: {
        host: "vaultora.local",
        origin: "https://vaultora.local",
      },
    });
    expect(assertSameOrigin(reqSame)).toBeNull();

    const reqCross = new Request("https://vaultora.local/api/seller/products", {
      method: "POST",
      headers: {
        host: "vaultora.local",
        origin: "https://evil-attacker.example",
      },
    });
    const blocked = assertSameOrigin(reqCross);
    expect(blocked).not.toBeNull();
    expect(blocked?.status).toBe(403);
  });

  it("correctly isolates user capabilities across Buyer, Seller, Affiliate, and Admin roles", () => {
    const pureBuyer = getCapabilities({
      id: "u1",
      name: "Buyer",
      email: "buyer@test.local",
      emailVerifiedAt: new Date(),
      status: "ACTIVE",
      mfaEnabled: false,
      preferredCurrency: "INR",
      preferredLanguage: "en",
      roles: ["BUYER"],
      sessionId: "s1",
      mfaVerifiedAt: null,
      store: null,
      affiliate: null,
    });
    expect(pureBuyer.isBuyer).toBe(true);
    expect(pureBuyer.isSeller).toBe(false);
    expect(pureBuyer.isAffiliate).toBe(false);
    expect(pureBuyer.isAdmin).toBe(false);

    const unifiedSellerAff = getCapabilities({
      id: "u1",
      name: "Creator",
      email: "creator@test.local",
      emailVerifiedAt: new Date(),
      status: "ACTIVE",
      mfaEnabled: true,
      preferredCurrency: "INR",
      preferredLanguage: "en",
      roles: ["BUYER", "SELLER", "AFFILIATE"],
      sessionId: "s2",
      mfaVerifiedAt: new Date(),
      store: { id: "st1", name: "Studio", slug: "studio", status: "ACTIVE" },
      affiliate: { id: "af1", affiliateCode: "aff1", status: "ACTIVE" },
    });
    expect(unifiedSellerAff.isBuyer).toBe(true);
    expect(unifiedSellerAff.isSeller).toBe(true);
    expect(unifiedSellerAff.isAffiliate).toBe(true);
    expect(unifiedSellerAff.isAdmin).toBe(false);
  });
});
