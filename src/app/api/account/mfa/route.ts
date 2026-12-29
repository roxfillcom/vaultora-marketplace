import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { decryptSensitive, encryptSensitive } from "@/server/auth/crypto";
import { generateMfaEnrollment, verifyTotpCode } from "@/server/auth/mfa";
import { rotateUserSession } from "@/server/auth/session";
import { recordSecurityEvent } from "@/server/auth/rate-limit";
import { assertSameOrigin, requireAuth } from "@/server/rbac/guards";

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => ({}));
  const action = (body as { action?: string }).action;

  if (action === "setup") {
    const enrollment = await generateMfaEnrollment(auth.user.email);
    await prisma.user.update({
      where: { id: auth.user.id },
      data: {
        mfaSecretEncrypted: encryptSensitive(enrollment.secretBase32),
        mfaRecoveryHashes: enrollment.recoveryHashes,
        mfaEnabled: false,
      },
    });
    return NextResponse.json({
      qrDataUrl: enrollment.qrDataUrl,
      manualSecret: enrollment.secretBase32,
      recoveryCodes: enrollment.recoveryCodes,
    });
  }

  if (action === "enable") {
    const parsed = z.object({ code: z.string().min(6).max(10) }).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter the 6-digit authenticator code" }, { status: 400 });
    }
    const dbUser = await prisma.user.findUnique({ where: { id: auth.user.id } });
    if (!dbUser?.mfaSecretEncrypted) {
      return NextResponse.json({ error: "Start MFA setup first" }, { status: 400 });
    }
    const secret = decryptSensitive(dbUser.mfaSecretEncrypted);
    if (!verifyTotpCode(secret, parsed.data.code)) {
      return NextResponse.json({ error: "Invalid TOTP code" }, { status: 400 });
    }

    await prisma.user.update({
      where: { id: auth.user.id },
      data: { mfaEnabled: true },
    });

    const isPrivileged =
      auth.user.roles.includes("ADMIN") || auth.user.roles.includes("SUPER_ADMIN");
    await rotateUserSession({
      currentSessionId: auth.user.sessionId,
      userId: auth.user.id,
      isPrivileged,
      mfaVerified: true,
    });

    await recordSecurityEvent({
      userId: auth.user.id,
      eventType: "MFA_ENABLED",
      severity: "INFO",
    });

    return NextResponse.json({ ok: true, message: "Two-factor authentication enabled." });
  }

  if (action === "disable") {
    const isPrivileged =
      auth.user.roles.includes("ADMIN") || auth.user.roles.includes("SUPER_ADMIN");
    if (isPrivileged) {
      return NextResponse.json(
        { error: "MFA is mandatory for administrator accounts and cannot be disabled." },
        { status: 403 }
      );
    }
    const parsed = z.object({ code: z.string().min(6).max(10) }).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a current 6-digit code to confirm" }, { status: 400 });
    }
    const dbUser = await prisma.user.findUnique({ where: { id: auth.user.id } });
    if (!dbUser?.mfaEnabled || !dbUser.mfaSecretEncrypted) {
      return NextResponse.json({ error: "MFA is not enabled" }, { status: 400 });
    }
    const secret = decryptSensitive(dbUser.mfaSecretEncrypted);
    if (!verifyTotpCode(secret, parsed.data.code)) {
      return NextResponse.json({ error: "Invalid verification code" }, { status: 400 });
    }

    await prisma.user.update({
      where: { id: auth.user.id },
      data: { mfaEnabled: false, mfaSecretEncrypted: null, mfaRecoveryHashes: [] },
    });

    await recordSecurityEvent({
      userId: auth.user.id,
      eventType: "MFA_DISABLED",
      severity: "WARN",
    });

    return NextResponse.json({ ok: true, message: "Two-factor authentication disabled." });
  }

  return NextResponse.json({ error: "Unsupported MFA action" }, { status: 400 });
}
