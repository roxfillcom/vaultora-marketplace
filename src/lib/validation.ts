import { z } from "zod";

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/[0-9]/, "Password must contain at least one number");

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Full name is required").max(80),
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
  password: passwordSchema,
  consentAccepted: z.literal(true, {
    error: "You must accept the Terms of Service and Privacy Policy",
  }),
  marketingConsent: z.boolean().optional().default(false),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
  password: z.string().min(1, "Password is required").max(128),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16, "Invalid reset token"),
  password: passwordSchema,
});

export const sellerOnboardingSchema = z.object({
  storeName: z.string().trim().min(3, "Store name must be at least 3 characters").max(60),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Store URL slug must be at least 3 characters")
    .max(48)
    .regex(/^[a-z0-9][a-z0-9-]*[a-z0-9]$/, "Slug may contain lowercase letters, numbers, and hyphens"),
  description: z.string().trim().min(20, "Describe your store in at least 20 characters").max(600),
  categoryId: z.string().min(1, "Choose a primary store category"),
  contactEmail: z.string().trim().email("Valid contact email is required").toLowerCase(),
  contactPhone: z.string().trim().max(20).optional().or(z.literal("")),
  businessName: z.string().trim().max(100).optional().or(z.literal("")),
  businessAddress: z.string().trim().max(250).optional().or(z.literal("")),
  gstin: z.string().trim().max(20).optional().or(z.literal("")),
  agreementAccepted: z.literal(true, {
    error: "You must accept the Seller Agreement and Marketplace Policies",
  }),
});

export const storeUpdateSchema = z.object({
  name: z.string().trim().min(3).max(60),
  tagline: z.string().trim().max(120).optional().nullable(),
  description: z.string().trim().min(15).max(600),
  categoryId: z.string().optional().nullable(),
  contactEmail: z.string().trim().email().toLowerCase(),
  contactPhone: z.string().trim().max(20).optional().nullable(),
  businessName: z.string().trim().max(100).optional().nullable(),
  status: z.enum(["ACTIVE", "UNPUBLISHED"]).optional(),
  logoKey: z.string().trim().max(300).optional().nullable(),
  bannerKey: z.string().trim().max(300).optional().nullable(),
  themePreset: z.enum(["LIGHT", "OBSIDIAN", "COBALT", "SLATE", "MONO"]).optional(),
  brandColorPreset: z.enum(["BLUE", "ROSE", "CYAN", "EMERALD", "AMBER"]).optional(),
  typographyPreset: z.enum(["INTER", "MANROPE", "MONO"]).optional(),
  layoutMode: z.enum(["GRID", "COMPACT", "EDITORIAL"]).optional(),
  featuredProductIds: z.array(z.string()).max(6).optional(),
  socialLinks: z
    .object({
      website: z.string().max(200).optional().or(z.literal("")),
      twitter: z.string().max(200).optional().or(z.literal("")),
      youtube: z.string().max(200).optional().or(z.literal("")),
      github: z.string().max(200).optional().or(z.literal("")),
      instagram: z.string().max(200).optional().or(z.literal("")),
      telegram: z.string().max(200).optional().or(z.literal("")),
      whatsapp: z.string().max(200).optional().or(z.literal("")),
      announcementText: z.string().max(180).optional().or(z.literal("")),
      bioLinks: z
        .array(
          z.object({
            label: z.string().trim().min(2).max(50),
            url: z.string().trim().min(1).max(300),
            badge: z.string().trim().max(24).optional(),
          })
        )
        .max(6)
        .optional(),
    })
    .optional(),
  customDomain: z.string().trim().max(120).optional().nullable(),
});

export const offeringDetailsSchema = z
  .object({
    scheduleText: z.string().trim().max(120).optional(),
    durationMinutes: z.number().int().min(5).max(600).optional(),
    platformName: z.string().trim().max(60).optional(),
    seatsLabel: z.string().trim().max(60).optional(),
    offerEndsAt: z.string().trim().max(40).optional(),
    faqItems: z
      .array(
        z.object({
          q: z.string().trim().min(3).max(180),
          a: z.string().trim().min(3).max(500),
        })
      )
      .max(8)
      .optional(),
  })
  .optional();

export const productBaseSchema = z.object({
  title: z.string().trim().min(4, "Product title must be at least 4 characters").max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3)
    .max(80)
    .regex(/^[a-z0-9][a-z0-9-]*[a-z0-9]$/, "Invalid product slug")
    .optional(),
  summary: z.string().trim().min(10, "Short summary must be at least 10 characters").max(220),
  description: z.string().trim().min(30, "Full description must be at least 30 characters").max(5000),
  categoryId: z.string().min(1, "Category is required"),
  productType: z.enum([
    "PDF",
    "EBOOK",
    "ZIP",
    "TEMPLATE",
    "VIDEO",
    "AUDIO",
    "COURSE",
    "SOFTWARE",
    "GRAPHICS",
    "DOCUMENT",
    "COMMUNITY_PASS",
    "CONSULTATION",
    "WEBINAR_EVENT",
  ]),
  isFree: z.boolean().optional().default(false),
  pricePaise: z.number().int().min(0).max(100000000),
  discountPricePaise: z.number().int().min(0).max(100000000).nullable().optional(),
  licenseInfo: z.string().trim().min(3).max(300).optional(),
  refundPolicy: z.string().trim().min(3).max(300).optional(),
  featuresList: z.array(z.string().trim().min(1).max(120)).max(12).optional(),
  offeringDetails: offeringDetailsSchema,
  previewUrl: z.string().trim().max(300).optional().nullable().or(z.literal("")),
  previewNote: z.string().trim().max(500).optional().nullable(),
  coverImageUrl: z.string().trim().max(300).optional().nullable(),
  status: z.enum(["DRAFT", "PUBLISHED", "UNPUBLISHED"]).optional(),
  affiliateEnabled: z.boolean().optional(),
  affiliateCommissionBps: z.number().int().min(500).max(7000).optional(),
  affiliateAutoApprove: z.boolean().optional(),
});

export const productPatchSchema = productBaseSchema.partial();

export const productUpsertSchema = productBaseSchema.superRefine((val, ctx) => {
  if (!val.isFree && val.pricePaise < 1000) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Paid products require a minimum price of ₹10 (or toggle Free Lead Magnet)",
      path: ["pricePaise"],
    });
  }
});

export function formatZodError(err: z.ZodError): string {
  return err.issues.map((i) => i.message).join("; ");
}

