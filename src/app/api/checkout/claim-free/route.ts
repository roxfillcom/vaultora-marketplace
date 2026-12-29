import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireAuth } from "@/server/rbac/guards";
import { checkRateLimit } from "@/server/auth/rate-limit";

const schema = z.object({
  productId: z.string().min(1),
  notes: z.string().trim().max(300).optional(),
});

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const rl = checkRateLimit(`claim_free:${auth.user.id}`, 20, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many free claim requests" }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid free claim request" }, { status: 400 });
  }

  const product = await prisma.product.findFirst({
    where: { id: parsed.data.productId, status: "PUBLISHED", deletedAt: null },
    include: { store: { select: { id: true, name: true, status: true, ownerId: true } } },
  });

  if (!product || product.store.status !== "ACTIVE") {
    return NextResponse.json({ error: "Offering not available" }, { status: 404 });
  }

  if (!product.isFree && product.pricePaise > 0) {
    return NextResponse.json(
      { error: "This item is paid and requires Razorpay checkout" },
      { status: 400 }
    );
  }

  const existingPaid = await prisma.order.findFirst({
    where: {
      buyerId: auth.user.id,
      status: "PAID",
      items: { some: { productId: product.id } },
    },
    select: { id: true, orderNumber: true },
  });

  if (existingPaid) {
    return NextResponse.json({
      ok: true,
      alreadyUnlocked: true,
      orderNumber: existingPaid.orderNumber,
      redirectUrl: "/account/downloads",
    });
  }

  const orderNumber = `FREE-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;

  const result = await prisma.$transaction(async (tx) => {
    const order = await tx.order.create({
      data: {
        orderNumber,
        buyerId: auth.user.id,
        storeId: product.storeId,
        buyerEmail: auth.user.email,
        subtotalPaise: 0,
        discountPaise: 0,
        taxPaise: 0,
        totalPaise: 0,
        currency: "INR",
        status: "PAID",
        paidAt: new Date(),
        items: {
          create: {
            productId: product.id,
            productTitleSnapshot: product.title,
            unitPricePaise: 0,
            discountPaise: 0,
            taxPaise: 0,
            netAmountPaise: 0,
            platformFeePaise: 0,
            sellerPayablePaise: 0,
            affiliateCommissionPaise: 0,
          },
        },
      },
      include: { items: true },
    });

    await tx.download.create({
      data: {
        userId: auth.user.id,
        orderId: order.id,
        orderItemId: order.items[0].id,
        productId: product.id,
        maxDownloads: 5,
      },
    });

    await tx.product.update({
      where: { id: product.id },
      data: { salesCount: { increment: 1 } },
    });

    await tx.customer.upsert({
      where: {
        storeId_userId: { storeId: product.storeId, userId: auth.user.id },
      },
      update: {
        lastOrderAt: new Date(),
        ordersCount: { increment: 1 },
      },
      create: {
        storeId: product.storeId,
        userId: auth.user.id,
        ordersCount: 1,
        totalSpentPaise: 0,
      },
    });

    await tx.storeLead.create({
      data: {
        storeId: product.storeId,
        productId: product.id,
        name: auth.user.name,
        email: auth.user.email,
        source: "FREE_PRODUCT",
        notes: parsed.data.notes || null,
      },
    });

    await tx.notification.create({
      data: {
        userId: product.store.ownerId,
        type: "FREE_CLAIM",
        title: "New Free Lead Magnet Claim",
        body: `${auth.user.name} (${auth.user.email}) unlocked "${product.title}".`,
        actionUrl: "/seller/orders",
      },
    });

    return order;
  });

  return NextResponse.json({
    ok: true,
    orderId: result.id,
    orderNumber: result.orderNumber,
    redirectUrl: "/account/downloads",
  });
}
