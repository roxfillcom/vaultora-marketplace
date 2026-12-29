import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentUser } from "@/server/rbac/guards";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { SellerOnboardingClient } from "@/components/seller/SellerOnboardingClient";

export const dynamic = "force-dynamic";

export default async function SellerOnboardingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/seller/onboarding");
  if (user.store) redirect("/seller/dashboard");

  const [headerUser, categories] = await Promise.all([
    getHeaderUserSummary(),
    prisma.productCategory.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <DashboardShell
      user={headerUser!}
      title="Become a Seller"
      subtitle="Launch your creator storefront using your existing Vaultora account."
    >
      <SellerOnboardingClient defaultEmail={user.email} categories={categories} />
    </DashboardShell>
  );
}
