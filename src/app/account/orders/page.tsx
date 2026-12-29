import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { Download, Receipt } from "lucide-react";
import { prisma } from "@/server/db/prisma";
import { getCurrentUser } from "@/server/rbac/guards";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { formatCurrency, formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function BuyerOrdersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account/orders");
  const headerUser = (await getHeaderUserSummary())!;

  const orders = await prisma.order.findMany({
    where: { buyerId: user.id },
    include: {
      store: { select: { name: true, slug: true } },
      items: {
        include: {
          product: {
            select: {
              title: true,
              slug: true,
              images: { where: { isCover: true }, take: 1 },
            },
          },
          download: { select: { id: true, revokedAt: true } },
        },
      },
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <DashboardShell
      user={headerUser}
      title="Purchase History"
      subtitle="View your orders, Razorpay payment receipts, and authorized download access."
    >
      {orders.length === 0 ? (
        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-8 text-center space-y-3">
          <p className="text-sm text-[#94A3B8]">No purchases found on your account.</p>
          <Link
            href="/explore"
            className="inline-block px-5 py-2.5 rounded-lg bg-[#2563EB] text-white text-sm font-semibold"
          >
            Browse Digital Products
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const firstItem = order.items[0];
            const thumb =
              firstItem?.product.images[0]?.storageKey || "/images/product-ui-kit.jpg";
            const payment = order.payments[0];
            return (
              <div
                key={order.id}
                className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-4">
                  <Image
                    src={thumb}
                    alt={firstItem?.productTitleSnapshot || "Product"}
                    width={72}
                    height={54}
                    className="w-18 h-14 object-cover rounded-lg border border-[#1E293B] shrink-0"
                  />
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-white">
                        {order.items.map((i) => i.productTitleSnapshot).join(", ")}
                      </h2>
                      <span
                        className={`text-xs px-2 py-0.5 rounded border ${
                          order.status === "PAID"
                            ? "bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/30"
                            : order.status === "REFUNDED"
                              ? "bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30"
                              : "bg-[#0B1220] text-[#94A3B8] border-[#1E293B]"
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#94A3B8]">
                      Order <span className="font-mono text-white">{order.orderNumber}</span> ·
                      Seller: <Link href={`/store/${order.store.slug}`} className="text-[#60A5FA] hover:underline">{order.store.name}</Link> ·{" "}
                      {formatDateTime(order.createdAt)}
                    </p>
                    {payment?.razorpayPaymentId && (
                      <p className="text-[11px] font-mono text-[#64748B]">
                        Razorpay Payment: {payment.razorpayPaymentId}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between md:justify-end gap-3 pt-3 md:pt-0 border-t md:border-t-0 border-[#1E293B]">
                  <div className="text-left md:text-right">
                    <p className="text-base font-bold text-white">
                      {formatCurrency(order.totalPaise)}
                    </p>
                    <p className="text-xs text-[#94A3B8]">
                      incl. tax {formatCurrency(order.taxPaise)}
                    </p>
                  </div>
                  {order.status === "PAID" && (
                    <Link
                      href="/account/downloads"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] text-white text-xs font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </Link>
                  )}
                  <Link
                    href={`/account/support?orderId=${order.id}`}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1220] border border-[#1E293B] text-xs text-[#94A3B8] hover:text-white"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    Support
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </DashboardShell>
  );
}
