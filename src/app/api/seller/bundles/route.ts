import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireRole } from "@/server/rbac/guards";
import { slugify } from "@/lib/format";

const bundleSchema = z.object({
  title: z.string().trim().min(4).max(120),
  description: z.string().trim().min(10).max(1000),
  bundlePricePaise: z.number().int().min(1000).max(100000000),
  productIds: z.array(z.string().min(1)).min(2, "Select at least 2 products for a bundle").max(10),
});

export async function GET() {
  const auth = await requireRole(["SELLER"]);
  if (auth.error) return auth.error;
  if (!auth.user.store) return NextResponse.json({ bundles: [] });

  const bundles = await prisma.productBundle.findMany({
    where: { storeId: auth.user.store.id },
    include: {
      items: {
        include: { product: { select: { id: true, title: true, pricePaise: true } } },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ bundles });
}

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireRole(["SELLER"]);
  if (auth.error) return auth.error;
  if (!auth.user.store) return NextResponse.json({ error: "Store required" }, { status: 404 });

  const store = await prisma.store.findUnique({
    where: { id: auth.user.store.id },
    include: { subscription: { include: { plan: true } } },
  });

  const body = await request.json().catch(() => null);
  const parsed = bundleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join("; ") },
      { status: 400 }
    );
  }

  // Verify every product belongs to this seller's store
  const ownedProducts = await prisma.product.findMany({
    where: {
      id: { in: parsed.data.productIds },
      storeId: store!.id,
      deletedAt: null,
    },
    select: { id: true },
  });
  if (ownedProducts.length !== parsed.data.productIds.length) {
    return NextResponse.json(
      { error: "All bundled products must belong to your own store" },
      { status: 403 }
    );
  }

  let slug = slugify(parsed.data.title);
  const exists = await prisma.productBundle.findUnique({ where: { slug } });
  if (exists) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;

  const bundle = await prisma.productBundle.create({
    data: {
      storeId: store!.id,
      title: parsed.data.title,
      slug,
      description: parsed.data.description,
      bundlePricePaise: parsed.data.bundlePricePaise,
      isActive: true,
      items: {
        create: ownedProducts.map((p) => ({ productId: p.id })),
      },
    },
    include: {
      items: {
        include: { product: { select: { id: true, title: true, pricePaise: true } } },
      },
    },
  });

  return NextResponse.json({ bundle }, { status: 201 });
}
