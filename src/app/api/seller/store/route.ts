import { NextResponse } from "next/server";
import { prisma } from "@/server/db/prisma";
import { generateOpaqueToken } from "@/server/auth/crypto";
import { assertSameOrigin, requireRole } from "@/server/rbac/guards";
import { formatZodError, storeUpdateSchema } from "@/lib/validation";

export async function GET() {
  const auth = await requireRole(["SELLER"]);
  if (auth.error) return auth.error;

  const store = await prisma.store.findUnique({
    where: { ownerId: auth.user.id },
    include: {
      settings: true,
      category: true,
      subscription: { include: { plan: true } },
      products: {
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, slug: true, status: true, pricePaise: true },
      },
    },
  });

  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 });
  }

  return NextResponse.json({ store });
}

export async function PATCH(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireRole(["SELLER"]);
  if (auth.error) return auth.error;

  const store = await prisma.store.findUnique({
    where: { ownerId: auth.user.id },
    include: { settings: true, subscription: { include: { plan: true } } },
  });

  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 });
  }

  if (store.status === "SUSPENDED") {
    return NextResponse.json(
      { error: "Store is currently suspended by platform administration" },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = storeUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }

  const data = parsed.data;
  const plan = store.subscription?.plan;

  if (data.customDomain && !plan?.customDomainAllowed) {
    return NextResponse.json(
      { error: "Custom Store Domain requires Creator Pro or Studio Business plan" },
      { status: 403 }
    );
  }

  const cleanDomain = data.customDomain?.trim().toLowerCase() || null;
  const domainChanged = cleanDomain !== (store.settings?.customDomain ?? null);
  const nextVerificationToken =
    cleanDomain && domainChanged
      ? `vaultora-verify=${generateOpaqueToken(12)}`
      : store.settings?.domainVerificationToken;

  const updated = await prisma.$transaction(async (tx) => {
    await tx.store.update({
      where: { id: store.id },
      data: {
        name: data.name,
        ...(data.tagline !== undefined ? { tagline: data.tagline || null } : {}),
        description: data.description,
        categoryId: data.categoryId ?? store.categoryId,
        contactEmail: data.contactEmail,
        contactPhone: data.contactPhone ?? null,
        businessName: data.businessName ?? null,
        ...(data.logoKey !== undefined ? { logoKey: data.logoKey } : {}),
        ...(data.bannerKey !== undefined ? { bannerKey: data.bannerKey } : {}),
        status:
          store.status === "PENDING_REVIEW"
            ? "PENDING_REVIEW"
            : data.status ?? store.status,
      },
    });

    return tx.storeSettings.upsert({
      where: { storeId: store.id },
      update: {
        themePreset: data.themePreset ?? store.settings?.themePreset ?? "OBSIDIAN",
        brandColorPreset:
          data.brandColorPreset ?? store.settings?.brandColorPreset ?? "BLUE",
        typographyPreset:
          data.typographyPreset ?? store.settings?.typographyPreset ?? "INTER",
        layoutMode: data.layoutMode ?? store.settings?.layoutMode ?? "GRID",
        featuredProductIds:
          data.featuredProductIds ?? store.settings?.featuredProductIds ?? [],
        socialLinksJson:
          data.socialLinks ?? (store.settings?.socialLinksJson as object) ?? {},
        customDomain: cleanDomain,
        domainVerificationToken: cleanDomain ? nextVerificationToken : null,
        domainVerifiedAt: domainChanged ? null : store.settings?.domainVerifiedAt,
      },
      create: {
        storeId: store.id,
        themePreset: data.themePreset ?? "OBSIDIAN",
        brandColorPreset: data.brandColorPreset ?? "BLUE",
        typographyPreset: data.typographyPreset ?? "INTER",
        layoutMode: data.layoutMode ?? "GRID",
        featuredProductIds: data.featuredProductIds ?? [],
        socialLinksJson: data.socialLinks ?? {},
        customDomain: cleanDomain,
        domainVerificationToken: cleanDomain ? nextVerificationToken : null,
      },
    });
  });

  return NextResponse.json({ ok: true, settings: updated });
}
