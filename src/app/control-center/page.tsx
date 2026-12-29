import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { prisma } from "@/server/db/prisma";
import { getCurrentUser } from "@/server/rbac/guards";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { isRazorpayConfigured } from "@/server/razorpay/client";
import { formatDateShort } from "@/lib/format";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ControlCenterClient } from "@/components/admin/ControlCenterClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Super Admin Control Center",
  robots: { index: false, follow: false },
};

function getFourteenDaysAgo() {
  return new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
}

export default async function ControlCenterPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/control-center");

  const isAdmin = user.roles.includes("ADMIN") || user.roles.includes("SUPER_ADMIN");
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#070B14] flex items-center justify-center p-6">
        <div className="saas-panel border border-[#EF4444]/40 rounded-2xl p-8 max-w-md text-center space-y-3">
          <ShieldAlert className="w-10 h-10 text-[#EF4444] mx-auto" />
          <h1 className="text-xl font-bold text-white">403 — Access Denied</h1>
          <p className="text-sm text-[#94A3B8]">
            You do not have administrator permissions to access the Control Center.
          </p>
          <Link
            href="/account"
            className="inline-block px-5 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold"
          >
            Return to Account
          </Link>
        </div>
      </div>
    );
  }

  const headerUser = (await getHeaderUserSummary())!;

  if (!user.mfaEnabled || !user.mfaVerifiedAt) {
    return (
      <DashboardShell
        user={headerUser}
        title="Admin MFA Verification Required"
        subtitle="Privileged administration requires enrolled and verified TOTP two-factor authentication."
      >
        <div className="saas-panel border border-[#F59E0B]/40 rounded-2xl p-8 max-w-lg space-y-4">
          <ShieldAlert className="w-8 h-8 text-[#F59E0B]" />
          <h2 className="text-lg font-bold text-white">Mandatory MFA Gate</h2>
          <p className="text-sm text-[#94A3B8]">
            {!user.mfaEnabled
              ? "Your administrator account has not yet enrolled TOTP MFA. Complete MFA setup in Account Settings, then log back in with your 6-digit code."
              : "Your current session requires fresh MFA verification."}
          </p>
          <Link
            href="/account/settings"
            className="inline-block px-5 py-2.5 rounded-lg bg-[#2563EB] text-white text-sm font-semibold"
          >
            Configure MFA in Account Settings
          </Link>
        </div>
      </DashboardShell>
    );
  }

  const fourteenDaysAgo = getFourteenDaysAgo();

  const [
    usersCount,
    sellersCount,
    affiliatesCount,
    storesCount,
    productsCount,
    paidOrdersCount,
    totalOrdersCount,
    salesAgg,
    platformRevAccount,
    taxReserveAccount,
    refundsContraAccount,
    sellerEscrowAgg,
    affiliateEscrowAgg,
    pendingWithdrawalsCount,
    pendingStores,
    pendingProducts,
    openSecurityCount,
    openTicketsCount,
    leadsCount,
    usersList,
    storesList,
    productsList,
    categoriesList,
    withdrawalsList,
    refundsList,
    capturedPayments,
    failedPayments,
    pendingPayments,
    refundedPayments,
    recentPayments,
    recentOrders,
    webhookEvents,
    affiliatesList,
    flaggedReviews,
    supportTickets,
    securityEvents,
    storeLeads,
    auditLogs,
    settings,
    paidSeriesOrders,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.userRole.count({ where: { role: "SELLER" } }),
    prisma.userRole.count({ where: { role: "AFFILIATE" } }),
    prisma.store.count({ where: { status: "ACTIVE" } }),
    prisma.product.count({ where: { status: "PUBLISHED", deletedAt: null } }),
    prisma.order.count({ where: { status: "PAID" } }),
    prisma.order.count(),
    prisma.order.aggregate({ where: { status: "PAID" }, _sum: { totalPaise: true } }),
    prisma.ledgerAccount.findFirst({
      where: { ownerUserId: null, accountType: "PLATFORM_REVENUE" },
    }),
    prisma.ledgerAccount.findFirst({
      where: { ownerUserId: null, accountType: "TAX_RESERVE" },
    }),
    prisma.ledgerAccount.findFirst({
      where: { ownerUserId: null, accountType: "REFUNDS_CONTRA" },
    }),
    prisma.ledgerAccount.aggregate({
      where: { accountType: { in: ["SELLER_AVAILABLE", "SELLER_PENDING"] } },
      _sum: { balancePaise: true },
    }),
    prisma.ledgerAccount.aggregate({
      where: { accountType: { in: ["AFFILIATE_AVAILABLE", "AFFILIATE_PENDING"] } },
      _sum: { balancePaise: true },
    }),
    prisma.withdrawal.count({ where: { status: "PENDING" } }),
    prisma.store.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.product.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.securityEvent.count({
      where: { resolvedAt: null, severity: { in: ["HIGH", "CRITICAL"] } },
    }),
    prisma.supportTicket.count({
      where: { status: { in: ["OPEN", "IN_PROGRESS"] } },
    }),
    prisma.storeLead.count(),
    prisma.user.findMany({
      include: {
        roles: { select: { role: true } },
        _count: { select: { sessions: { where: { revokedAt: null } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.store.findMany({
      include: {
        owner: { select: { email: true } },
        subscription: { include: { plan: { select: { code: true } } } },
        _count: { select: { products: { where: { deletedAt: null } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.product.findMany({
      where: { deletedAt: null },
      include: { store: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.productCategory.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.withdrawal.findMany({
      include: { user: { select: { email: true } } },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    prisma.refundRequest.findMany({
      include: { order: { select: { orderNumber: true } } },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.payment.count({ where: { status: "CAPTURED" } }),
    prisma.payment.count({ where: { status: "FAILED" } }),
    prisma.payment.count({ where: { status: "CREATED" } }),
    prisma.payment.count({ where: { status: "REFUNDED" } }),
    prisma.payment.findMany({ orderBy: { createdAt: "desc" }, take: 25 }),
    prisma.order.findMany({
      include: {
        store: { select: { name: true } },
        items: { select: { productTitleSnapshot: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.paymentWebhookEvent.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
    prisma.affiliate.findMany({
      include: {
        user: { select: { name: true } },
        _count: { select: { clicks: { where: { isSuspicious: true } } } },
      },
      take: 30,
    }),
    prisma.review.findMany({
      where: { status: "FLAGGED" },
      include: { product: { select: { title: true } } },
    }),
    prisma.supportTicket.findMany({
      include: {
        user: { select: { name: true, email: true } },
        messages: { orderBy: { createdAt: "asc" }, take: 6 },
      },
      orderBy: { updatedAt: "desc" },
      take: 30,
    }),
    prisma.securityEvent.findMany({
      include: { user: { select: { email: true } } },
      orderBy: { createdAt: "desc" },
      take: 35,
    }),
    prisma.storeLead.findMany({
      include: {
        store: { select: { name: true } },
        product: { select: { title: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.adminAuditLog.findMany({
      include: { actor: { select: { email: true } } },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
    prisma.platformSettings.findUnique({ where: { id: "singleton" } }),
    prisma.order.findMany({
      where: { status: "PAID", paidAt: { gte: fourteenDaysAgo } },
      select: { totalPaise: true, paidAt: true, createdAt: true },
      orderBy: { paidAt: "asc" },
    }),
  ]);

  const dailyRevMap = new Map<string, number>();
  for (const ord of paidSeriesOrders) {
    const key = formatDateShort(ord.paidAt || ord.createdAt);
    dailyRevMap.set(key, (dailyRevMap.get(key) ?? 0) + Math.round(ord.totalPaise / 100));
  }
  const revenueSeries = Array.from(dailyRevMap.entries()).map(([label, value]) => ({
    label,
    value,
  }));

  return (
    <DashboardShell
      user={headerUser}
      title="Enterprise Control Center"
      subtitle="MFA-secured platform operations, real-time financial ledger, moderation, ticket triage, security telemetry, and broadcast controls."
    >
      <ControlCenterClient
        metrics={{
          users: usersCount,
          sellers: sellersCount,
          affiliates: affiliatesCount,
          stores: storesCount,
          products: productsCount,
          paidOrders: paidOrdersCount,
          totalOrders: totalOrdersCount,
          platformRevenuePaise: platformRevAccount?.balancePaise ?? 0,
          taxReservePaise: taxReserveAccount?.balancePaise ?? 0,
          refundsContraPaise: refundsContraAccount?.balancePaise ?? 0,
          sellerEscrowPaise: sellerEscrowAgg._sum.balancePaise ?? 0,
          affiliateEscrowPaise: affiliateEscrowAgg._sum.balancePaise ?? 0,
          salesVolumePaise: salesAgg._sum.totalPaise ?? 0,
          pendingWithdrawals: pendingWithdrawalsCount,
          pendingApprovals: pendingStores + pendingProducts,
          securityAlerts: openSecurityCount,
          openTickets: openTicketsCount,
          leadsCount,
        }}
        revenueSeries={revenueSeries}
        usersList={usersList.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          status: u.status,
          mfaEnabled: u.mfaEnabled,
          roles: u.roles.map((r) => r.role),
          activeSessions: u._count.sessions,
        }))}
        storesList={storesList.map((s) => ({
          id: s.id,
          name: s.name,
          slug: s.slug,
          ownerEmail: s.owner.email,
          status: s.status,
          isFeatured: s.isFeatured,
          verifiedBadge: s.verifiedBadge,
          planCode: s.subscription?.plan.code || "FREE",
          viewsCount: s.viewsCount,
          productsCount: s._count.products,
        }))}
        productsList={productsList.map((p) => ({
          id: p.id,
          title: p.title,
          productType: p.productType,
          isFree: p.isFree,
          pricePaise: p.discountPricePaise ?? p.pricePaise,
          salesCount: p.salesCount,
          status: p.status,
          isFeatured: p.isFeatured,
          storeName: p.store.name,
        }))}
        categoriesList={categoriesList.map((c) => ({
          id: c.id,
          name: c.name,
          isActive: c.isActive,
        }))}
        withdrawalsList={withdrawalsList.map((w) => ({
          id: w.id,
          userEmail: w.user.email,
          scope: w.scope,
          amountPaise: w.amountPaise,
          payoutMethod: w.payoutMethod,
          payoutDestinationMasked: w.payoutDestinationMasked,
          status: w.status,
          createdAt: w.createdAt.toISOString(),
        }))}
        refundsList={refundsList.map((r) => ({
          id: r.id,
          orderNumber: r.order.orderNumber,
          amountPaise: r.amountPaise,
          reason: r.reason,
          status: r.status,
        }))}
        paymentsSummary={{
          capturedCount: capturedPayments,
          failedCount: failedPayments,
          pendingCount: pendingPayments,
          refundedCount: refundedPayments,
          recent: recentPayments.map((p) => ({
            id: p.id,
            razorpayOrderId: p.razorpayOrderId,
            razorpayPaymentId: p.razorpayPaymentId,
            amountPaise: p.amountPaise,
            status: p.status,
            createdAt: p.createdAt.toISOString(),
          })),
        }}
        recentOrders={recentOrders.map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          storeName: o.store.name,
          buyerEmail: o.buyerEmail,
          totalPaise: o.totalPaise,
          status: o.status,
          itemsLabel: o.items.map((i) => i.productTitleSnapshot).join(", "),
          createdAt: o.createdAt.toISOString(),
        }))}
        webhookEvents={webhookEvents.map((w) => ({
          id: w.id,
          eventType: w.eventType,
          razorpayOrderId: w.razorpayOrderId,
          status: w.status,
          createdAt: w.createdAt.toISOString(),
        }))}
        affiliatesList={affiliatesList.map((a) => ({
          id: a.id,
          userName: a.user.name,
          affiliateCode: a.affiliateCode,
          status: a.status,
          suspiciousClicks: a._count.clicks,
        }))}
        flaggedReviews={flaggedReviews.map((r) => ({
          id: r.id,
          productTitle: r.product.title,
          body: r.body,
          status: r.status,
        }))}
        supportTickets={supportTickets.map((t) => ({
          id: t.id,
          ticketNumber: t.ticketNumber,
          subject: t.subject,
          category: t.category,
          priority: t.priority,
          status: t.status,
          userName: t.user.name,
          userEmail: t.user.email,
          updatedAt: t.updatedAt.toISOString(),
          messages: t.messages.map((m) => ({
            id: m.id,
            isAdminReply: m.isAdminReply,
            message: m.message,
            createdAt: m.createdAt.toISOString(),
          })),
        }))}
        securityEvents={securityEvents.map((e) => ({
          id: e.id,
          eventType: e.eventType,
          severity: e.severity,
          userEmail: e.user?.email || null,
          resolvedAt: e.resolvedAt ? e.resolvedAt.toISOString() : null,
          createdAt: e.createdAt.toISOString(),
        }))}
        storeLeads={storeLeads.map((l) => ({
          id: l.id,
          name: l.name,
          email: l.email,
          source: l.source,
          storeName: l.store.name,
          productTitle: l.product?.title || null,
          createdAt: l.createdAt.toISOString(),
        }))}
        auditLogs={auditLogs.map((l) => ({
          id: l.id,
          actorEmail: l.actor.email,
          action: l.action,
          targetType: l.targetType,
          targetId: l.targetId,
          outcome: l.outcome,
          createdAt: l.createdAt.toISOString(),
        }))}
        settings={{
          platformName: settings?.platformName || "Vaultora",
          supportEmail: settings?.supportEmail || "support@vaultora.local",
          platformFeeBps: settings?.platformFeeBps ?? 500,
          gstTaxBps: settings?.gstTaxBps ?? 1800,
          defaultAffiliateBps: settings?.defaultAffiliateBps ?? 2500,
          affiliateHoldDays: settings?.affiliateHoldDays ?? 7,
          affiliateAttributionDays: settings?.affiliateAttributionDays ?? 30,
          minWithdrawalPaise: settings?.minWithdrawalPaise ?? 50000,
          payoutScheduleText: settings?.payoutScheduleText || "Weekly",
          maintenanceMode: settings?.maintenanceMode ?? false,
          requireStoreApproval: settings?.requireStoreApproval ?? false,
          requireProductApproval: settings?.requireProductApproval ?? false,
          requireAffiliateApproval: settings?.requireAffiliateApproval ?? false,
        }}
        gatewayStatus={{
          keysConfigured: isRazorpayConfigured(),
          webhookSecretConfigured: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET?.trim()),
          smtpConfigured: Boolean(process.env.SMTP_HOST?.trim()),
        }}
      />
    </DashboardShell>
  );
}
