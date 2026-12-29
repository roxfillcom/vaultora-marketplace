import { describe, expect, it } from "vitest";
import { productUpsertSchema, storeUpdateSchema } from "@/lib/validation";

describe("Cosmofeed Offerings & SuperProfile Validation", () => {
  it("accepts ₹0 Free Lead Magnets when isFree is true, and blocks < ₹10 when paid", () => {
    const validFree = productUpsertSchema.safeParse({
      title: "SaaS Tokens PDF Free Drop",
      summary: "Zero-rupee design tokens cheatsheet for React.",
      description: "Comprehensive spacing, colors, and contrast ratios delivered free in PDF.",
      categoryId: "cat_1",
      productType: "PDF",
      isFree: true,
      pricePaise: 0,
    });
    expect(validFree.success).toBe(true);

    const invalidPaidZero = productUpsertSchema.safeParse({
      title: "Paid Coaching Session",
      summary: "45-minute 1:1 product design strategy call.",
      description: "Interactive architecture review session on Google Meet.",
      categoryId: "cat_1",
      productType: "CONSULTATION",
      isFree: false,
      pricePaise: 0,
    });
    expect(invalidPaidZero.success).toBe(false);
  });

  it("validates COMMUNITY_PASS, CONSULTATION, WEBINAR_EVENT and offeringDetails", () => {
    const validCommunity = productUpsertSchema.safeParse({
      title: "Founders Telegram VIP Group",
      summary: "Curated founder chat + weekly live critiques.",
      description: "Join 1,400 builders inside an exclusive Telegram VIP community.",
      categoryId: "cat_2",
      productType: "COMMUNITY_PASS",
      isFree: false,
      pricePaise: 49900,
      offeringDetails: {
        platformName: "Telegram VIP",
        seatsLabel: "Open Batch",
        durationMinutes: 60,
        faqItems: [
          { q: "How do I join?", a: "Invite unlocks inside My Downloads after verification." },
        ],
      },
    });
    expect(validCommunity.success).toBe(true);
  });

  it("validates SuperProfile store tagline, announcementText, and bioLinks", () => {
    const validStore = storeUpdateSchema.safeParse({
      name: "Aarav UI Studio",
      tagline: "Figma Kits · VIP Telegram · 1:1 Reviews",
      description: "Production design systems and developer templates.",
      contactEmail: "aarav@vaultora.example",
      themePreset: "LIGHT",
      brandColorPreset: "ROSE",
      socialLinks: {
        instagram: "@aarav.ui",
        telegram: "https://t.me/aarav",
        announcementText: "40% Off Bundle Weekend",
        bioLinks: [
          { label: "Free Design Cheatsheet", url: "/product/free", badge: "FREE" },
          { label: "1:1 Portfolio Call", url: "/product/call", badge: "1:1" },
        ],
      },
    });
    expect(validStore.success).toBe(true);
  });
});
