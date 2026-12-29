import crypto from "node:crypto";
import { LedgerAccountType, LedgerDirection, Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { sendTransactionalEmail } from "@/server/email/mailer";

export type PricingBreakdown = {
  basePricePaise: number;
  discountPaise: number;
  netSubtotalPaise: number;
  taxPaise: number;
  totalPaise: number;
  platformFeePaise: number;
  affiliateCommissionPaise: number;
  sellerPayablePaise: number;
  couponId: string | null;
  couponCode: string | null;
  affiliateId: string | null;
};

export async function computeServerOrderPricing(params: {
  productId: string;
  buyerId: string;
  couponCode?: string | null;
  attributedAffiliateId?: string | null;
}): Promise<{ pricing?: PricingBreakdown; error?: string }> {
  const [product, settings] = await Promise.all([
    prisma.product.findFirst({
      where: { id: params.productId, status: "PUBLISHED", deletedAt: null },
      include: {
        store: {
          include: {
            subscription: { include: { plan: true } },
          },
        },
      },
    }),
    prisma.platformSettings.findUnique({ where: { id: "singleton" } }),
  ]);

  if (!product || product.store.status !== "ACTIVE") {
    return { error: "Product is unavailable for purchase" };
  }

  const basePricePaise = product.discountPricePaise ?? product.pricePaise;
  let discountPaise = 0;
  let couponId: string | null = null;
  let resolvedCouponCode: string | null = null;
  let effectiveAffiliateId = params.attributedAffiliateId ?? null;

  if (params.couponCode?.trim()) {
    const code = params.couponCode.trim().toUpperCase();
    const coupon = await prisma.coupon.findUnique({ where: { code } });
    const now = new Date();
    if (!coupon || !coupon.isActive) {
      return { error: "Coupon code is invalid or inactive" };
    }
    if (coupon.startsAt && coupon.startsAt > now) {
      return { error: "Coupon is not yet active" };
    }
    if (coupon.expiresAt && coupon.expiresAt < now) {
      return { error: "Coupon has expired" };
    }
    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
      return { error: "Coupon usage limit reached" };
    }
    if (coupon.storeId && coupon.storeId !== product.storeId) {
      return { error: "Coupon does not apply to this store" };
    }
    if (coupon.productId && coupon.productId !== product.id) {
      return { error: "Coupon does not apply to this product" };
    }
    if (basePricePaise < coupon.minPurchasePaise) {
      return {
        error: `Minimum purchase of ₹${(coupon.minPurchasePaise / 100).toFixed(0)} required for this coupon`,
      };
    }
    if (coupon.firstTimeCustomerOnly) {
      const priorPaid = await prisma.order.count({
        where: { buyerId: params.buyerId, storeId: product.storeId, status: "PAID" },
      });
      if (priorPaid > 0) {
        return { error: "Coupon is valid for first-time store customers only" };
      }
    }

    if (coupon.discountType === "PERCENTAGE") {
      discountPaise = Math.round((basePricePaise * coupon.discountValue) / 10000);
    } else {
      discountPaise = coupon.discountValue;
    }
    if (coupon.maxDiscountPaise) {
      discountPaise = Math.min(discountPaise, coupon.maxDiscountPaise);
    }
    discountPaise = Math.min(discountPaise, basePricePaise);
    couponId = coupon.id;
    resolvedCouponCode = coupon.code;

    // Affiliate coupon codes override attribution if active
    if (coupon.affiliateId) {
      effectiveAffiliateId = coupon.affiliateId;
    }
  }

  // Validate affiliate eligibility & block self-referral
  if (effectiveAffiliateId) {
    const affiliate = await prisma.affiliate.findUnique({
      where: { id: effectiveAffiliateId },
      select: { id: true, userId: true, status: true },
    });
    if (
      !affiliate ||
      affiliate.status !== "ACTIVE" ||
      affiliate.userId === params.buyerId ||
      affiliate.userId === product.store.ownerId ||
      !product.affiliateEnabled
    ) {
      effectiveAffiliateId = null;
    } else {
      const enrolled = await prisma.affiliateProduct.findUnique({
        where: {
          affiliateId_productId: {
            affiliateId: affiliate.id,
            productId: product.id,
          },
        },
      });
      if (!enrolled || enrolled.status !== "ACTIVE") {
        effectiveAffiliateId = null;
      }
    }
  }

  const netSubtotalPaise = Math.max(0, basePricePaise - discountPaise);
  const gstBps = settings?.gstTaxBps ?? 1800;
  const taxPaise = Math.round((netSubtotalPaise * gstBps) / 10000);
  const totalPaise = netSubtotalPaise + taxPaise;

  const platformFeeBps =
    product.store.subscription?.plan.platformFeeBps ??
    settings?.platformFeeBps ??
    500;
  const platformFeePaise = Math.round((netSubtotalPaise * platformFeeBps) / 10000);

  let affiliateCommissionPaise = 0;
  if (effectiveAffiliateId && product.affiliateEnabled) {
    affiliateCommissionPaise = Math.round(
      (netSubtotalPaise * product.affiliateCommissionBps) / 10000
    );
    // Ensure platform + affiliate never exceed netSubtotal
    const maxAffiliate = Math.max(0, netSubtotalPaise - platformFeePaise);
    affiliateCommissionPaise = Math.min(affiliateCommissionPaise, maxAffiliate);
  }

  const sellerPayablePaise = Math.max(
    0,
    netSubtotalPaise - platformFeePaise - affiliateCommissionPaise
  );

  return {
    pricing: {
      basePricePaise,
      discountPaise,
      netSubtotalPaise,
      taxPaise,
      totalPaise,
      platformFeePaise,
      affiliateCommissionPaise,
      sellerPayablePaise,
      couponId,
      couponCode: resolvedCouponCode,
      affiliateId: effectiveAffiliateId,
    },
  };
}

export async function postLedgerDelta(
  tx: Prisma.TransactionClient,
  params: {
    transactionGroupId: string;
    ownerUserId: string | null;
    storeId?: string | null;
    accountType: LedgerAccountType;
    direction: LedgerDirection;
    amountPaise: number;
    referenceType: string;
    referenceId: string;
    idempotencyKey: string;
    description: string;
  }
) {
  if (params.amountPaise <= 0) return null;

  const existingEntry = await tx.ledgerEntry.findUnique({
    where: { idempotencyKey: params.idempotencyKey },
  });
  if (existingEntry) return existingEntry;

  let account = await tx.ledgerAccount.findFirst({
    where: {
      ownerUserId: params.ownerUserId,
      accountType: params.accountType,
      currency: "INR",
    },
  });

  if (!account) {
    account = await tx.ledgerAccount.create({
      data: {
        ownerUserId: params.ownerUserId,
        storeId: params.storeId ?? null,
        accountType: params.accountType,
        currency: "INR",
        balancePaise: 0,
      },
    });
  }

  // Row-level lock inside transaction for balance integrity
  const lockedRows = await tx.$queryRaw<{ id: string; balancePaise: number }[]>`
    SELECT "id", "balancePaise" FROM "LedgerAccount" WHERE "id" = ${account.id} FOR UPDATE
  `;
  const currentBalance = lockedRows[0]?.balancePaise ?? account.balancePaise;
  const delta = params.direction === "CREDIT" ? params.amountPaise : -params.amountPaise;
  const nextBalance = currentBalance + delta;

  if (nextBalance < 0 && !["REFUNDS_CONTRA"].includes(params.accountType)) {
    throw new Error(`Insufficient balance in ${params.accountType}`);
  }

  await tx.ledgerAccount.update({
    where: { id: account.id },
    data: { balancePaise: nextBalance },
  });

  return tx.ledgerEntry.create({
    data: {
      transactionGroupId: params.transactionGroupId,
      ledgerAccountId: account.id,
      direction: params.direction,
      amountPaise: params.amountPaise,
      balanceAfterPaise: nextBalance,
      referenceType: params.referenceType,
      referenceId: params.referenceId,
      idempotencyKey: params.idempotencyKey,
      description: params.description,
    },
  });
}

export async function settlePaidOrderInLedger(params: {
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature?: string | null;
  paymentMethod?: string | null;
  gatewayFeePaise?: number;
}) {
  const settings = await prisma.platformSettings.findUnique({ where: { id: "singleton" } });
  const holdDays = settings?.affiliateHoldDays ?? 7;
  const attributionDays = settings?.affiliateAttributionDays ?? 30;

  const outcome = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: params.orderId },
      include: {
        store: true,
        buyer: { select: { id: true, name: true, email: true } },
        items: {
          include: {
            product: {
              include: {
                files: { where: { isPreview: false }, take: 1 },
              },
            },
          },
        },
        affiliate: { select: { id: true, userId: true } },
      },
    });

    if (!order) throw new Error("Order not found");
    if (order.status === "PAID") {
      return { alreadySettled: true, order };
    }
    if (order.status === "REFUNDED") {
      return { alreadySettled: true, order };
    }

    const now = new Date();
    const txGroupId = crypto.randomUUID();

    await tx.order.update({
      where: { id: order.id },
      data: { status: "PAID", paidAt: now },
    });

    await tx.payment.updateMany({
      where: { orderId: order.id, razorpayOrderId: params.razorpayOrderId },
      data: {
        razorpayPaymentId: params.razorpayPaymentId,
        razorpaySignature: params.razorpaySignature ?? undefined,
        method: params.paymentMethod ?? undefined,
        gatewayFeePaise: params.gatewayFeePaise ?? 0,
        status: "CAPTURED",
        reconciledAt: now,
      },
    });

    // Coupon redemption
    if (order.couponId) {
      const existingRedeem = await tx.couponRedemption.findUnique({
        where: { orderId: order.id },
      });
      if (!existingRedeem) {
        await tx.couponRedemption.create({
          data: { couponId: order.couponId, orderId: order.id, userId: order.buyerId },
        });
        await tx.coupon.update({
          where: { id: order.couponId },
          data: { usedCount: { increment: 1 } },
        });
      }
    }

    // Store customer upsert
    await tx.customer.upsert({
      where: { storeId_userId: { storeId: order.storeId, userId: order.buyerId } },
      update: {
        lastOrderAt: now,
        ordersCount: { increment: 1 },
        totalSpentPaise: { increment: order.totalPaise },
      },
      create: {
        storeId: order.storeId,
        userId: order.buyerId,
        firstOrderAt: now,
        lastOrderAt: now,
        ordersCount: 1,
        totalSpentPaise: order.totalPaise,
      },
    });

    // Entitlements, product counters, and ledger credits per item
    let totalSellerCredit = 0;
    let totalPlatformCredit = 0;
    let totalAffiliateCredit = 0;

    for (const item of order.items) {
      await tx.product.update({
        where: { id: item.productId },
        data: { salesCount: { increment: 1 } },
      });

      const maxDl = item.product.files[0]?.maxDownloads ?? 5;
      await tx.download.upsert({
        where: { orderItemId: item.id },
        update: {},
        create: {
          userId: order.buyerId,
          orderId: order.id,
          orderItemId: item.id,
          productId: item.productId,
          maxDownloads: maxDl,
        },
      });

      totalSellerCredit += item.sellerPayablePaise;
      totalPlatformCredit += item.platformFeePaise;
      totalAffiliateCredit += item.affiliateCommissionPaise;
    }

    // Ledger Postings (strict idempotency keys per order)
    await postLedgerDelta(tx, {
      transactionGroupId: txGroupId,
      ownerUserId: order.store.ownerId,
      storeId: order.storeId,
      accountType: "SELLER_PENDING",
      direction: "CREDIT",
      amountPaise: totalSellerCredit,
      referenceType: "ORDER_PAYMENT",
      referenceId: order.id,
      idempotencyKey: `order:${order.id}:seller_pending`,
      description: `Sale proceeds for ${order.orderNumber} (pending hold)`,
    });

    await postLedgerDelta(tx, {
      transactionGroupId: txGroupId,
      ownerUserId: null,
      accountType: "PLATFORM_REVENUE",
      direction: "CREDIT",
      amountPaise: totalPlatformCredit,
      referenceType: "ORDER_PAYMENT",
      referenceId: order.id,
      idempotencyKey: `order:${order.id}:platform_fee`,
      description: `Platform fee for ${order.orderNumber}`,
    });

    await postLedgerDelta(tx, {
      transactionGroupId: txGroupId,
      ownerUserId: null,
      accountType: "TAX_RESERVE",
      direction: "CREDIT",
      amountPaise: order.taxPaise,
      referenceType: "ORDER_PAYMENT",
      referenceId: order.id,
      idempotencyKey: `order:${order.id}:tax`,
      description: `GST reserve for ${order.orderNumber}`,
    });

    if (order.affiliateId && order.affiliate && totalAffiliateCredit > 0) {
      const latestClick = await tx.affiliateClick.findFirst({
        where: { affiliateId: order.affiliateId },
        orderBy: { createdAt: "desc" },
      });

      const conversion = await tx.affiliateConversion.upsert({
        where: { orderId: order.id },
        update: {},
        create: {
          affiliateId: order.affiliateId,
          orderId: order.id,
          clickId: latestClick?.id ?? null,
          attributionWindowDays: attributionDays,
          attributionRule: "LAST_ELIGIBLE_CLICK",
        },
      });

      const clearsAt = new Date(now.getTime() + holdDays * 24 * 60 * 60 * 1000);
      for (const item of order.items) {
        if (item.affiliateCommissionPaise > 0) {
          await tx.commission.upsert({
            where: { orderItemId: item.id },
            update: {},
            create: {
              affiliateId: order.affiliateId,
              conversionId: conversion.id,
              orderItemId: item.id,
              orderId: order.id,
              grossBasePaise: item.netAmountPaise,
              commissionBps: item.product.affiliateCommissionBps,
              amountPaise: item.affiliateCommissionPaise,
              status: "PENDING",
              clearsAt,
            },
          });
        }
      }

      await postLedgerDelta(tx, {
        transactionGroupId: txGroupId,
        ownerUserId: order.affiliate.userId,
        accountType: "AFFILIATE_PENDING",
        direction: "CREDIT",
        amountPaise: totalAffiliateCredit,
        referenceType: "AFFILIATE_COMMISSION",
        referenceId: order.id,
        idempotencyKey: `order:${order.id}:affiliate_pending`,
        description: `Pending commission for ${order.orderNumber}`,
      });

      await tx.notification.create({
        data: {
          userId: order.affiliate.userId,
          type: "AFFILIATE_CONVERSION",
          title: "New affiliate conversion recorded",
          body: `Order ${order.orderNumber} generated ₹${(totalAffiliateCredit / 100).toFixed(2)} pending commission.`,
          actionUrl: "/affiliate/dashboard",
        },
      });
    }

    await tx.notification.create({
      data: {
        userId: order.buyerId,
        type: "PAYMENT_SUCCESS",
        title: `Order ${order.orderNumber} confirmed`,
        body: "Your digital purchase is unlocked and ready in My Downloads.",
        actionUrl: "/account/downloads",
      },
    });

    await tx.notification.create({
      data: {
        userId: order.store.ownerId,
        type: "NEW_SALE",
        title: `New sale: ${order.orderNumber}`,
        body: `You earned ₹${(totalSellerCredit / 100).toFixed(2)} (pending clearance).`,
        actionUrl: "/seller/orders",
      },
    });

    return { alreadySettled: false, order };
  });

  if (!outcome.alreadySettled) {
    await sendTransactionalEmail({
      to: outcome.order.buyerEmail,
      subject: `Vaultora Receipt — ${outcome.order.orderNumber}`,
      text: `Thank you for your purchase (${outcome.order.orderNumber}) totaling ₹${(outcome.order.totalPaise / 100).toFixed(2)}. Access your downloads anytime in My Downloads.`,
    });
  }

  return outcome;
}

export async function reverseRefundedOrderInLedger(params: {
  orderId: string;
  razorpayRefundId?: string | null;
  reason: string;
}) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: params.orderId },
      include: {
        store: true,
        items: true,
        affiliate: { select: { id: true, userId: true } },
      },
    });

    if (!order) throw new Error("Order not found");
    if (order.status === "REFUNDED") {
      return { alreadyRefunded: true, order };
    }

    const now = new Date();
    const txGroupId = crypto.randomUUID();

    await tx.order.update({
      where: { id: order.id },
      data: { status: "REFUNDED", refundedAt: now },
    });

    await tx.payment.updateMany({
      where: { orderId: order.id },
      data: { status: "REFUNDED" },
    });

    await tx.download.updateMany({
      where: { orderId: order.id, revokedAt: null },
      data: { revokedAt: now },
    });

    const sellerTotal = order.items.reduce((s, i) => s + i.sellerPayablePaise, 0);
    const platformTotal = order.items.reduce((s, i) => s + i.platformFeePaise, 0);
    const affiliateTotal = order.items.reduce((s, i) => s + i.affiliateCommissionPaise, 0);

    // Reverse Seller balance (Pending first, then Available if cleared)
    const pendingAcc = await tx.ledgerAccount.findFirst({
      where: { ownerUserId: order.store.ownerId, accountType: "SELLER_PENDING" },
    });
    const takePending = Math.min(pendingAcc?.balancePaise ?? 0, sellerTotal);
    const takeAvailable = sellerTotal - takePending;

    if (takePending > 0) {
      await postLedgerDelta(tx, {
        transactionGroupId: txGroupId,
        ownerUserId: order.store.ownerId,
        storeId: order.storeId,
        accountType: "SELLER_PENDING",
        direction: "DEBIT",
        amountPaise: takePending,
        referenceType: "REFUND_REVERSAL",
        referenceId: order.id,
        idempotencyKey: `refund:${order.id}:seller_pending`,
        description: `Refund reversal (${order.orderNumber}): ${params.reason}`,
      });
    }
    if (takeAvailable > 0) {
      await postLedgerDelta(tx, {
        transactionGroupId: txGroupId,
        ownerUserId: order.store.ownerId,
        storeId: order.storeId,
        accountType: "SELLER_AVAILABLE",
        direction: "DEBIT",
        amountPaise: takeAvailable,
        referenceType: "REFUND_REVERSAL",
        referenceId: order.id,
        idempotencyKey: `refund:${order.id}:seller_avail`,
        description: `Refund reversal from cleared balance (${order.orderNumber})`,
      });
    }

    if (platformTotal > 0) {
      await postLedgerDelta(tx, {
        transactionGroupId: txGroupId,
        ownerUserId: null,
        accountType: "PLATFORM_REVENUE",
        direction: "DEBIT",
        amountPaise: platformTotal,
        referenceType: "REFUND_REVERSAL",
        referenceId: order.id,
        idempotencyKey: `refund:${order.id}:platform`,
        description: `Platform fee refund reversal (${order.orderNumber})`,
      });
    }

    if (order.taxPaise > 0) {
      await postLedgerDelta(tx, {
        transactionGroupId: txGroupId,
        ownerUserId: null,
        accountType: "TAX_RESERVE",
        direction: "DEBIT",
        amountPaise: order.taxPaise,
        referenceType: "REFUND_REVERSAL",
        referenceId: order.id,
        idempotencyKey: `refund:${order.id}:tax`,
        description: `GST reserve reversal (${order.orderNumber})`,
      });
    }

    // Reverse Affiliate commission
    if (order.affiliateId && order.affiliate && affiliateTotal > 0) {
      await tx.commission.updateMany({
        where: { orderId: order.id, status: { not: "REVERSED" } },
        data: {
          status: "REVERSED",
          reversedAt: now,
          reversalReason: params.reason,
        },
      });

      const affPending = await tx.ledgerAccount.findFirst({
        where: { ownerUserId: order.affiliate.userId, accountType: "AFFILIATE_PENDING" },
      });
      const takeAffPend = Math.min(affPending?.balancePaise ?? 0, affiliateTotal);
      const takeAffAvail = affiliateTotal - takeAffPend;

      if (takeAffPend > 0) {
        await postLedgerDelta(tx, {
          transactionGroupId: txGroupId,
          ownerUserId: order.affiliate.userId,
          accountType: "AFFILIATE_PENDING",
          direction: "DEBIT",
          amountPaise: takeAffPend,
          referenceType: "REFUND_REVERSAL",
          referenceId: order.id,
          idempotencyKey: `refund:${order.id}:aff_pending`,
          description: `Commission reversed on refund (${order.orderNumber})`,
        });
      }
      if (takeAffAvail > 0) {
        await postLedgerDelta(tx, {
          transactionGroupId: txGroupId,
          ownerUserId: order.affiliate.userId,
          accountType: "AFFILIATE_AVAILABLE",
          direction: "DEBIT",
          amountPaise: takeAffAvail,
          referenceType: "REFUND_REVERSAL",
          referenceId: order.id,
          idempotencyKey: `refund:${order.id}:aff_avail`,
          description: `Cleared commission reversed on refund (${order.orderNumber})`,
        });
      }

      await tx.notification.create({
        data: {
          userId: order.affiliate.userId,
          type: "COMMISSION_REVERSED",
          title: `Commission reversed for ${order.orderNumber}`,
          body: `Order was refunded (${params.reason}). Pending/eligible commission has been reversed.`,
          actionUrl: "/affiliate/dashboard",
        },
      });
    }

    return { alreadyRefunded: false, order };
  });
}
