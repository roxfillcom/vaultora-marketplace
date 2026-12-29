import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentUser } from "@/server/rbac/guards";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { AffiliateLinksClient } from "@/components/affiliate/AffiliateLinksClient";

export const dynamic = "force-dynamic";

export default async function AffiliateLinksPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/affiliate/links");
  if (!user.affiliate) redirect("/affiliate/onboarding");
  const headerUser = (await getHeaderUserSummary())!;

  const [links, coupons] = await Promise.all([
    prisma.affiliateProduct.findMany({
      where: { affiliateId: user.affiliate.id, status: "ACTIVE" },
      include: { product: { select: { id: true, title: true, slug: true } } },
    }),
    prisma.coupon.findMany({
      where: { affiliateId: user.affiliate.id },
      include: { product: { select: { title: true, slug: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <DashboardShell
      user={headerUser}
      title="Tracking Links & Affiliate Coupons"
      subtitle="Share referral URLs or create attributed coupon codes."
    >
      <AffiliateLinksClient
        affiliateCode={user.affiliate.affiliateCode}
        appUrl={process.env.APP_URL || "http://localhost:3000"}
        activeLinks={links.map((l) => ({
          productId: l.productId,
          title: l.product.title,
          slug: l.product.slug,
          trackingCode: l.trackingCode,
        }))}
        initialCoupons={coupons}
      />
    </DashboardShell>
  );
}
