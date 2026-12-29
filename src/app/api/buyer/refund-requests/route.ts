import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireAuth } from "@/server/rbac/guards";

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = z
    .object({
      orderId: z.string().min(1),
      reason: z.string().trim().min(10).max(1000),
    })
    .safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Provide a valid refund reason (min 10 chars)" }, { status: 400 });
  }

  const order = await prisma.order.findUnique({
    where: { id: parsed.data.orderId },
    include: {
      payments: { where: { status: "CAPTURED" }, take: 1 },
    },
  });

  if (!order || order.buyerId !== auth.user.id) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  if (order.status !== "PAID" || !order.payments[0]) {
    return NextResponse.json({ error: "Only paid orders are eligible for refund review" }, { status: 400 });
  }

  const existing = await prisma.refundRequest.findFirst({
    where: { orderId: order.id, status: { in: ["REQUESTED", "APPROVED", "PROCESSED"] } },
  });
  if (existing) {
    return NextResponse.json({ error: "A refund request already exists for this order" }, { status: 409 });
  }

  const req = await prisma.refundRequest.create({
    data: {
      orderId: order.id,
      paymentId: order.payments[0].id,
      requestedBy: auth.user.id,
      reason: parsed.data.reason,
      amountPaise: order.totalPaise,
    },
  });

  return NextResponse.json({ refundRequest: req }, { status: 201 });
}
