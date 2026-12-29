import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { generateOpaqueToken, sha256Hex } from "@/server/auth/crypto";
import { checkRateLimit, extractClientIp, recordSecurityEvent } from "@/server/auth/rate-limit";
import { sendTransactionalEmail } from "@/server/email/mailer";
import { assertSameOrigin } from "@/server/rbac/guards";

const schema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = extractClientIp(request.headers);
  const rl = checkRateLimit(`forgot:${ip}`, 5, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many reset requests. Please try again later." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (user && user.status === "ACTIVE" && !user.deletedAt) {
    const rawToken = generateOpaqueToken(32);
    await prisma.verificationToken.create({
      data: {
        userId: user.id,
        type: "PASSWORD_RESET",
        tokenHash: sha256Hex(rawToken),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    });

    const appUrl = process.env.APP_URL || "http://localhost:3000";
    const resetUrl = `${appUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;

    await sendTransactionalEmail({
      to: user.email,
      subject: "Reset your Vaultora password",
      text: `You requested a password reset. Use this single-use link within 30 minutes:\n${resetUrl}`,
    });

    await recordSecurityEvent({
      userId: user.id,
      eventType: "PASSWORD_RESET_REQUESTED",
      severity: "INFO",
      ip,
      userAgent: request.headers.get("user-agent"),
    });
  }

  // Always return uniform response to prevent user enumeration
  return NextResponse.json({
    ok: true,
    message: "If an account exists for that email, a reset link has been sent.",
  });
}
