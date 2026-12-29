import Link from "next/link";
import { redirect } from "next/navigation";
import { IndianRupee, MousePointerClick, Percent, TrendingUp } from "lucide-react";
import { prisma } from "@/server/db/prisma";
import { getCurrentUser } from "@/server/rbac/guards";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { SimpleLineChart } from "@/components/charts/SimpleLineChart";
import { formatCurrency, formatDateShort } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AffiliateDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/affiliate/dashboard");
  if (!user.affiliate) redirect("/affiliate/onboarding");
  const headerUser = (await getHeaderUserSummary())!;

  const [clicksTotal, uniqueClicks, conversions, commissions, ledgerAccounts] =
    await Promise.all([
      prisma.affiliateClick.count({
        where: { affiliateId: user.affiliate.id, isSuspicious: false },
      }),
      prisma.affiliateClick.count({
        where: { affiliateId: user.affiliate.id, isUnique: true, isSuspicious: false },
      }),
      prisma.affiliateConversion.findMany({
        where: { affiliateId: user.affiliate.id },
        include: { order: { select: { orderNumber: true, totalPaise: true, createdAt: true } } },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.commission.findMany({
        where: { affiliateId: user.affiliate.id },
        include: { orderItem: { select: { productTitleSnapshot: true } } },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.ledgerAccount.findMany({
        where: {
          ownerUserId: user.id,
          accountType: {
            in: ["AFFILIATE_PENDING", "AFFILIATE_AVAILABLE", "AFFILIATE_WITHDRAWN"],
          },
        },
      }),
    ]);

  const pendingPaise =
    ledgerAccounts.find((a) => a.accountType === "AFFILIATE_PENDING")?.balancePaise ?? 0;
  const availablePaise =
    ledgerAccounts.find((a) => a.accountType === "AFFILIATE_AVAILABLE")?.balancePaise ?? 0;
  const withdrawnPaise =
    ledgerAccounts.find((a) => a.accountType === "AFFILIATE_WITHDRAWN")?.balancePaise ?? 0;
  const totalEarningsPaise = commissions
    .filter((c) => c.status !== "REVERSED")
    .reduce((sum, c) => sum + c.amountPaise, 0);

  const convRate =
    uniqueClicks > 0 ? ((conversions.length / uniqueClicks) * 100).toFixed(2) : "0.00";

  const chartMap = new Map<string, number>();
  for (const c of commissions.filter((x) => x.status !== "REVERSED")) {
    const key = formatDateShort(c.createdAt);
    chartMap.set(key, (chartMap.get(key) ?? 0) + Math.round(c.amountPaise / 100));
  }
  const chartData = Array.from(chartMap.entries()).map(([label, value]) => ({
    label,
    value,
  }));

  return (
    <DashboardShell
      user={headerUser}
      title="Affiliate Dashboard"
      subtitle={`Partner Code: ${user.affiliate.affiliateCode} · Status: ${user.affiliate.status}`}
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Total Earnings</span>
            <IndianRupee className="w-4 h-4 text-[#60A5FA]" />
          </div>
          <p className="text-2xl font-bold text-white">{formatCurrency(totalEarningsPaise)}</p>
          <p className="text-xs text-[#94A3B8]">Withdrawn: {formatCurrency(withdrawnPaise)}</p>
        </div>

        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Available Commission</span>
            <TrendingUp className="w-4 h-4 text-[#22C55E]" />
          </div>
          <p className="text-2xl font-bold text-[#22C55E]">{formatCurrency(availablePaise)}</p>
          <p className="text-xs text-[#94A3B8]">Pending hold: {formatCurrency(pendingPaise)}</p>
        </div>

        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Clicks (Unique)</span>
            <MousePointerClick className="w-4 h-4 text-[#60A5FA]" />
          </div>
          <p className="text-2xl font-bold text-white">
            {clicksTotal} <span className="text-sm text-[#94A3B8]">({uniqueClicks})</span>
          </p>
          <Link href="/affiliate/products" className="text-xs text-[#60A5FA] hover:underline">
            Promote more products →
          </Link>
        </div>

        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Conversions</span>
            <Percent className="w-4 h-4 text-[#60A5FA]" />
          </div>
          <p className="text-2xl font-bold text-white">{conversions.length}</p>
          <p className="text-xs text-[#94A3B8]">Conv. rate: {convRate}%</p>
        </div>
      </div>

      <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-3">
        <h2 className="text-base font-semibold text-white">Commission Trend</h2>
        <SimpleLineChart data={chartData} />
      </div>

      <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-3">
        <h2 className="text-base font-semibold text-white">Commission History</h2>
        {commissions.length === 0 ? (
          <p className="text-sm text-[#94A3B8]">
            No affiliate commissions yet. Join eligible products to share tracking links.
          </p>
        ) : (
          <div className="divide-y divide-[#1E293B]">
            {commissions.map((c) => (
              <div key={c.id} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <p className="text-white font-medium">{c.orderItem.productTitleSnapshot}</p>
                  <p className="text-xs text-[#94A3B8]">
                    {(c.commissionBps / 100).toFixed(0)}% of {formatCurrency(c.grossBasePaise)} ·{" "}
                    {formatDateShort(c.createdAt)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-white">{formatCurrency(c.amountPaise)}</p>
                  <span className="text-xs text-[#60A5FA]">{c.status}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
