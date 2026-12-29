import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { checkRateLimit } from "@/server/auth/rate-limit";
import { computeServerOrderPricing } from "@/server/ledger/engine";
import {
  getRazorpayClient,
  getRazorpayPublicKeyId,
  isRazorpayConfigured,
} from "@/server/razorpay/client";
import { assertSameOrigin, requireAuth } from "@/server/rbac/guards";

const schema = z.object({
  productId: z.string().min(1),
  couponCode: z.string().max(32).optional().nullable(),
});

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const rl = checkRateLimit(`checkout:${auth.user.id}`, 15, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many checkout requests" }, { status: 429 });
  }

  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      {
        error:
          "Razorpay Test Mode credentials (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not configured on the server.",
        gatewayNotConfigured: true,
      },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid checkout request" }, { status: 400 });
  }

  const product = await prisma.product.findFirst({
    where: { id: parsed.data.productId, status: "PUBLISHED", deletedAt: null },
    include: { store: { select: { id: true, ownerId: true, name: true, status: true } } },
  });

  if (!product || product.store.status !== "ACTIVE") {
    return NextResponse.json({ error: "Product not available" }, { status: 404 });
  }

  const cookieStore = await cookies();
  const attributedAffiliateId = cookieStore.get("vaultora_aff")?.value || null;

  const priced = await computeServerOrderPricing({
    productId: product.id,
    buyerId: auth.user.id,
    couponCode: parsed.data.couponCode,
    attributedAffiliateId,
  });

  if (priced.error || !priced.pricing) {
    return NextResponse.json({ error: priced.error || "Pricing error" }, { status: 400 });
  }

  const p = priced.pricing;
  const orderNumber = `ORD-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;

  const order = await prisma.order.create({
    data: {
      orderNumber,
      buyerId: auth.user.id,
      storeId: product.storeId,
      buyerEmail: auth.user.email,
      subtotalPaise: p.basePricePaise,
      discountPaise: p.discountPaise,
      taxPaise: p.taxPaise,
      totalPaise: p.totalPaise,
      currency: "INR",
      couponId: p.couponId,
      affiliateId: p.affiliateId,
      status: "PENDING",
      items: {
        create: {
          productId: product.id,
          productTitleSnapshot: product.title,
          unitPricePaise: p.basePricePaise,
          discountPaise: p.discountPaise,
          taxPaise: p.taxPaise,
          netAmountPaise: p.netSubtotalPaise,
          platformFeePaise: p.platformFeePaise,
          sellerPayablePaise: p.sellerPayablePaise,
          affiliateCommissionPaise: p.affiliateCommissionPaise,
        },
      },
    },
  });

  try {
    const rzp = getRazorpayClient();
    const rzpOrder = await rzp.orders.create({
      amount: p.totalPaise,
      currency: "INR",
      receipt: order.orderNumber,
      notes: {
        internalOrderId: order.id,
        storeId: product.storeId,
      },
    });

    await prisma.payment.create({
      data: {
        orderId: order.id,
        gateway: "RAZORPAY",
        razorpayOrderId: rzpOrder.id,
        amountPaise: p.totalPaise,
        status: "CREATED",
      },
    });

    return NextResponse.json({
      orderId: order.id,
      orderNumber: order.orderNumber,
      razorpayOrderId: rzpOrder.id,
      amountPaise: p.totalPaise,
      currency: "INR",
      keyId: getRazorpayPublicKeyId(),
      productTitle: product.title,
      buyerName: auth.user.name,
      buyerEmail: auth.user.email,
    });
  } catch (err) {
    await prisma.order.update({
      where: { id: order.id },
      data: { status: "FAILED" },
    });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to initialize Razorpay order" },
      { status: 502 }
    );
  }
}
