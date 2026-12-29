import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/prisma";
import { hashPassword } from "@/server/auth/crypto";
import {
  computeServerOrderPricing,
  reverseRefundedOrderInLedger,
  settlePaidOrderInLedger,
} from "@/server/ledger/engine";
import {
  adminDecideWithdrawal,
  clearMaturedCommissionsAndBalances,
  createWithdrawalRequest,
} from "@/server/ledger/withdrawals";

const createdUserIds: string[] = [];
const createdOrderIds: string[] = [];
let createdCategoryId: string | null = null;
let createdProductId: string | null = null;
let createdStoreId: string | null = null;
let createdCouponId: string | null = null;

describe("Marketplace End-to-End Business Logic & Financial Ledger", () => {
  afterAll(async () => {
    for (const orderId of createdOrderIds) {
      await prisma.ledgerEntry.deleteMany({
        where: { referenceId: orderId },
      });
    }
    if (createdCouponId) {
      await prisma.coupon.deleteMany({ where: { id: createdCouponId } });
    }
    if (createdUserIds.length > 0) {
      const accounts = await prisma.ledgerAccount.findMany({
        where: { ownerUserId: { in: createdUserIds } },
        select: { id: true },
      });
      if (accounts.length > 0) {
        await prisma.ledgerEntry.deleteMany({
          where: { ledgerAccountId: { in: accounts.map((a) => a.id) } },
        });
      }
      await prisma.payout.deleteMany({
        where: { withdrawal: { userId: { in: createdUserIds } } },
      });
      await prisma.withdrawal.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
    }
    for (const orderId of createdOrderIds) {
      await prisma.order.deleteMany({ where: { id: orderId } });
    }
    if (createdProductId) {
      await prisma.product.deleteMany({ where: { id: createdProductId } });
    }
    if (createdStoreId) {
      await prisma.store.deleteMany({ where: { id: createdStoreId } });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    if (createdCategoryId) {
      await prisma.productCategory.deleteMany({ where: { id: createdCategoryId } });
    }
  });

  it("enforces unified account lifecycle, pricing, idempotent ledger, affiliate commission, withdrawal, and refund reversal", async () => {
    const suffix = Date.now().toString(36);
    const pwHash = await hashPassword("VaultoraTest#123");

    const cat = await prisma.productCategory.create({
      data: { name: `TestCat-${suffix}`, slug: `testcat-${suffix}` },
    });
    createdCategoryId = cat.id;

    // 1. Create Buyer-turned-Seller, Buyer 2, Affiliate, and Admin
    const sellerUser = await prisma.user.create({
      data: {
        name: "Seller One",
        email: `seller-${suffix}@test.local`,
        passwordHash: pwHash,
        emailVerifiedAt: new Date(),
        roles: { create: [{ role: "BUYER" }, { role: "SELLER" }] },
      },
    });
    const buyerUser = await prisma.user.create({
      data: {
        name: "Buyer Two",
        email: `buyer-${suffix}@test.local`,
        passwordHash: pwHash,
        emailVerifiedAt: new Date(),
        roles: { create: [{ role: "BUYER" }] },
      },
    });
    const affiliateUser = await prisma.user.create({
      data: {
        name: "Affiliate Three",
        email: `aff-${suffix}@test.local`,
        passwordHash: pwHash,
        emailVerifiedAt: new Date(),
        roles: { create: [{ role: "BUYER" }, { role: "AFFILIATE" }] },
      },
    });
    const adminUser = await prisma.user.create({
      data: {
        name: "Admin Four",
        email: `admin-${suffix}@test.local`,
        passwordHash: pwHash,
        emailVerifiedAt: new Date(),
        roles: { create: [{ role: "BUYER" }, { role: "SUPER_ADMIN" }] },
      },
    });
    createdUserIds.push(sellerUser.id, buyerUser.id, affiliateUser.id, adminUser.id);

    const store = await prisma.store.create({
      data: {
        ownerId: sellerUser.id,
        name: `Test Store ${suffix}`,
        slug: `test-store-${suffix}`,
        description: "Test digital store description with sufficient detail.",
        categoryId: cat.id,
        contactEmail: sellerUser.email,
        status: "ACTIVE",
        agreementAcceptedAt: new Date(),
      },
    });
    createdStoreId = store.id;

    const product = await prisma.product.create({
      data: {
        storeId: store.id,
        categoryId: cat.id,
        title: "Test Ledger Product",
        slug: `test-ledger-product-${suffix}`,
        summary: "Test summary for ledger calculation verification.",
        description: "Detailed description for integration verification of ledger and commissions.",
        productType: "PDF",
        pricePaise: 100000, // ₹1,000
        status: "PUBLISHED",
        affiliateEnabled: true,
        affiliateCommissionBps: 3000, // 30%
      },
    });
    createdProductId = product.id;

    const affiliate = await prisma.affiliate.create({
      data: {
        userId: affiliateUser.id,
        affiliateCode: `aff-${suffix}`,
        status: "ACTIVE",
        agreementAcceptedAt: new Date(),
        products: {
          create: {
            productId: product.id,
            trackingCode: `trk-${suffix}`,
            status: "ACTIVE",
          },
        },
      },
    });

    const coupon = await prisma.coupon.create({
      data: {
        storeId: store.id,
        productId: product.id,
        code: `TEST20-${suffix}`.toUpperCase(),
        discountType: "PERCENTAGE",
        discountValue: 1000, // 10%
        firstTimeCustomerOnly: true,
      },
    });
    createdCouponId = coupon.id;

    // 2. Self-referral must be stripped when affiliate buys via own link
    const selfReferralQuote = await computeServerOrderPricing({
      productId: product.id,
      buyerId: affiliateUser.id,
      attributedAffiliateId: affiliate.id,
    });
    expect(selfReferralQuote.pricing?.affiliateId).toBeNull();
    expect(selfReferralQuote.pricing?.affiliateCommissionPaise).toBe(0);

    // 3. Legitimate buyer with coupon + affiliate
    const quote = await computeServerOrderPricing({
      productId: product.id,
      buyerId: buyerUser.id,
      couponCode: coupon.code,
      attributedAffiliateId: affiliate.id,
    });
    expect(quote.pricing).toBeDefined();
    expect(quote.pricing!.basePricePaise).toBe(100000);
    expect(quote.pricing!.discountPaise).toBe(10000); // 10% of 1000 = 100
    expect(quote.pricing!.netSubtotalPaise).toBe(90000); // ₹900
    expect(quote.pricing!.affiliateCommissionPaise).toBe(27000); // 30% of ₹900 = ₹270

    const p = quote.pricing!;
    const order = await prisma.order.create({
      data: {
        orderNumber: `ORD-TEST-${suffix}`,
        buyerId: buyerUser.id,
        storeId: store.id,
        buyerEmail: buyerUser.email,
        subtotalPaise: p.basePricePaise,
        discountPaise: p.discountPaise,
        taxPaise: p.taxPaise,
        totalPaise: p.totalPaise,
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
        payments: {
          create: {
            razorpayOrderId: `order_rzp_${suffix}`,
            amountPaise: p.totalPaise,
            status: "CREATED",
          },
        },
      },
    });
    createdOrderIds.push(order.id);

    // 4. Settle order TWICE -> verify idempotency (no duplicate ledger entries!)
    const first = await settlePaidOrderInLedger({
      orderId: order.id,
      razorpayOrderId: `order_rzp_${suffix}`,
      razorpayPaymentId: `pay_rzp_${suffix}`,
    });
    expect(first.alreadySettled).toBe(false);

    const second = await settlePaidOrderInLedger({
      orderId: order.id,
      razorpayOrderId: `order_rzp_${suffix}`,
      razorpayPaymentId: `pay_rzp_${suffix}`,
    });
    expect(second.alreadySettled).toBe(true);

    const dl = await prisma.download.findFirst({
      where: { orderId: order.id, userId: buyerUser.id },
    });
    expect(dl).not.toBeNull();
    expect(dl?.revokedAt).toBeNull();

    const sellerPending = await prisma.ledgerAccount.findFirst({
      where: { ownerUserId: sellerUser.id, accountType: "SELLER_PENDING" },
    });
    expect(sellerPending?.balancePaise).toBe(p.sellerPayablePaise);

    // 5. Simulate matured order + clear balances + withdrawal + duplicate withdrawal guard
    await prisma.order.update({
      where: { id: order.id },
      data: { paidAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000) },
    });
    await prisma.commission.updateMany({
      where: { orderId: order.id },
      data: { clearsAt: new Date(Date.now() - 1000) },
    });
    await clearMaturedCommissionsAndBalances(new Date());

    const sellerAvail = await prisma.ledgerAccount.findFirst({
      where: { ownerUserId: sellerUser.id, accountType: "SELLER_AVAILABLE" },
    });
    expect(sellerAvail?.balancePaise).toBe(p.sellerPayablePaise);

    // Withdrawal above available balance fails
    await expect(
      createWithdrawalRequest({
        userId: sellerUser.id,
        scope: "SELLER",
        amountPaise: p.sellerPayablePaise + 50000,
        payoutMethod: "UPI",
        payoutDestination: "seller@okaxis",
        idempotencyKey: `wd_over_${suffix}`,
      })
    ).rejects.toThrow();

    // Valid withdrawal + duplicate idempotency key returns same record
    const wd1 = await createWithdrawalRequest({
      userId: sellerUser.id,
      scope: "SELLER",
      amountPaise: 50000,
      payoutMethod: "UPI",
      payoutDestination: "seller@okaxis",
      idempotencyKey: `wd_ok_${suffix}`,
    });
    const wd2 = await createWithdrawalRequest({
      userId: sellerUser.id,
      scope: "SELLER",
      amountPaise: 50000,
      payoutMethod: "UPI",
      payoutDestination: "seller@okaxis",
      idempotencyKey: `wd_ok_${suffix}`,
    });
    expect(wd1.id).toBe(wd2.id);

    // Admin payout requires verified externalReference
    await expect(
      adminDecideWithdrawal({
        withdrawalId: wd1.id,
        adminUserId: adminUser.id,
        action: "APPROVE_AND_PAY",
        externalReference: "",
      })
    ).rejects.toThrow();

    const paidWd = await adminDecideWithdrawal({
      withdrawalId: wd1.id,
      adminUserId: adminUser.id,
      action: "APPROVE_AND_PAY",
      externalReference: `UTR-${suffix}`,
    });
    expect(paidWd.status).toBe("PAID");

    // 6. Second order refunded -> download revoked + affiliate commission reversed
    const order2 = await prisma.order.create({
      data: {
        orderNumber: `ORD-REF-${suffix}`,
        buyerId: buyerUser.id,
        storeId: store.id,
        buyerEmail: buyerUser.email,
        subtotalPaise: 100000,
        discountPaise: 0,
        taxPaise: 18000,
        totalPaise: 118000,
        affiliateId: affiliate.id,
        status: "PENDING",
        items: {
          create: {
            productId: product.id,
            productTitleSnapshot: product.title,
            unitPricePaise: 100000,
            discountPaise: 0,
            taxPaise: 18000,
            netAmountPaise: 100000,
            platformFeePaise: 5000,
            sellerPayablePaise: 65000,
            affiliateCommissionPaise: 30000,
          },
        },
        payments: {
          create: {
            razorpayOrderId: `order_ref_${suffix}`,
            amountPaise: 118000,
            status: "CREATED",
          },
        },
      },
    });
    createdOrderIds.push(order2.id);

    await settlePaidOrderInLedger({
      orderId: order2.id,
      razorpayOrderId: `order_ref_${suffix}`,
      razorpayPaymentId: `pay_ref_${suffix}`,
    });
    await reverseRefundedOrderInLedger({
      orderId: order2.id,
      reason: "Customer refund verified",
    });

    const revokedDl = await prisma.download.findFirst({ where: { orderId: order2.id } });
    expect(revokedDl?.revokedAt).not.toBeNull();
    const reversedComm = await prisma.commission.findFirst({ where: { orderId: order2.id } });
    expect(reversedComm?.status).toBe("REVERSED");
  });
});
