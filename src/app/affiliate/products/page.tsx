import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentUser } from "@/server/rbac/guards";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { AffiliateProductsClient } from "@/components/affiliate/AffiliateProductsClient";

export const dynamic = "force-dynamic";

export default async function AffiliateProductsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/affiliate/products");
  if (!user.affiliate) redirect("/affiliate/onboarding");
  const headerUser = (await getHeaderUserSummary())!;

  const [products, enrolled, apps] = await Promise.all([
    prisma.product.findMany({
      where: { status: "PUBLISHED", affiliateEnabled: true, deletedAt: null },
      include: { store: { select: { name: true, ownerId: true } } },
      orderBy: { affiliateCommissionBps: "desc" },
    }),
    prisma.affiliateProduct.findMany({
      where: { affiliateId: user.affiliate.id },
    }),
    prisma.affiliateApplication.findMany({
      where: { affiliateId: user.affiliate.id },
    }),
  ]);

  const enrolledMap = new Map(enrolled.map((e) => [e.productId, e.status]));
  const appMap = new Map(apps.map((a) => [a.productId, a.status]));

  return (
    <DashboardShell
      user={headerUser}
      title="Discover Affiliate Products"
      subtitle="Join eligible products and copy your unique tracked referral URLs."
    >
      <AffiliateProductsClient
        affiliateCode={user.affiliate.affiliateCode}
        appUrl={process.env.APP_URL || "http://localhost:3000"}
        offers={products.map((p) => ({
          id: p.id,
          title: p.title,
          slug: p.slug,
          storeName: p.store.name,
          pricePaise: p.discountPricePaise ?? p.pricePaise,
          commissionBps: p.affiliateCommissionBps,
          autoApprove: p.affiliateAutoApprove,
          isOwnProduct: p.store.ownerId === user.id,
          enrolledStatus: enrolledMap.get(p.id) ?? null,
          applicationStatus: appMap.get(p.id) ?? null,
        }))}
      />
    </DashboardShell>
  );
}
