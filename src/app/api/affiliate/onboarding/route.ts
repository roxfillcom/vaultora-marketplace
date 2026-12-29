import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireAuth } from "@/server/rbac/guards";

const schema = z.object({
  bio: z.string().trim().min(10, "Tell us briefly how you promote products").max(400),
  promotionalChannels: z.string().trim().min(3).max(200),
  agreementAccepted: z.literal(true, {
    error: "You must accept the Affiliate Agreement",
  }),
});

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAuth();
  if (auth.error) return auth.error;

  if (auth.user.affiliate) {
    return NextResponse.json(
      { error: "Affiliate profile already active", affiliate: auth.user.affiliate },
      { status: 409 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join("; ") },
      { status: 400 }
    );
  }

  const settings = await prisma.platformSettings.findUnique({ where: { id: "singleton" } });
  const initialStatus = settings?.requireAffiliateApproval ? "PENDING" : "ACTIVE";
  const baseCode = auth.user.name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 8);
  const affiliateCode = `${baseCode || "aff"}-${Math.random().toString(36).slice(2, 6)}`;

  const affiliate = await prisma.$transaction(async (tx) => {
    const created = await tx.affiliate.create({
      data: {
        userId: auth.user.id,
        affiliateCode,
        bio: parsed.data.bio,
        promotionalChannels: parsed.data.promotionalChannels,
        status: initialStatus,
        agreementAcceptedAt: new Date(),
      },
    });

    await tx.userRole.upsert({
      where: { userId_role: { userId: auth.user.id, role: "AFFILIATE" } },
      update: {},
      create: {
        userId: auth.user.id,
        role: "AFFILIATE",
        grantedBy: "AFFILIATE_ONBOARDING",
      },
    });

    for (const accType of [
      "AFFILIATE_PENDING",
      "AFFILIATE_AVAILABLE",
      "AFFILIATE_WITHDRAWN",
    ] as const) {
      await tx.ledgerAccount.upsert({
        where: {
          ownerUserId_accountType_currency: {
            ownerUserId: auth.user.id,
            accountType: accType,
            currency: "INR",
          },
        },
        update: {},
        create: {
          ownerUserId: auth.user.id,
          accountType: accType,
          currency: "INR",
          balancePaise: 0,
        },
      });
    }

    return created;
  });

  return NextResponse.json({ affiliate }, { status: 201 });
}
