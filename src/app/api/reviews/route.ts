import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireAuth } from "@/server/rbac/guards";

const reviewSchema = z.object({
  productId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional().nullable(),
  body: z.string().trim().min(10, "Review must be at least 10 characters").max(1500),
});

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join("; ") },
      { status: 400 }
    );
  }

  // Only verified paid purchasers may submit reviews
  const paidOrder = await prisma.order.findFirst({
    where: {
      buyerId: auth.user.id,
      status: "PAID",
      items: { some: { productId: parsed.data.productId } },
    },
    select: { id: true },
  });

  if (!paidOrder) {
    return NextResponse.json(
      { error: "Only verified purchasers can review this digital product" },
      { status: 403 }
    );
  }

  const review = await prisma.$transaction(async (tx) => {
    const upserted = await tx.review.upsert({
      where: {
        productId_userId: {
          productId: parsed.data.productId,
          userId: auth.user.id,
        },
      },
      update: {
        rating: parsed.data.rating,
        title: parsed.data.title || null,
        body: parsed.data.body,
      },
      create: {
        productId: parsed.data.productId,
        userId: auth.user.id,
        orderId: paidOrder.id,
        rating: parsed.data.rating,
        title: parsed.data.title || null,
        body: parsed.data.body,
        isVerifiedPurchase: true,
      },
    });

    const stats = await tx.review.aggregate({
      where: { productId: parsed.data.productId, status: "PUBLISHED" },
      _avg: { rating: true },
      _count: { id: true },
    });

    await tx.product.update({
      where: { id: parsed.data.productId },
      data: {
        averageRating: Number((stats._avg.rating || 0).toFixed(2)),
        reviewsCount: stats._count.id,
      },
    });

    return upserted;
  });

  return NextResponse.json({ review }, { status: 201 });
}
