import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireAdminMfa } from "@/server/rbac/guards";
import { verifyAdminStepUpMfa } from "@/server/rbac/admin-stepup";
import { adminDecideWithdrawal } from "@/server/ledger/withdrawals";
import { reverseRefundedOrderInLedger } from "@/server/ledger/engine";
import { getRazorpayClient, isRazorpayConfigured } from "@/server/razorpay/client";
import { logAdminAudit } from "@/server/audit/logger";
import { extractClientIp } from "@/server/auth/rate-limit";

const financeSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("PAY_WITHDRAWAL"),
    withdrawalId: z.string(),
    externalReference: z.string().min(4),
    evidenceSummary: z.string().optional(),
    adminNotes: z.string().optional(),
    totpCode: z.string(),
  }),
  z.object({
    action: z.literal("REJECT_WITHDRAWAL"),
    withdrawalId: z.string(),
    rejectionReason: z.string().min(5),
    adminNotes: z.string().optional(),
    totpCode: z.string(),
  }),
  z.object({
    action: z.literal("PROCESS_REFUND"),
    refundRequestId: z.string(),
    decision: z.enum(["APPROVE_RAZORPAY", "REJECT"]),
    adminNotes: z.string().optional(),
    totpCode: z.string(),
  }),
  z.object({
    action: z.literal("DECIDE_AFFILIATE"),
    affiliateId: z.string(),
    status: z.enum(["ACTIVE", "SUSPENDED"]),
  }),
]);

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAdminMfa();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = financeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join("; ") },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const ip = extractClientIp(request.headers);

  if (data.action === "DECIDE_AFFILIATE") {
    await prisma.affiliate.update({
      where: { id: data.affiliateId },
      data: { status: data.status },
    });
    await logAdminAudit({
      actorId: auth.user.id,
      action: `AFFILIATE_STATUS_${data.status}`,
      targetType: "AFFILIATE",
      targetId: data.affiliateId,
      ip,
    });
    return NextResponse.json({ ok: true });
  }

  // All withdrawal payouts and refunds require step-up TOTP verification
  const stepUpErr = await verifyAdminStepUpMfa(auth.user.id, data.totpCode);
  if (stepUpErr) return stepUpErr;

  if (data.action === "PAY_WITHDRAWAL") {
    try {
      const updated = await adminDecideWithdrawal({
        withdrawalId: data.withdrawalId,
        adminUserId: auth.user.id,
        action: "APPROVE_AND_PAY",
        externalReference: data.externalReference,
        evidenceSummary: data.evidenceSummary,
        adminNotes: data.adminNotes,
      });
      await logAdminAudit({
        actorId: auth.user.id,
        action: "PAYOUT_SETTLED",
        targetType: "WITHDRAWAL",
        targetId: data.withdrawalId,
        ip,
        metadata: { externalReference: data.externalReference },
      });
      return NextResponse.json({ withdrawal: updated });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Payout failed" },
        { status: 400 }
      );
    }
  }

  if (data.action === "REJECT_WITHDRAWAL") {
    try {
      const updated = await adminDecideWithdrawal({
        withdrawalId: data.withdrawalId,
        adminUserId: auth.user.id,
        action: "REJECT",
        rejectionReason: data.rejectionReason,
        adminNotes: data.adminNotes,
      });
      await logAdminAudit({
        actorId: auth.user.id,
        action: "WITHDRAWAL_REJECTED",
        targetType: "WITHDRAWAL",
        targetId: data.withdrawalId,
        ip,
        metadata: { reason: data.rejectionReason },
      });
      return NextResponse.json({ withdrawal: updated });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Rejection failed" },
        { status: 400 }
      );
    }
  }

  if (data.action === "PROCESS_REFUND") {
    const reqRow = await prisma.refundRequest.findUnique({
      where: { id: data.refundRequestId },
      include: { payment: true, order: true },
    });
    if (!reqRow || reqRow.status !== "REQUESTED") {
      return NextResponse.json({ error: "Refund request is not pending" }, { status: 400 });
    }

    if (data.decision === "REJECT") {
      await prisma.refundRequest.update({
        where: { id: reqRow.id },
        data: {
          status: "REJECTED",
          reviewedBy: auth.user.id,
          adminNotes: data.adminNotes || null,
          processedAt: new Date(),
        },
      });
      await logAdminAudit({
        actorId: auth.user.id,
        action: "REFUND_REJECTED",
        targetType: "REFUND_REQUEST",
        targetId: reqRow.id,
        ip,
      });
      return NextResponse.json({ ok: true });
    }

    if (!isRazorpayConfigured() || !reqRow.payment.razorpayPaymentId) {
      return NextResponse.json(
        { error: "Razorpay gateway credentials or payment ID missing for automated refund" },
        { status: 503 }
      );
    }

    try {
      const rzp = getRazorpayClient();
      const refund = await rzp.payments.refund(reqRow.payment.razorpayPaymentId, {
        amount: reqRow.amountPaise,
        notes: { reason: reqRow.reason, orderNumber: reqRow.order.orderNumber },
      });

      await prisma.refundRequest.update({
        where: { id: reqRow.id },
        data: {
          status: "PROCESSED",
          razorpayRefundId: refund.id,
          reviewedBy: auth.user.id,
          adminNotes: data.adminNotes || null,
          processedAt: new Date(),
        },
      });

      await reverseRefundedOrderInLedger({
        orderId: reqRow.orderId,
        razorpayRefundId: refund.id,
        reason: reqRow.reason,
      });

      await logAdminAudit({
        actorId: auth.user.id,
        action: "REFUND_PROCESSED_RAZORPAY",
        targetType: "REFUND_REQUEST",
        targetId: reqRow.id,
        ip,
        metadata: { razorpayRefundId: refund.id },
      });

      return NextResponse.json({ ok: true, razorpayRefundId: refund.id });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Razorpay refund failed" },
        { status: 502 }
      );
    }
  }

  return NextResponse.json({ error: "Invalid finance action" }, { status: 400 });
}
