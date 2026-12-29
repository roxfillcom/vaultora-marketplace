import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentUser } from "@/server/rbac/guards";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { SellerCouponsClient } from "@/components/seller/SellerCouponsClient";

export const dynamic = "force-dynamic";

export default async function SellerCouponsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/seller/coupons");
  if (!user.store) redirect("/seller/onboarding");

  const [headerUser, coupons, products] = await Promise.all([
    getHeaderUserSummary(),
    prisma.coupon.findMany({
      where: { storeId: user.store.id },
      include: { product: { select: { id: true, title: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.product.findMany({
      where: { storeId: user.store.id, deletedAt: null },
      select: { id: true, title: true },
    }),
  ]);

  return (
    <DashboardShell
      user={headerUser!}
      title="Store Coupons & Offers"
      subtitle="Configure percentage or fixed discounts validated server-side during Razorpay checkout."
    >
      <SellerCouponsClient initialCoupons={coupons} products={products} />
    </DashboardShell>
  );
}
