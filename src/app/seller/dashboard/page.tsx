import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowUpRight,
  Eye,
  IndianRupee,
  Package,
  ShoppingBag,
  Wallet,
} from "lucide-react";
import { prisma } from "@/server/db/prisma";
import { getCurrentUser } from "@/server/rbac/guards";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { SimpleLineChart } from "@/components/charts/SimpleLineChart";
import { formatCurrency, formatDateShort } from "@/lib/format";

export const dynamic = "force-dynamic";

function resolveDateRange(range: string, start?: string, end?: string) {
  const now = new Date();
  let from = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  let to = now;

  if (range === "today") {
    from = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  } else if (range === "7d") {
    from = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  } else if (range === "90d") {
    from = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  } else if (range === "custom" && start) {
    const s = new Date(start);
    if (!Number.isNaN(s.getTime())) from = s;
    if (end) {
      const e = new Date(end);
      if (!Number.isNaN(e.getTime())) {
        e.setHours(23, 59, 59, 999);
        to = e;
      }
    }
  }
  return { from, to };
}

export default async function SellerDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; start?: string; end?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/seller/dashboard");
  if (!user.store) redirect("/seller/onboarding");
  const headerUser = (await getHeaderUserSummary())!;

  const sp = await searchParams;
  const activeRange = sp.range || "30d";
  const { from, to } = resolveDateRange(activeRange, sp.start, sp.end);

  const [store, productsCount, paidOrders, recentOrders, ledgerAccounts] =
    await Promise.all([
      prisma.store.findUnique({
        where: { id: user.store.id },
        select: { id: true, name: true, slug: true, status: true, viewsCount: true },
      }),
      prisma.product.count({
        where: { storeId: user.store.id, deletedAt: null },
      }),
      prisma.order.findMany({
        where: {
          storeId: user.store.id,
          status: "PAID",
          paidAt: { gte: from, lte: to },
        },
        include: {
          items: { select: { sellerPayablePaise: true, affiliateCommissionPaise: true } },
        },
        orderBy: { paidAt: "asc" },
      }),
      prisma.order.findMany({
        where: { storeId: user.store.id },
        include: {
          buyer: { select: { name: true } },
          items: { select: { productTitleSnapshot: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 6,
      }),
      prisma.ledgerAccount.findMany({
        where: { ownerUserId: user.id, accountType: { in: ["SELLER_PENDING", "SELLER_AVAILABLE"] } },
        include: {
          entries: { orderBy: { createdAt: "desc" }, take: 6 },
        },
      }),
    ]);

  const totalRevenuePaise = paidOrders.reduce((acc, o) => acc + o.totalPaise, 0);
  const totalSalesCount = paidOrders.reduce((acc, o) => acc + o.items.length, 0);
  const affiliateSalesCount = paidOrders.filter((o) => Boolean(o.affiliateId)).length;
  const pendingBalance =
    ledgerAccounts.find((a) => a.accountType === "SELLER_PENDING")?.balancePaise ?? 0;
  const availableBalance =
    ledgerAccounts.find((a) => a.accountType === "SELLER_AVAILABLE")?.balancePaise ?? 0;

  const recentEntries = ledgerAccounts
    .flatMap((a) => a.entries)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 6);

  // Aggregate daily revenue for chart
  const dailyMap = new Map<string, number>();
  for (const o of paidOrders) {
    const key = formatDateShort(o.paidAt || o.createdAt);
    dailyMap.set(key, (dailyMap.get(key) ?? 0) + Math.round(o.totalPaise / 100));
  }
  const chartData = Array.from(dailyMap.entries()).map(([label, value]) => ({
    label,
    value,
  }));

  const conversionRate =
    store && store.viewsCount > 0
      ? ((paidOrders.length / store.viewsCount) * 100).toFixed(2)
      : "0.00";

  return (
    <DashboardShell
      user={headerUser}
      title={`${store?.name || "Seller"} Dashboard`}
      subtitle="Database-backed revenue, orders, conversion analytics, and ledger balances."
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "today", label: "Today" },
            { id: "7d", label: "Last 7 days" },
            { id: "30d", label: "Last 30 days" },
            { id: "90d", label: "Last 90 days" },
          ].map((r) => (
            <Link
              key={r.id}
              href={`/seller/dashboard?range=${r.id}`}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                activeRange === r.id
                  ? "bg-[#2563EB] border-[#2563EB] text-white"
                  : "bg-[#101A2B] border-[#1E293B] text-[#94A3B8] hover:text-white"
              }`}
            >
              {r.label}
            </Link>
          ))}
        </div>

        <Link
          href={`/store/${store?.slug}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#60A5FA] hover:underline"
        >
          View Public Store (/store/{store?.slug})
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Period Revenue</span>
            <IndianRupee className="w-4 h-4 text-[#60A5FA]" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-white">
            {formatCurrency(totalRevenuePaise)}
          </p>
          <p className="text-xs text-[#94A3B8]">
            {paidOrders.length} paid orders ({affiliateSalesCount} affiliate)
          </p>
        </div>

        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Available Balance</span>
            <Wallet className="w-4 h-4 text-[#22C55E]" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[#22C55E]">
            {formatCurrency(availableBalance)}
          </p>
          <p className="text-xs text-[#94A3B8]">
            Pending hold: {formatCurrency(pendingBalance)}
          </p>
        </div>

        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Total Products</span>
            <Package className="w-4 h-4 text-[#60A5FA]" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-white">{productsCount}</p>
          <p className="text-xs text-[#94A3B8]">{totalSalesCount} items sold</p>
        </div>

        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Store Views</span>
            <Eye className="w-4 h-4 text-[#60A5FA]" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-white">
            {(store?.viewsCount ?? 0).toLocaleString("en-IN")}
          </p>
          <p className="text-xs text-[#94A3B8]">Conv. rate: {conversionRate}%</p>
        </div>
      </div>

      {/* Revenue Over Time */}
      <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Revenue Over Time</h2>
          <span className="text-xs text-[#94A3B8]">Verified paid orders only</span>
        </div>
        <SimpleLineChart data={chartData} />
      </div>

      {/* Recent Orders & Ledger Activity */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#60A5FA]" />
              Recent Orders
            </h2>
            <Link href="/seller/orders" className="text-xs text-[#60A5FA] hover:underline">
              All orders
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="text-sm text-[#94A3B8]">No store orders yet.</p>
          ) : (
            <div className="divide-y divide-[#1E293B]">
              {recentOrders.map((o) => (
                <div key={o.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <p className="text-white font-medium">
                      {o.items.map((i) => i.productTitleSnapshot).join(", ")}
                    </p>
                    <p className="text-xs text-[#94A3B8]">
                      {o.buyer.name} · {o.orderNumber}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-white">
                      {formatCurrency(o.totalPaise)}
                    </p>
                    <p className="text-[11px] text-[#60A5FA]">{o.status}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Recent Ledger Entries</h2>
            <Link href="/seller/wallet" className="text-xs text-[#60A5FA] hover:underline">
              Open wallet
            </Link>
          </div>
          {recentEntries.length === 0 ? (
            <p className="text-sm text-[#94A3B8]">No ledger transactions recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#1E293B]">
              {recentEntries.map((entry) => (
                <div key={entry.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <p className="text-white font-medium">{entry.description}</p>
                    <p className="text-xs text-[#94A3B8]">
                      {entry.referenceType} · {formatDateShort(entry.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`font-semibold ${
                      entry.direction === "CREDIT" ? "text-[#22C55E]" : "text-[#F59E0B]"
                    }`}
                  >
                    {entry.direction === "CREDIT" ? "+" : "-"}
                    {formatCurrency(entry.amountPaise)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
