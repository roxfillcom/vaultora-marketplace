import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { settlePaidOrderInLedger } from "@/server/ledger/engine";
import {
  getRazorpayClient,
  verifyRazorpayCheckoutSignature,
} from "@/server/razorpay/client";
import { assertSameOrigin, requireAuth } from "@/server/rbac/guards";
import { recordSecurityEvent } from "@/server/auth/rate-limit";

const verifySchema = z.object({
  orderId: z.string().min(1),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Missing Razorpay verification fields" }, { status: 400 });
  }

  const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } =
    parsed.data;

  const payment = await prisma.payment.findUnique({
    where: { razorpayOrderId: razorpay_order_id },
    include: { order: { select: { id: true, buyerId: true, totalPaise: true } } },
  });

  if (!payment || payment.order.id !== orderId || payment.order.buyerId !== auth.user.id) {
    return NextResponse.json({ error: "Order payment mismatch" }, { status: 403 });
  }

  const signatureOk = verifyRazorpayCheckoutSignature({
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
    razorpaySignature: razorpay_signature,
  });

  if (!signatureOk) {
    await recordSecurityEvent({
      userId: auth.user.id,
      eventType: "RAZORPAY_INVALID_SIGNATURE",
      severity: "HIGH",
      details: { orderId, razorpay_order_id, razorpay_payment_id },
    });
    return NextResponse.json({ error: "Invalid payment signature" }, { status: 400 });
  }

  // Server-side reconciliation with Razorpay Orders/Payments API (never trust client success alone)
  const rzp = getRazorpayClient();
  const rzpPayment = await rzp.payments.fetch(razorpay_payment_id);

  if (
    rzpPayment.order_id !== razorpay_order_id ||
    Number(rzpPayment.amount) !== payment.order.totalPaise ||
    !["captured", "authorized"].includes(rzpPayment.status)
  ) {
    return NextResponse.json(
      { error: `Payment status "${rzpPayment.status}" not eligible for fulfillment` },
      { status: 400 }
    );
  }

  if (rzpPayment.status !== "captured") {
    return NextResponse.json({
      pending: true,
      message: "Payment authorized; awaiting capture webhook confirmation.",
    });
  }

  await settlePaidOrderInLedger({
    orderId: payment.orderId,
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
    razorpaySignature: razorpay_signature,
    paymentMethod: rzpPayment.method || null,
    gatewayFeePaise: Number(rzpPayment.fee || 0),
  });

  return NextResponse.json({ ok: true, orderId: payment.orderId });
}
