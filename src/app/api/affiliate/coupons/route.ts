import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireRole } from "@/server/rbac/guards";

const schema = z.object({
  productId: z.string().min(1),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(4)
    .max(20)
    .regex(/^[A-Z0-9_-]+$/),
  discountPct: z.number().int().min(5).max(30),
});

export async function GET() {
  const auth = await requireRole(["AFFILIATE"]);
  if (auth.error) return auth.error;
  if (!auth.user.affiliate) return NextResponse.json({ coupons: [] });

  const coupons = await prisma.coupon.findMany({
    where: { affiliateId: auth.user.affiliate.id },
    include: { product: { select: { title: true, slug: true } } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ coupons });
}

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireRole(["AFFILIATE"]);
  if (auth.error) return auth.error;
  if (!auth.user.affiliate) return NextResponse.json({ error: "Affiliate required" }, { status: 403 });

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide an alphanumeric code (4-20 chars) and 5%-30% discount" },
      { status: 400 }
    );
  }

  const enrolled = await prisma.affiliateProduct.findUnique({
    where: {
      affiliateId_productId: {
        affiliateId: auth.user.affiliate.id,
        productId: parsed.data.productId,
      },
    },
    include: { product: { select: { storeId: true, affiliateCommissionBps: true } } },
  });

  if (!enrolled || enrolled.status !== "ACTIVE") {
    return NextResponse.json(
      { error: "Join this product's affiliate program first" },
      { status: 403 }
    );
  }

  // Cap affiliate discount at half their commission rate so sellers remain protected
  const maxAllowedPct = Math.max(5, Math.floor(enrolled.product.affiliateCommissionBps / 200));
  if (parsed.data.discountPct > maxAllowedPct) {
    return NextResponse.json(
      { error: `Maximum promo discount for this product is ${maxAllowedPct}%` },
      { status: 400 }
    );
  }

  const exists = await prisma.coupon.findUnique({ where: { code: parsed.data.code } });
  if (exists) {
    return NextResponse.json({ error: "Coupon code is already taken" }, { status: 409 });
  }

  const coupon = await prisma.coupon.create({
    data: {
      storeId: enrolled.product.storeId,
      productId: parsed.data.productId,
      affiliateId: auth.user.affiliate.id,
      code: parsed.data.code,
      discountType: "PERCENTAGE",
      discountValue: parsed.data.discountPct * 100,
      isActive: true,
    },
  });

  return NextResponse.json({ coupon }, { status: 201 });
}
