import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentUser } from "@/server/rbac/guards";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { formatCurrency, formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function SellerOrdersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/seller/orders");
  if (!user.store) redirect("/seller/onboarding");

  const [headerUser, orders, leads] = await Promise.all([
    getHeaderUserSummary(),
    prisma.order.findMany({
      where: { storeId: user.store.id },
      include: {
        buyer: { select: { name: true, email: true } },
        items: true,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.storeLead.findMany({
      where: { storeId: user.store.id },
      include: { product: { select: { title: true } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  return (
    <DashboardShell
      user={headerUser!}
      title="Store Orders & Lead CRM"
      subtitle="Paid orders, ₹0 freebie claims, and SuperProfile newsletter leads isolated to your storefront."
    >
      {orders.length === 0 ? (
        <div className="saas-panel border border-[#1E293B] rounded-xl p-8 text-center text-sm text-[#94A3B8]">
          No customer orders yet.
        </div>
      ) : (
        <div className="saas-panel border border-[#1E293B] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#0B1220] text-xs text-[#94A3B8] border-b border-[#1E293B]">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Gross</th>
                  <th className="px-4 py-3">Seller Net</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E293B]">
                {orders.map((o) => {
                  const sellerNet = o.items.reduce((s, i) => s + i.sellerPayablePaise, 0);
                  return (
                    <tr key={o.id}>
                      <td className="px-4 py-3 font-mono text-xs text-white">
                        {o.orderNumber}
                        <div className="text-[11px] text-[#64748B]">
                          {formatDateTime(o.createdAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#94A3B8]">
                        <p className="text-white font-medium">{o.buyer.name}</p>
                        <p>{o.buyerEmail}</p>
                      </td>
                      <td className="px-4 py-3 text-white">
                        {o.items.map((i) => i.productTitleSnapshot).join(", ")}
                      </td>
                      <td className="px-4 py-3 font-semibold text-white">
                        {o.totalPaise === 0 ? "₹0 Free" : formatCurrency(o.totalPaise)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#22C55E]">
                        {formatCurrency(sellerNet)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs px-2 py-0.5 rounded bg-[#0B1220] border border-[#1E293B] text-[#60A5FA]">
                          {o.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Captured Store Leads & Free Drop Opt-Ins */}
      <div className="saas-panel border border-[#1E293B] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1E293B] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">
              Captured Leads & Free Drop Claims ({leads.length})
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Subscribers and ₹0 lead magnet unlocks captured via your SuperProfile storefront.
            </p>
          </div>
        </div>
        {leads.length === 0 ? (
          <p className="p-6 text-xs text-[#94A3B8]">No storefront leads captured yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#0B1220] text-[#94A3B8] border-b border-[#1E293B]">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Offering</th>
                  <th className="px-4 py-3">Captured At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E293B]">
                {leads.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 text-white font-medium">{l.name}</td>
                    <td className="px-4 py-3 text-[#94A3B8]">{l.email}</td>
                    <td className="px-4 py-3 text-[#60A5FA]">{l.source}</td>
                    <td className="px-4 py-3 text-[#94A3B8]">
                      {l.product?.title || "Store Newsletter"}
                    </td>
                    <td className="px-4 py-3 text-[#64748B]">
                      {formatDateTime(l.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
