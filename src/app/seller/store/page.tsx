import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentUser } from "@/server/rbac/guards";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { StoreBuilderClient } from "@/components/seller/StoreBuilderClient";

export const dynamic = "force-dynamic";

export default async function SellerStorePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/seller/store");
  if (!user.store) redirect("/seller/onboarding");

  const [headerUser, store, categories] = await Promise.all([
    getHeaderUserSummary(),
    prisma.store.findUnique({
      where: { ownerId: user.id },
      include: {
        settings: true,
        subscription: { include: { plan: true } },
        products: {
          where: { deletedAt: null },
          select: { id: true, title: true, slug: true, pricePaise: true, status: true },
          take: 6,
        },
      },
    }),
    prisma.productCategory.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  if (!store) redirect("/seller/onboarding");

  return (
    <DashboardShell
      user={headerUser!}
      title="My Store Builder"
      subtitle="Customize appearance presets, social links, custom domains, and preview before publishing."
    >
      <StoreBuilderClient
        categories={categories}
        store={{
          id: store.id,
          name: store.name,
          slug: store.slug,
          tagline: store.tagline,
          description: store.description,
          categoryId: store.categoryId,
          logoKey: store.logoKey,
          bannerKey: store.bannerKey,
          contactEmail: store.contactEmail,
          contactPhone: store.contactPhone,
          businessName: store.businessName,
          status: store.status,
          planCode: store.subscription?.plan.code || "FREE",
          customDomainAllowed: store.subscription?.plan.customDomainAllowed ?? false,
          products: store.products,
          settings: store.settings
            ? {
                themePreset: store.settings.themePreset,
                brandColorPreset: store.settings.brandColorPreset,
                typographyPreset: store.settings.typographyPreset,
                layoutMode: store.settings.layoutMode,
                featuredProductIds: store.settings.featuredProductIds,
                socialLinksJson: (store.settings.socialLinksJson as Record<string, unknown>) || {},
                customDomain: store.settings.customDomain,
                domainVerificationToken: store.settings.domainVerificationToken,
                domainVerifiedAt: store.settings.domainVerifiedAt
                  ? store.settings.domainVerifiedAt.toISOString()
                  : null,
              }
            : null,
        }}
      />
    </DashboardShell>
  );
}
