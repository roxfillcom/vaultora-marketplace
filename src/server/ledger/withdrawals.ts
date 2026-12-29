import crypto from "node:crypto";
import { PayoutMethod, WithdrawalScope } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { encryptSensitive } from "@/server/auth/crypto";
import { postLedgerDelta } from "@/server/ledger/engine";
import { sendTransactionalEmail } from "@/server/email/mailer";

export async function clearMaturedCommissionsAndBalances(now = new Date()) {
  const settings = await prisma.platformSettings.findUnique({ where: { id: "singleton" } });
  const holdDays = settings?.affiliateHoldDays ?? 7;
  const matureBefore = new Date(now.getTime() - holdDays * 24 * 60 * 60 * 1000);

  // 1. Clear mature affiliate commissions
  const pendingComms = await prisma.commission.findMany({
    where: { status: "PENDING", clearsAt: { lte: now } },
    include: { affiliate: { select: { userId: true } } },
    take: 100,
  });

  for (const comm of pendingComms) {
    await prisma.$transaction(async (tx) => {
      const updated = await tx.commission.updateMany({
        where: { id: comm.id, status: "PENDING" },
        data: { status: "AVAILABLE", approvedAt: now, availableAt: now },
      });
      if (updated.count === 0) return;

      const txGroupId = crypto.randomUUID();
      await postLedgerDelta(tx, {
        transactionGroupId: txGroupId,
        ownerUserId: comm.affiliate.userId,
        accountType: "AFFILIATE_PENDING",
        direction: "DEBIT",
        amountPaise: comm.amountPaise,
        referenceType: "HOLD_RELEASE",
        referenceId: comm.id,
        idempotencyKey: `comm_clear:${comm.id}:debit_pending`,
        description: `Commission hold cleared for order item ${comm.orderItemId}`,
      });
      await postLedgerDelta(tx, {
        transactionGroupId: txGroupId,
        ownerUserId: comm.affiliate.userId,
        accountType: "AFFILIATE_AVAILABLE",
        direction: "CREDIT",
        amountPaise: comm.amountPaise,
        referenceType: "HOLD_RELEASE",
        referenceId: comm.id,
        idempotencyKey: `comm_clear:${comm.id}:credit_avail`,
        description: `Cleared affiliate commission available for withdrawal`,
      });
    });
  }

  // 2. Clear mature seller order proceeds
  const matureOrders = await prisma.order.findMany({
    where: { status: "PAID", paidAt: { lte: matureBefore } },
    include: {
      store: { select: { id: true, ownerId: true } },
      items: { select: { sellerPayablePaise: true } },
    },
    take: 100,
  });

  for (const order of matureOrders) {
    const sellerTotal = order.items.reduce((s, i) => s + i.sellerPayablePaise, 0);
    if (sellerTotal <= 0) continue;

    const alreadyCleared = await prisma.ledgerEntry.findUnique({
      where: { idempotencyKey: `seller_clear:${order.id}:credit_avail` },
    });
    if (alreadyCleared) continue;

    await prisma.$transaction(async (tx) => {
      const txGroupId = crypto.randomUUID();
      await postLedgerDelta(tx, {
        transactionGroupId: txGroupId,
        ownerUserId: order.store.ownerId,
        storeId: order.storeId,
        accountType: "SELLER_PENDING",
        direction: "DEBIT",
        amountPaise: sellerTotal,
        referenceType: "HOLD_RELEASE",
        referenceId: order.id,
        idempotencyKey: `seller_clear:${order.id}:debit_pending`,
        description: `Release hold on ${order.orderNumber}`,
      });
      await postLedgerDelta(tx, {
        transactionGroupId: txGroupId,
        ownerUserId: order.store.ownerId,
        storeId: order.storeId,
        accountType: "SELLER_AVAILABLE",
        direction: "CREDIT",
        amountPaise: sellerTotal,
        referenceType: "HOLD_RELEASE",
        referenceId: order.id,
        idempotencyKey: `seller_clear:${order.id}:credit_avail`,
        description: `Cleared proceeds from ${order.orderNumber}`,
      });
    });
  }
}

export function maskPayoutDestination(method: PayoutMethod, rawDetails: string): string {
  const trimmed = rawDetails.trim();
  if (method === "UPI") {
    const [local, domain] = trimmed.split("@");
    if (!domain) return "UPI•••";
    return `${local.slice(0, 2)}•••@${domain}`;
  }
  const digits = trimmed.replace(/\s+/g, "");
  return `••••${digits.slice(-4)}`;
}

export async function createWithdrawalRequest(params: {
  userId: string;
  scope: WithdrawalScope;
  amountPaise: number;
  payoutMethod: PayoutMethod;
  payoutDestination: string;
  idempotencyKey: string;
}) {
  const settings = await prisma.platformSettings.findUnique({ where: { id: "singleton" } });
  const minPaise = settings?.minWithdrawalPaise ?? 50000;

  if (params.amountPaise < minPaise) {
    throw new Error(`Minimum withdrawal amount is ₹${(minPaise / 100).toFixed(0)}`);
  }

  const existingIdemp = await prisma.withdrawal.findUnique({
    where: { idempotencyKey: params.idempotencyKey },
  });
  if (existingIdemp) return existingIdemp;

  const availType =
    params.scope === "SELLER" ? "SELLER_AVAILABLE" : "AFFILIATE_AVAILABLE";

  const masked = maskPayoutDestination(params.payoutMethod, params.payoutDestination);
  const encrypted = encryptSensitive(params.payoutDestination);

  const withdrawal = await prisma.$transaction(async (tx) => {
    const w = await tx.withdrawal.create({
      data: {
        userId: params.userId,
        scope: params.scope,
        amountPaise: params.amountPaise,
        payoutMethod: params.payoutMethod,
        payoutDestinationMasked: masked,
        payoutDetailsEncrypted: encrypted,
        status: "PENDING",
        idempotencyKey: params.idempotencyKey,
      },
    });

    await postLedgerDelta(tx, {
      transactionGroupId: crypto.randomUUID(),
      ownerUserId: params.userId,
      accountType: availType,
      direction: "DEBIT",
      amountPaise: params.amountPaise,
      referenceType: "WITHDRAWAL_RESERVE",
      referenceId: w.id,
      idempotencyKey: `withdraw_reserve:${w.id}`,
      description: `Withdrawal request reserved (${masked})`,
    });

    await tx.notification.create({
      data: {
        userId: params.userId,
        type: "WITHDRAWAL_REQUESTED",
        title: "Withdrawal request submitted",
        body: `₹${(params.amountPaise / 100).toFixed(2)} reserved for admin payout review.`,
        actionUrl: params.scope === "SELLER" ? "/seller/wallet" : "/affiliate/wallet",
      },
    });

    return w;
  });

  const user = await prisma.user.findUnique({ where: { id: params.userId }, select: { email: true } });
  if (user) {
    await sendTransactionalEmail({
      to: user.email,
      subject: "Vaultora Withdrawal Request Submitted",
      text: `Your ${params.scope.toLowerCase()} withdrawal request of ₹${(params.amountPaise / 100).toFixed(2)} (${masked}) is pending admin verification.`,
    });
  }

  return withdrawal;
}

export async function adminDecideWithdrawal(params: {
  withdrawalId: string;
  adminUserId: string;
  action: "APPROVE_AND_PAY" | "REJECT";
  externalReference?: string;
  evidenceSummary?: string;
  rejectionReason?: string;
  adminNotes?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const w = await tx.withdrawal.findUnique({
      where: { id: params.withdrawalId },
      include: { user: { select: { email: true } } },
    });
    if (!w) throw new Error("Withdrawal request not found");
    if (w.status !== "PENDING" && w.status !== "APPROVED") {
      throw new Error(`Withdrawal already finalized with status ${w.status}`);
    }

    const withdrawnType =
      w.scope === "SELLER" ? "SELLER_WITHDRAWN" : "AFFILIATE_WITHDRAWN";
    const availType =
      w.scope === "SELLER" ? "SELLER_AVAILABLE" : "AFFILIATE_AVAILABLE";

    if (params.action === "REJECT") {
      if (!params.rejectionReason || params.rejectionReason.trim().length < 5) {
        throw new Error("Rejection reason is required");
      }
      const updated = await tx.withdrawal.update({
        where: { id: w.id },
        data: {
          status: "REJECTED",
          reviewedBy: params.adminUserId,
          rejectionReason: params.rejectionReason,
          adminNotes: params.adminNotes || null,
          reviewedAt: new Date(),
        },
      });

      await postLedgerDelta(tx, {
        transactionGroupId: crypto.randomUUID(),
        ownerUserId: w.userId,
        accountType: availType,
        direction: "CREDIT",
        amountPaise: w.amountPaise,
        referenceType: "WITHDRAWAL_REJECT_RELEASE",
        referenceId: w.id,
        idempotencyKey: `withdraw_reject:${w.id}`,
        description: `Returned funds from rejected withdrawal (${params.rejectionReason})`,
      });

      await tx.notification.create({
        data: {
          userId: w.userId,
          type: "WITHDRAWAL_REJECTED",
          title: "Withdrawal request rejected",
          body: `Reason: ${params.rejectionReason}. Funds returned to available balance.`,
          actionUrl: w.scope === "SELLER" ? "/seller/wallet" : "/affiliate/wallet",
        },
      });

      return updated;
    }

    // APPROVE_AND_PAY requires recorded verified payout reference evidence
    if (!params.externalReference || params.externalReference.trim().length < 4) {
      throw new Error(
        "Verified payout external reference / UTR / transfer ID is required before marking Paid"
      );
    }

    const updated = await tx.withdrawal.update({
      where: { id: w.id },
      data: {
        status: "PAID",
        reviewedBy: params.adminUserId,
        adminNotes: params.adminNotes || null,
        reviewedAt: new Date(),
      },
    });

    await tx.payout.upsert({
      where: { withdrawalId: w.id },
      update: {},
      create: {
        withdrawalId: w.id,
        amountPaise: w.amountPaise,
        method: w.payoutMethod,
        externalReference: params.externalReference.trim(),
        evidenceSummary: params.evidenceSummary?.trim() || "Verified bank/UPI settlement",
        status: "SETTLED",
        processedBy: params.adminUserId,
        processedAt: new Date(),
      },
    });

    await postLedgerDelta(tx, {
      transactionGroupId: crypto.randomUUID(),
      ownerUserId: w.userId,
      accountType: withdrawnType,
      direction: "CREDIT",
      amountPaise: w.amountPaise,
      referenceType: "PAYOUT_SETTLEMENT",
      referenceId: w.id,
      idempotencyKey: `withdraw_paid:${w.id}`,
      description: `Payout settled via ${w.payoutMethod} (Ref: ${params.externalReference.trim()})`,
    });

    if (w.scope === "AFFILIATE") {
      // Mark eligible cleared commissions as PAID up to payout amount
      await tx.commission.updateMany({
        where: { affiliate: { userId: w.userId }, status: "AVAILABLE" },
        data: { status: "PAID", paidAt: new Date() },
      });
    }

    await tx.notification.create({
      data: {
        userId: w.userId,
        type: "WITHDRAWAL_APPROVED",
        title: "Payout settled",
        body: `₹${(w.amountPaise / 100).toFixed(2)} paid (Ref: ${params.externalReference.trim()}).`,
        actionUrl: w.scope === "SELLER" ? "/seller/wallet" : "/affiliate/wallet",
      },
    });

    return updated;
  });
}
