import { NextResponse } from "next/server";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireRole } from "@/server/rbac/guards";
import { formatZodError, productUpsertSchema } from "@/lib/validation";
import { slugify } from "@/lib/format";

export async function GET() {
  const auth = await requireRole(["SELLER"]);
  if (auth.error) return auth.error;

  const store = await prisma.store.findUnique({ where: { ownerId: auth.user.id } });
  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 });
  }

  const products = await prisma.product.findMany({
    where: { storeId: store.id, deletedAt: null },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      images: { orderBy: { sortOrder: "asc" } },
      files: {
        select: {
          id: true,
          originalFilename: true,
          detectedExtension: true,
          fileSizeBytes: true,
          isPreview: true,
          maxDownloads: true,
          scanStatus: true,
          createdAt: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ products });
}

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireRole(["SELLER"]);
  if (auth.error) return auth.error;

  const store = await prisma.store.findUnique({
    where: { ownerId: auth.user.id },
    include: { subscription: { include: { plan: true } } },
  });
  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 });
  }
  if (store.status === "SUSPENDED") {
    return NextResponse.json({ error: "Store is suspended" }, { status: 403 });
  }

  const existingCount = await prisma.product.count({
    where: { storeId: store.id, deletedAt: null },
  });
  const maxProducts = store.subscription?.plan.maxProducts ?? 10;
  if (existingCount >= maxProducts) {
    return NextResponse.json(
      { error: `Plan limit reached (${maxProducts} products). Upgrade plan to add more.` },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = productUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }

  const data = parsed.data;
  if (data.discountPricePaise && data.discountPricePaise >= data.pricePaise && !data.isFree) {
    return NextResponse.json(
      { error: "Discount price must be lower than regular price" },
      { status: 400 }
    );
  }

  let slug = data.slug || slugify(data.title);
  if (!slug || slug.length < 3) slug = `product-${Date.now()}`;
  const slugConflict = await prisma.product.findUnique({ where: { slug } });
  if (slugConflict) {
    slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
  }

  const settings = await prisma.platformSettings.findUnique({ where: { id: "singleton" } });
  let status: "DRAFT" | "PENDING_REVIEW" | "PUBLISHED" | "UNPUBLISHED" = data.status ?? "DRAFT";
  if (status === "PUBLISHED" && settings?.requireProductApproval) {
    status = "PENDING_REVIEW";
  }

  const product = await prisma.product.create({
    data: {
      storeId: store.id,
      categoryId: data.categoryId,
      title: data.title,
      slug,
      summary: data.summary,
      description: data.description,
      productType: data.productType,
      isFree: Boolean(data.isFree),
      pricePaise: data.isFree ? 0 : data.pricePaise,
      discountPricePaise: data.isFree ? null : (data.discountPricePaise ?? null),
      licenseInfo: data.licenseInfo || undefined,
      refundPolicy: data.refundPolicy || undefined,
      featuresList: data.featuresList ?? [],
      offeringDetails: data.offeringDetails ?? {},
      previewUrl: data.previewUrl || null,
      previewNote: data.previewNote ?? null,
      status,
      affiliateEnabled: data.isFree ? false : (data.affiliateEnabled ?? true),
      affiliateCommissionBps: data.affiliateCommissionBps ?? 2500,
      affiliateAutoApprove: data.affiliateAutoApprove ?? true,
      images: {
        create: {
          storageKey: data.coverImageUrl || "/images/product-ui-kit.jpg",
          altText: data.title,
          isCover: true,
          sortOrder: 0,
        },
      },
    },
    include: { images: true, files: true, category: true },
  });

  return NextResponse.json({ product }, { status: 201 });
}
