import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentUser } from "@/server/rbac/guards";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { clearMaturedCommissionsAndBalances } from "@/server/ledger/withdrawals";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { WalletClient } from "@/components/wallet/WalletClient";

export const dynamic = "force-dynamic";

export default async function AffiliateWalletPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/affiliate/wallet");
  if (!user.affiliate) redirect("/affiliate/onboarding");

  await clearMaturedCommissionsAndBalances().catch(() => {});

  const [headerUser, settings, accounts, withdrawals] = await Promise.all([
    getHeaderUserSummary(),
    prisma.platformSettings.findUnique({ where: { id: "singleton" } }),
    prisma.ledgerAccount.findMany({
      where: {
        ownerUserId: user.id,
        accountType: {
          in: ["AFFILIATE_PENDING", "AFFILIATE_AVAILABLE", "AFFILIATE_WITHDRAWN"],
        },
      },
      include: { entries: { orderBy: { createdAt: "desc" }, take: 25 } },
    }),
    prisma.withdrawal.findMany({
      where: { userId: user.id, scope: "AFFILIATE" },
      include: { payout: { select: { externalReference: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const pendingPaise = accounts.find((a) => a.accountType === "AFFILIATE_PENDING")?.balancePaise ?? 0;
  const availablePaise = accounts.find((a) => a.accountType === "AFFILIATE_AVAILABLE")?.balancePaise ?? 0;
  const withdrawnPaise = accounts.find((a) => a.accountType === "AFFILIATE_WITHDRAWN")?.balancePaise ?? 0;

  const entries = accounts
    .flatMap((a) => a.entries)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 30)
    .map((e) => ({
      id: e.id,
      direction: e.direction,
      amountPaise: e.amountPaise,
      balanceAfterPaise: e.balanceAfterPaise,
      referenceType: e.referenceType,
      description: e.description,
      createdAt: e.createdAt.toISOString(),
    }));

  return (
    <DashboardShell
      user={headerUser!}
      title="Affiliate Commission Wallet"
      subtitle="Track pending holds, cleared affiliate commissions, and payouts."
    >
      <WalletClient
        scope="AFFILIATE"
        minWithdrawalPaise={settings?.minWithdrawalPaise ?? 50000}
        payoutScheduleText={settings?.payoutScheduleText || "Weekly payouts"}
        balances={{
          totalEarningsPaise: pendingPaise + availablePaise + withdrawnPaise,
          pendingPaise,
          availablePaise,
          withdrawnPaise,
        }}
        entries={entries}
        withdrawals={withdrawals.map((w) => ({
          id: w.id,
          amountPaise: w.amountPaise,
          payoutMethod: w.payoutMethod,
          payoutDestinationMasked: w.payoutDestinationMasked,
          status: w.status,
          rejectionReason: w.rejectionReason,
          createdAt: w.createdAt.toISOString(),
          externalReference: w.payout?.externalReference ?? null,
        }))}
      />
    </DashboardShell>
  );
}
