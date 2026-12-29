import { NextResponse } from "next/server";
import { prisma } from "@/server/db/prisma";
import { sha256Hex } from "@/server/auth/crypto";
import {
  reverseRefundedOrderInLedger,
  settlePaidOrderInLedger,
} from "@/server/ledger/engine";
import { verifyRazorpayWebhookSignature } from "@/server/razorpay/client";
import { recordSecurityEvent } from "@/server/auth/rate-limit";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const sigHeader = request.headers.get("x-razorpay-signature");
  const eventIdHeader = request.headers.get("x-razorpay-event-id");

  const valid = verifyRazorpayWebhookSignature({
    rawBody,
    signatureHeader: sigHeader,
  });

  if (!valid) {
    await recordSecurityEvent({
      eventType: "RAZORPAY_WEBHOOK_BAD_SIGNATURE",
      severity: "CRITICAL",
      details: { eventIdHeader },
    });
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 400 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Malformed JSON webhook body" }, { status: 400 });
  }

  const eventType = String(payload.event || "unknown");
  const payloadHash = sha256Hex(rawBody);
  const eventId = eventIdHeader || `${eventType}:${payloadHash}`;

  const paymentEntity = (
    (payload.payload as Record<string, { entity?: Record<string, unknown> }> | undefined)
      ?.payment?.entity
  ) as Record<string, unknown> | undefined;
  const orderEntity = (
    (payload.payload as Record<string, { entity?: Record<string, unknown> }> | undefined)
      ?.order?.entity
  ) as Record<string, unknown> | undefined;
  const refundEntity = (
    (payload.payload as Record<string, { entity?: Record<string, unknown> }> | undefined)
      ?.refund?.entity
  ) as Record<string, unknown> | undefined;

  const rzpOrderId =
    (paymentEntity?.order_id as string | undefined) ||
    (orderEntity?.id as string | undefined) ||
    null;
  const rzpPaymentId =
    (paymentEntity?.id as string | undefined) ||
    (refundEntity?.payment_id as string | undefined) ||
    null;

  // Idempotent event persistence
  const existingEvent = await prisma.paymentWebhookEvent.findUnique({
    where: { eventId },
  });
  if (existingEvent && existingEvent.status === "PROCESSED") {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  const eventRow =
    existingEvent ??
    (await prisma.paymentWebhookEvent.create({
      data: {
        eventId,
        eventType,
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: rzpPaymentId,
        payloadHash,
        rawPayload: payload as object,
        status: "RECEIVED",
      },
    }));

  try {
    if (eventType === "payment.authorized" && rzpOrderId && rzpPaymentId) {
      await prisma.payment.updateMany({
        where: { razorpayOrderId: rzpOrderId, status: "CREATED" },
        data: { status: "AUTHORIZED", razorpayPaymentId: rzpPaymentId },
      });
    } else if (
      (eventType === "payment.captured" || eventType === "order.paid") &&
      rzpOrderId
    ) {
      const payment = await prisma.payment.findUnique({
        where: { razorpayOrderId: rzpOrderId },
      });
      if (payment) {
        await settlePaidOrderInLedger({
          orderId: payment.orderId,
          razorpayOrderId: rzpOrderId,
          razorpayPaymentId: rzpPaymentId || payment.razorpayPaymentId || "webhook_paid",
          paymentMethod: (paymentEntity?.method as string | undefined) || null,
          gatewayFeePaise: Number(paymentEntity?.fee || 0),
        });
      }
    } else if (eventType === "payment.failed" && rzpOrderId) {
      const payment = await prisma.payment.findUnique({
        where: { razorpayOrderId: rzpOrderId },
      });
      if (payment) {
        await prisma.$transaction([
          prisma.payment.update({
            where: { id: payment.id },
            data: {
              status: "FAILED",
              razorpayPaymentId: rzpPaymentId || undefined,
              failureReason:
                (paymentEntity?.error_description as string | undefined) || "Payment failed",
            },
          }),
          prisma.order.updateMany({
            where: { id: payment.orderId, status: "PENDING" },
            data: { status: "FAILED" },
          }),
        ]);
      }
    } else if (eventType === "refund.created" && rzpPaymentId) {
      await prisma.refundRequest.updateMany({
        where: {
          payment: { razorpayPaymentId: rzpPaymentId },
          status: "APPROVED",
        },
        data: {
          razorpayRefundId: (refundEntity?.id as string | undefined) || undefined,
        },
      });
    } else if (eventType === "refund.processed" && rzpPaymentId) {
      const payment = await prisma.payment.findUnique({
        where: { razorpayPaymentId: rzpPaymentId },
      });
      if (payment) {
        await reverseRefundedOrderInLedger({
          orderId: payment.orderId,
          razorpayRefundId: (refundEntity?.id as string | undefined) || null,
          reason: "Razorpay refund processed",
        });
        await prisma.refundRequest.updateMany({
          where: { orderId: payment.orderId },
          data: { status: "PROCESSED", processedAt: new Date() },
        });
      }
    } else if (eventType === "refund.failed" && rzpPaymentId) {
      await prisma.refundRequest.updateMany({
        where: { payment: { razorpayPaymentId: rzpPaymentId } },
        data: { status: "FAILED" },
      });
    }

    await prisma.paymentWebhookEvent.update({
      where: { id: eventRow.id },
      data: { status: "PROCESSED", processedAt: new Date() },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    await prisma.paymentWebhookEvent.update({
      where: { id: eventRow.id },
      data: {
        status: "FAILED",
        errorMessage: err instanceof Error ? err.message.slice(0, 400) : "Processing error",
      },
    });
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
