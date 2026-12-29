import Link from "next/link";
import { redirect } from "next/navigation";
import { Download, LifeBuoy, MailCheck, Settings, ShoppingBag, Sparkles } from "lucide-react";
import { prisma } from "@/server/db/prisma";
import { getCurrentUser } from "@/server/rbac/guards";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { formatCurrency, formatDateShort } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function BuyerAccountPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");
  const headerUser = (await getHeaderUserSummary())!;

  const [ordersCount, downloadsCount, recentOrders, unreadNotifications] =
    await Promise.all([
      prisma.order.count({ where: { buyerId: user.id } }),
      prisma.download.count({
        where: { userId: user.id, order: { status: "PAID" }, revokedAt: null },
      }),
      prisma.order.findMany({
        where: { buyerId: user.id },
        include: {
          store: { select: { name: true } },
          items: { select: { productTitleSnapshot: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 4,
      }),
      prisma.notification.findMany({
        where: { userId: user.id, isRead: false },
        orderBy: { createdAt: "desc" },
        take: 3,
      }),
    ]);

  return (
    <DashboardShell
      user={headerUser}
      title="Account Overview"
      subtitle="Manage your digital purchases, downloads, account security, and support requests."
    >
      {!user.emailVerifiedAt && (
        <div className="bg-[#F59E0B]/10 border border-[#F59E0B]/30 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-[#F59E0B]">
            <MailCheck className="w-4 h-4 shrink-0" />
            <span>Your email address is not yet verified. Check your inbox or Settings.</span>
          </div>
          <Link
            href="/account/settings"
            className="text-xs font-semibold text-white bg-[#F59E0B]/20 hover:bg-[#F59E0B]/30 px-3 py-1.5 rounded-lg w-fit"
          >
            Verify in Settings
          </Link>
        </div>
      )}

      {/* Minimal Buyer KPIs (Zero Seller/Affiliate clutter for pure Buyers) */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Total Orders</span>
            <ShoppingBag className="w-4 h-4 text-[#60A5FA]" />
          </div>
          <p className="text-2xl font-bold text-white">{ordersCount}</p>
          <Link href="/account/orders" className="text-xs text-[#60A5FA] hover:underline">
            View Purchase History →
          </Link>
        </div>

        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Available Downloads</span>
            <Download className="w-4 h-4 text-[#22C55E]" />
          </div>
          <p className="text-2xl font-bold text-white">{downloadsCount}</p>
          <Link href="/account/downloads" className="text-xs text-[#60A5FA] hover:underline">
            Open My Downloads →
          </Link>
        </div>

        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Account Security</span>
            <Settings className="w-4 h-4 text-[#60A5FA]" />
          </div>
          <p className="text-2xl font-bold text-white">
            {user.mfaEnabled ? "MFA Active" : "Standard"}
          </p>
          <Link href="/account/settings" className="text-xs text-[#60A5FA] hover:underline">
            Security & Sessions →
          </Link>
        </div>
      </div>

      {/* Recent Purchases */}
      <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Recent Purchases</h2>
          <Link href="/account/orders" className="text-xs text-[#60A5FA] hover:underline">
            View all
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <div className="text-sm text-[#94A3B8] py-4 space-y-2">
            <p>You have not purchased any digital products yet.</p>
            <Link
              href="/explore"
              className="inline-block text-xs font-semibold text-white bg-[#2563EB] px-4 py-2 rounded-lg"
            >
              Explore Marketplace
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-[#1E293B]">
            {recentOrders.map((order) => (
              <div
                key={order.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div>
                  <p className="font-medium text-white">
                    {order.items.map((i) => i.productTitleSnapshot).join(", ")}
                  </p>
                  <p className="text-xs text-[#94A3B8]">
                    {order.orderNumber} · {order.store.name} ·{" "}
                    {formatDateShort(order.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-white">
                    {formatCurrency(order.totalPaise)}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded bg-[#0B1220] border border-[#1E293B] text-[#60A5FA]">
                    {order.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Unread Notifications & Support */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-3">
          <h2 className="text-base font-semibold text-white">Notifications</h2>
          {unreadNotifications.length === 0 ? (
            <p className="text-sm text-[#94A3B8]">You are all caught up.</p>
          ) : (
            <ul className="space-y-2.5 text-sm">
              {unreadNotifications.map((n) => (
                <li
                  key={n.id}
                  className="bg-[#0B1220] border border-[#1E293B] rounded-lg p-3"
                >
                  <p className="font-medium text-white">{n.title}</p>
                  <p className="text-xs text-[#94A3B8] mt-0.5">{n.body}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-white font-semibold">
              <LifeBuoy className="w-4 h-4 text-[#60A5FA]" />
              <span>Need help with an order or download?</span>
            </div>
            <p className="text-sm text-[#94A3B8]">
              Open a support ticket directly from your Buyer dashboard and track
              replies.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/account/support"
              className="px-4 py-2 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm font-medium text-white hover:bg-[#142136]"
            >
              Open Support
            </Link>
            {!headerUser.hasStore && (
              <Link
                href="/seller/onboarding"
                className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] text-sm font-semibold text-white inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Sell Your Product
              </Link>
            )}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
