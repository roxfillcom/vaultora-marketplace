import { NextResponse } from "next/server";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireRole } from "@/server/rbac/guards";
import { formatZodError, productPatchSchema } from "@/lib/validation";

async function findOwnedProduct(productId: string, userId: string) {
  const product = await prisma.product.findFirst({
    where: { id: productId, deletedAt: null },
    include: {
      store: { select: { id: true, ownerId: true } },
      images: true,
      files: true,
    },
  });
  if (!product) return { error: NextResponse.json({ error: "Product not found" }, { status: 404 }) };
  if (product.store.ownerId !== userId) {
    return { error: NextResponse.json({ error: "Forbidden: cross-seller access blocked" }, { status: 403 }) };
  }
  return { product };
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["SELLER"]);
  if (auth.error) return auth.error;
  const { id } = await context.params;
  const res = await findOwnedProduct(id, auth.user.id);
  if (res.error) return res.error;
  return NextResponse.json({ product: res.product });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireRole(["SELLER"]);
  if (auth.error) return auth.error;
  const { id } = await context.params;

  const res = await findOwnedProduct(id, auth.user.id);
  if (res.error) return res.error;

  const body = await request.json().catch(() => null);
  const parsed = productPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }

  const data = parsed.data;
  const nextPrice = data.pricePaise ?? res.product.pricePaise;
  const nextDiscount =
    data.discountPricePaise !== undefined
      ? data.discountPricePaise
      : res.product.discountPricePaise;

  if (nextDiscount && nextDiscount >= nextPrice && !data.isFree) {
    return NextResponse.json(
      { error: "Discount price must be lower than regular price" },
      { status: 400 }
    );
  }

  const settings = await prisma.platformSettings.findUnique({ where: { id: "singleton" } });
  let status = data.status ?? res.product.status;
  if (res.product.status === "SUSPENDED") {
    return NextResponse.json({ error: "Suspended product cannot be modified by seller" }, { status: 403 });
  }
  if (status === "PUBLISHED" && settings?.requireProductApproval && res.product.status !== "PUBLISHED") {
    status = "PENDING_REVIEW";
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (data.coverImageUrl) {
      await tx.productImage.deleteMany({ where: { productId: id, isCover: true } });
      await tx.productImage.create({
        data: {
          productId: id,
          storageKey: data.coverImageUrl,
          altText: data.title ?? res.product.title,
          isCover: true,
          sortOrder: 0,
        },
      });
    }

    return tx.product.update({
      where: { id },
      data: {
        ...(data.title ? { title: data.title } : {}),
        ...(data.summary ? { summary: data.summary } : {}),
        ...(data.description ? { description: data.description } : {}),
        ...(data.categoryId ? { categoryId: data.categoryId } : {}),
        ...(data.productType ? { productType: data.productType } : {}),
        ...(data.isFree !== undefined ? { isFree: data.isFree } : {}),
        ...(data.pricePaise !== undefined ? { pricePaise: data.isFree ? 0 : data.pricePaise } : {}),
        ...(data.discountPricePaise !== undefined
          ? { discountPricePaise: data.isFree ? null : data.discountPricePaise }
          : {}),
        ...(data.licenseInfo ? { licenseInfo: data.licenseInfo } : {}),
        ...(data.refundPolicy ? { refundPolicy: data.refundPolicy } : {}),
        ...(data.featuresList ? { featuresList: data.featuresList } : {}),
        ...(data.offeringDetails ? { offeringDetails: data.offeringDetails } : {}),
        ...(data.previewUrl !== undefined ? { previewUrl: data.previewUrl || null } : {}),
        ...(data.previewNote !== undefined ? { previewNote: data.previewNote } : {}),
        ...(data.affiliateEnabled !== undefined
          ? { affiliateEnabled: data.affiliateEnabled }
          : {}),
        ...(data.affiliateCommissionBps !== undefined
          ? { affiliateCommissionBps: data.affiliateCommissionBps }
          : {}),
        ...(data.affiliateAutoApprove !== undefined
          ? { affiliateAutoApprove: data.affiliateAutoApprove }
          : {}),
        status,
      },
      include: { images: true, files: true, category: true },
    });
  });

  return NextResponse.json({ product: updated });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  // Duplicate product
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireRole(["SELLER"]);
  if (auth.error) return auth.error;
  const { id } = await context.params;

  const res = await findOwnedProduct(id, auth.user.id);
  if (res.error) return res.error;
  const src = res.product;

  const copySlug = `${src.slug}-copy-${Math.random().toString(36).slice(2, 6)}`;
  const duplicated = await prisma.product.create({
    data: {
      storeId: src.storeId,
      categoryId: src.categoryId,
      title: `${src.title} (Copy)`,
      slug: copySlug,
      summary: src.summary,
      description: src.description,
      productType: src.productType,
      pricePaise: src.pricePaise,
      discountPricePaise: src.discountPricePaise,
      licenseInfo: src.licenseInfo,
      refundPolicy: src.refundPolicy,
      featuresList: src.featuresList,
      previewNote: src.previewNote,
      status: "DRAFT",
      affiliateEnabled: src.affiliateEnabled,
      affiliateCommissionBps: src.affiliateCommissionBps,
      affiliateAutoApprove: src.affiliateAutoApprove,
      images: {
        create: src.images.map((img) => ({
          storageKey: img.storageKey,
          altText: img.altText,
          isCover: img.isCover,
          sortOrder: img.sortOrder,
        })),
      },
    },
    include: { images: true, files: true, category: true },
  });

  return NextResponse.json({ product: duplicated }, { status: 201 });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireRole(["SELLER"]);
  if (auth.error) return auth.error;
  const { id } = await context.params;

  const res = await findOwnedProduct(id, auth.user.id);
  if (res.error) return res.error;

  await prisma.product.update({
    where: { id },
    data: { deletedAt: new Date(), status: "UNPUBLISHED" },
  });

  return NextResponse.json({ ok: true });
}
