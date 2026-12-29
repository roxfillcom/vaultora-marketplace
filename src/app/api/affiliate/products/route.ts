import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireRole } from "@/server/rbac/guards";

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireRole(["AFFILIATE"]);
  if (auth.error) return auth.error;
  if (!auth.user.affiliate || auth.user.affiliate.status !== "ACTIVE") {
    return NextResponse.json({ error: "Active affiliate profile required" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = z
    .object({ productId: z.string().min(1), pitch: z.string().max(400).optional() })
    .safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid product request" }, { status: 400 });
  }

  const product = await prisma.product.findFirst({
    where: { id: parsed.data.productId, status: "PUBLISHED", deletedAt: null },
    include: { store: { select: { id: true, ownerId: true } } },
  });

  if (!product || !product.affiliateEnabled) {
    return NextResponse.json(
      { error: "This product is not open for affiliate promotion" },
      { status: 400 }
    );
  }

  if (product.store.ownerId === auth.user.id) {
    return NextResponse.json(
      { error: "You cannot enroll as an affiliate for your own store's product" },
      { status: 400 }
    );
  }

  if (product.affiliateAutoApprove) {
    const trackingCode = `${auth.user.affiliate.affiliateCode}-${product.slug.slice(0, 12)}`;
    const link = await prisma.affiliateProduct.upsert({
      where: {
        affiliateId_productId: {
          affiliateId: auth.user.affiliate.id,
          productId: product.id,
        },
      },
      update: { status: "ACTIVE" },
      create: {
        affiliateId: auth.user.affiliate.id,
        productId: product.id,
        trackingCode,
        status: "ACTIVE",
      },
    });
    return NextResponse.json({ status: "ENROLLED", link }, { status: 201 });
  }

  const app = await prisma.affiliateApplication.upsert({
    where: {
      affiliateId_productId: {
        affiliateId: auth.user.affiliate.id,
        productId: product.id,
      },
    },
    update: { pitch: parsed.data.pitch || null, status: "PENDING" },
    create: {
      affiliateId: auth.user.affiliate.id,
      storeId: product.storeId,
      productId: product.id,
      pitch: parsed.data.pitch || null,
      status: "PENDING",
    },
  });

  return NextResponse.json({ status: "APPLIED", application: app }, { status: 201 });
}

export async function DELETE(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireRole(["AFFILIATE"]);
  if (auth.error) return auth.error;
  if (!auth.user.affiliate) return NextResponse.json({ error: "Not an affiliate" }, { status: 403 });

  const body = await request.json().catch(() => null);
  const parsed = z.object({ productId: z.string().min(1) }).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  await prisma.affiliateProduct.updateMany({
    where: {
      affiliateId: auth.user.affiliate.id,
      productId: parsed.data.productId,
    },
    data: { status: "LEFT" },
  });

  return NextResponse.json({ ok: true });
}
