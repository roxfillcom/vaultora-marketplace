import { NextResponse } from "next/server";
import { prisma } from "@/server/db/prisma";
import { generateOpaqueToken, hashPassword, sha256Hex } from "@/server/auth/crypto";
import { createUserSession } from "@/server/auth/session";
import { checkRateLimit, extractClientIp, recordSecurityEvent } from "@/server/auth/rate-limit";
import { assertSameOrigin } from "@/server/rbac/guards";
import { sendTransactionalEmail } from "@/server/email/mailer";
import { formatZodError, registerSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = extractClientIp(request.headers);
  const rl = checkRateLimit(`register:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again later." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }

  const { name, email, password, marketingConsent } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json(
      { error: "An account with this email already exists." },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(password);
  const rawVerifyToken = generateOpaqueToken(32);

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        name,
        email,
        passwordHash,
        marketingConsent,
        termsAcceptedAt: new Date(),
        roles: {
          create: {
            role: "BUYER",
            grantedBy: "SELF_REGISTRATION",
          },
        },
        notificationPref: {
          create: {
            emailMarketing: marketingConsent,
          },
        },
      },
      include: { roles: true },
    });

    await tx.verificationToken.create({
      data: {
        userId: created.id,
        type: "EMAIL_VERIFICATION",
        tokenHash: sha256Hex(rawVerifyToken),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    return created;
  });

  const appUrl = process.env.APP_URL || "http://localhost:3000";
  const verifyUrl = `${appUrl}/verify-email?token=${encodeURIComponent(rawVerifyToken)}`;

  await sendTransactionalEmail({
    to: email,
    subject: "Verify your Vaultora account",
    text: `Welcome to Vaultora, ${name}!\n\nVerify your email address by visiting:\n${verifyUrl}\n\nThis link expires in 24 hours.`,
  });

  await createUserSession({
    userId: user.id,
    isPrivileged: false,
    mfaVerified: false,
  });

  await recordSecurityEvent({
    userId: user.id,
    eventType: "USER_REGISTERED",
    severity: "INFO",
    ip,
    userAgent: request.headers.get("user-agent"),
  });

  return NextResponse.json(
    {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        roles: user.roles.map((r) => r.role),
        emailVerified: false,
      },
      message: "Account created with Buyer access. Please verify your email address.",
    },
    { status: 201 }
  );
}
