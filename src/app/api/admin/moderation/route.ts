import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireAdminMfa } from "@/server/rbac/guards";
import { logAdminAudit } from "@/server/audit/logger";
import { slugify } from "@/lib/format";

const storePatch = z.object({
  type: z.literal("STORE"),
  storeId: z.string(),
  status: z.enum(["ACTIVE", "SUSPENDED", "PENDING_REVIEW", "UNPUBLISHED"]).optional(),
  isFeatured: z.boolean().optional(),
  verifiedBadge: z.boolean().optional(),
  planCode: z.enum(["FREE", "PRO", "BUSINESS"]).optional(),
});

const productPatch = z.object({
  type: z.literal("PRODUCT"),
  productId: z.string(),
  status: z.enum(["PUBLISHED", "SUSPENDED", "PENDING_REVIEW", "UNPUBLISHED"]).optional(),
  isFeatured: z.boolean().optional(),
});

const reviewPatch = z.object({
  type: z.literal("REVIEW"),
  reviewId: z.string(),
  status: z.enum(["PUBLISHED", "HIDDEN", "FLAGGED"]),
});

const categoryCreate = z.object({
  type: z.literal("CATEGORY_CREATE"),
  name: z.string().trim().min(2).max(40),
  description: z.string().trim().max(200).optional(),
});

const categoryToggle = z.object({
  type: z.literal("CATEGORY_TOGGLE"),
  categoryId: z.string(),
  isActive: z.boolean(),
});

const unionSchema = z.discriminatedUnion("type", [
  storePatch,
  productPatch,
  reviewPatch,
  categoryCreate,
  categoryToggle,
]);

export async function PATCH(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAdminMfa();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = unionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid moderation request" }, { status: 400 });
  }

  const data = parsed.data;

  if (data.type === "STORE") {
    await prisma.$transaction(async (tx) => {
      await tx.store.update({
        where: { id: data.storeId },
        data: {
          ...(data.status ? { status: data.status } : {}),
          ...(data.isFeatured !== undefined ? { isFeatured: data.isFeatured } : {}),
          ...(data.verifiedBadge !== undefined ? { verifiedBadge: data.verifiedBadge } : {}),
        },
      });
      if (data.planCode) {
        const plan = await tx.subscriptionPlan.findUnique({ where: { code: data.planCode } });
        if (plan) {
          await tx.storeSubscription.upsert({
            where: { storeId: data.storeId },
            update: { planId: plan.id, status: "ACTIVE" },
            create: { storeId: data.storeId, planId: plan.id, status: "ACTIVE" },
          });
        }
      }
    });
    await logAdminAudit({
      actorId: auth.user.id,
      action: "MODERATE_STORE",
      targetType: "STORE",
      targetId: data.storeId,
      metadata: {
        status: data.status,
        isFeatured: data.isFeatured,
        verifiedBadge: data.verifiedBadge,
        planCode: data.planCode,
      },
    });
    return NextResponse.json({ ok: true });
  }

  if (data.type === "PRODUCT") {
    await prisma.product.update({
      where: { id: data.productId },
      data: {
        ...(data.status ? { status: data.status } : {}),
        ...(data.isFeatured !== undefined ? { isFeatured: data.isFeatured } : {}),
      },
    });
    await logAdminAudit({
      actorId: auth.user.id,
      action: "MODERATE_PRODUCT",
      targetType: "PRODUCT",
      targetId: data.productId,
      metadata: { status: data.status, isFeatured: data.isFeatured },
    });
    return NextResponse.json({ ok: true });
  }

  if (data.type === "REVIEW") {
    await prisma.review.update({
      where: { id: data.reviewId },
      data: { status: data.status },
    });
    await prisma.reviewReport.updateMany({
      where: { reviewId: data.reviewId, status: "OPEN" },
      data: { status: "REVIEWED", resolvedBy: auth.user.id, resolvedAt: new Date() },
    });
    await logAdminAudit({
      actorId: auth.user.id,
      action: `REVIEW_STATUS_${data.status}`,
      targetType: "REVIEW",
      targetId: data.reviewId,
    });
    return NextResponse.json({ ok: true });
  }

  if (data.type === "CATEGORY_CREATE") {
    const slug = slugify(data.name);
    const cat = await prisma.productCategory.create({
      data: {
        name: data.name,
        slug,
        description: data.description || null,
        sortOrder: 99,
      },
    });
    await logAdminAudit({
      actorId: auth.user.id,
      action: "CREATE_CATEGORY",
      targetType: "CATEGORY",
      targetId: cat.id,
      metadata: { name: data.name },
    });
    return NextResponse.json({ ok: true, category: cat });
  }

  if (data.type === "CATEGORY_TOGGLE") {
    await prisma.productCategory.update({
      where: { id: data.categoryId },
      data: { isActive: data.isActive },
    });
    await logAdminAudit({
      actorId: auth.user.id,
      action: "TOGGLE_CATEGORY",
      targetType: "CATEGORY",
      targetId: data.categoryId,
      metadata: { isActive: data.isActive },
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
