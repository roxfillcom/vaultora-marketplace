import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireRole } from "@/server/rbac/guards";

const couponSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(3)
    .max(24)
    .regex(/^[A-Z0-9_-]+$/, "Coupon code must be alphanumeric"),
  discountType: z.enum(["PERCENTAGE", "FIXED"]),
  discountValue: z.number().int().positive(),
  productId: z.string().optional().nullable(),
  minPurchasePaise: z.number().int().min(0).optional().default(0),
  usageLimit: z.number().int().positive().optional().nullable(),
  firstTimeCustomerOnly: z.boolean().optional().default(false),
  expiresAt: z.string().optional().nullable(),
});

export async function GET() {
  const auth = await requireRole(["SELLER"]);
  if (auth.error) return auth.error;
  if (!auth.user.store) return NextResponse.json({ coupons: [] });

  const coupons = await prisma.coupon.findMany({
    where: { storeId: auth.user.store.id },
    include: { product: { select: { id: true, title: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ coupons });
}

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireRole(["SELLER"]);
  if (auth.error) return auth.error;
  if (!auth.user.store) return NextResponse.json({ error: "Store required" }, { status: 404 });

  const body = await request.json().catch(() => null);
  const parsed = couponSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues.map((i) => i.message).join("; ") }, { status: 400 });
  }

  const data = parsed.data;
  if (data.discountType === "PERCENTAGE" && data.discountValue > 9000) {
    return NextResponse.json({ error: "Maximum percentage discount is 90% (9000 bps)" }, { status: 400 });
  }

  if (data.productId) {
    const prod = await prisma.product.findFirst({
      where: { id: data.productId, storeId: auth.user.store.id },
    });
    if (!prod) {
      return NextResponse.json({ error: "Selected product does not belong to your store" }, { status: 403 });
    }
  }

  const existing = await prisma.coupon.findUnique({ where: { code: data.code } });
  if (existing) {
    return NextResponse.json({ error: "Coupon code already exists" }, { status: 409 });
  }

  const coupon = await prisma.coupon.create({
    data: {
      storeId: auth.user.store.id,
      productId: data.productId || null,
      code: data.code,
      discountType: data.discountType,
      discountValue: data.discountValue,
      minPurchasePaise: data.minPurchasePaise,
      usageLimit: data.usageLimit || null,
      firstTimeCustomerOnly: data.firstTimeCustomerOnly,
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
      isActive: true,
    },
  });

  return NextResponse.json({ coupon }, { status: 201 });
}

export async function PATCH(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireRole(["SELLER"]);
  if (auth.error) return auth.error;
  if (!auth.user.store) return NextResponse.json({ error: "Store required" }, { status: 404 });

  const body = await request.json().catch(() => null);
  const parsed = z
    .object({ id: z.string(), isActive: z.boolean() })
    .safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const coupon = await prisma.coupon.findFirst({
    where: { id: parsed.data.id, storeId: auth.user.store.id },
  });
  if (!coupon) {
    return NextResponse.json({ error: "Coupon not found" }, { status: 404 });
  }

  const updated = await prisma.coupon.update({
    where: { id: coupon.id },
    data: { isActive: parsed.data.isActive },
  });

  return NextResponse.json({ coupon: updated });
}
