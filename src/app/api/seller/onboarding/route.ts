import { NextResponse } from "next/server";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireAuth } from "@/server/rbac/guards";
import { formatZodError, sellerOnboardingSchema } from "@/lib/validation";

const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "account",
  "affiliate",
  "control-center",
  "explore",
  "login",
  "logout",
  "pricing",
  "seller",
  "signup",
  "store",
  "stores",
  "support",
]);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug")?.trim().toLowerCase();
  if (!slug) {
    return NextResponse.json({ available: false, reason: "Provide a slug" });
  }
  if (RESERVED_SLUGS.has(slug)) {
    return NextResponse.json({ available: false, reason: "This URL slug is reserved" });
  }
  const existing = await prisma.store.findUnique({ where: { slug }, select: { id: true } });
  return NextResponse.json({
    available: !existing,
    reason: existing ? "This store URL is already taken" : null,
  });
}

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAuth();
  if (auth.error) return auth.error;

  if (auth.user.store) {
    return NextResponse.json(
      { error: "Your account already has an active store", storeSlug: auth.user.store.slug },
      { status: 409 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = sellerOnboardingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }

  const data = parsed.data;
  if (RESERVED_SLUGS.has(data.slug)) {
    return NextResponse.json({ error: "Store URL slug is reserved" }, { status: 400 });
  }

  const slugTaken = await prisma.store.findUnique({ where: { slug: data.slug } });
  if (slugTaken) {
    return NextResponse.json({ error: "Store URL slug is already taken" }, { status: 409 });
  }

  const settings = await prisma.platformSettings.findUnique({ where: { id: "singleton" } });
  const freePlan = await prisma.subscriptionPlan.findUnique({ where: { code: "FREE" } });
  if (!freePlan) {
    return NextResponse.json({ error: "Default subscription plan missing" }, { status: 500 });
  }

  const initialStatus = settings?.requireStoreApproval ? "PENDING_REVIEW" : "ACTIVE";

  const result = await prisma.$transaction(async (tx) => {
    const store = await tx.store.create({
      data: {
        ownerId: auth.user.id,
        name: data.storeName,
        slug: data.slug,
        description: data.description,
        categoryId: data.categoryId,
        contactEmail: data.contactEmail,
        contactPhone: data.contactPhone || null,
        businessName: data.businessName || null,
        businessAddress: data.businessAddress || null,
        gstin: data.gstin || null,
        status: initialStatus,
        agreementAcceptedAt: new Date(),
        settings: {
          create: {
            themePreset: "LIGHT",
            brandColorPreset: "ROSE",
            typographyPreset: "INTER",
            layoutMode: "GRID",
          },
        },
        subscription: {
          create: {
            planId: freePlan.id,
            status: "ACTIVE",
          },
        },
      },
    });

    // Add SELLER role while preserving BUYER role & same user.id
    await tx.userRole.upsert({
      where: { userId_role: { userId: auth.user.id, role: "SELLER" } },
      update: {},
      create: {
        userId: auth.user.id,
        role: "SELLER",
        grantedBy: "SELLER_ONBOARDING",
      },
    });

    for (const accType of ["SELLER_PENDING", "SELLER_AVAILABLE", "SELLER_WITHDRAWN"] as const) {
      await tx.ledgerAccount.upsert({
        where: {
          ownerUserId_accountType_currency: {
            ownerUserId: auth.user.id,
            accountType: accType,
            currency: "INR",
          },
        },
        update: { storeId: store.id },
        create: {
          ownerUserId: auth.user.id,
          storeId: store.id,
          accountType: accType,
          currency: "INR",
          balancePaise: 0,
        },
      });
    }

    await tx.notification.create({
      data: {
        userId: auth.user.id,
        type: "STORE_CREATED",
        title: `Store "${store.name}" activated`,
        body:
          initialStatus === "PENDING_REVIEW"
            ? "Your store is pending moderation review."
            : "Your storefront is ready. Add your first digital product and start selling.",
        actionUrl: "/seller/dashboard",
      },
    });

    return store;
  });

  return NextResponse.json(
    {
      ok: true,
      store: result,
      message: "Seller onboarding completed on your unified Vaultora account.",
    },
    { status: 201 }
  );
}
