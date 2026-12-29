import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { generateOpaqueToken, sha256Hex } from "@/server/auth/crypto";
import { sendTransactionalEmail } from "@/server/email/mailer";
import { assertSameOrigin, requireAuth } from "@/server/rbac/guards";

const profilePatchSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  preferredCurrency: z.enum(["INR", "USD"]).optional(),
  preferredLanguage: z.enum(["en", "hi"]).optional(),
  newEmail: z.string().trim().email().toLowerCase().optional(),
  notifications: z
    .object({
      emailSales: z.boolean().optional(),
      emailPayments: z.boolean().optional(),
      emailAffiliates: z.boolean().optional(),
      emailReviews: z.boolean().optional(),
      emailSecurity: z.boolean().optional(),
      emailMarketing: z.boolean().optional(),
      inAppAll: z.boolean().optional(),
    })
    .optional(),
});

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const user = await prisma.user.findUnique({
    where: { id: auth.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      pendingEmail: true,
      emailVerifiedAt: true,
      mfaEnabled: true,
      preferredCurrency: true,
      preferredLanguage: true,
      marketingConsent: true,
      createdAt: true,
      notificationPref: true,
    },
  });

  return NextResponse.json({ profile: user });
}

export async function PATCH(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = profilePatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues.map((i) => i.message).join("; ") }, { status: 400 });
  }

  const data = parsed.data;
  let emailChangeMessage: string | undefined;

  if (data.newEmail && data.newEmail !== auth.user.email) {
    const taken = await prisma.user.findUnique({ where: { email: data.newEmail } });
    if (taken) {
      return NextResponse.json({ error: "That email address is already in use" }, { status: 409 });
    }
    const rawToken = generateOpaqueToken(32);
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: auth.user.id },
        data: { pendingEmail: data.newEmail },
      });
      await tx.verificationToken.create({
        data: {
          userId: auth.user.id,
          type: "EMAIL_CHANGE",
          tokenHash: sha256Hex(rawToken),
          targetValue: data.newEmail,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });
    });

    const appUrl = process.env.APP_URL || "http://localhost:3000";
    const verifyUrl = `${appUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
    await sendTransactionalEmail({
      to: data.newEmail,
      subject: "Confirm your new Vaultora email address",
      text: `Confirm your email change by visiting:\n${verifyUrl}\n\nThis link expires in 1 hour.`,
    });
    emailChangeMessage = "Verification link sent to your new email address.";
  }

  await prisma.user.update({
    where: { id: auth.user.id },
    data: {
      ...(data.name ? { name: data.name } : {}),
      ...(data.preferredCurrency ? { preferredCurrency: data.preferredCurrency } : {}),
      ...(data.preferredLanguage ? { preferredLanguage: data.preferredLanguage } : {}),
    },
  });

  if (data.notifications) {
    await prisma.notificationPreference.upsert({
      where: { userId: auth.user.id },
      update: data.notifications,
      create: { userId: auth.user.id, ...data.notifications },
    });
  }

  return NextResponse.json({
    ok: true,
    message: emailChangeMessage || "Account settings saved.",
  });
}
