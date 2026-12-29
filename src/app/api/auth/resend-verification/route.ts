import { NextResponse } from "next/server";
import { prisma } from "@/server/db/prisma";
import { generateOpaqueToken, sha256Hex } from "@/server/auth/crypto";
import { checkRateLimit } from "@/server/auth/rate-limit";
import { sendTransactionalEmail } from "@/server/email/mailer";
import { assertSameOrigin, requireAuth } from "@/server/rbac/guards";

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAuth();
  if (auth.error) return auth.error;

  if (auth.user.emailVerifiedAt) {
    return NextResponse.json({ message: "Email is already verified." });
  }

  const rl = checkRateLimit(`resend:${auth.user.id}`, 3, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Please wait before requesting another verification link." },
      { status: 429 }
    );
  }

  const rawToken = generateOpaqueToken(32);
  await prisma.verificationToken.create({
    data: {
      userId: auth.user.id,
      type: "EMAIL_VERIFICATION",
      tokenHash: sha256Hex(rawToken),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });

  const appUrl = process.env.APP_URL || "http://localhost:3000";
  const verifyUrl = `${appUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;

  await sendTransactionalEmail({
    to: auth.user.email,
    subject: "Verify your Vaultora email address",
    text: `Click to verify your Vaultora email:\n${verifyUrl}`,
  });

  return NextResponse.json({ ok: true, message: "Verification email dispatched." });
}
