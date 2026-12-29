import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { decryptSensitive, sha256Hex } from "@/server/auth/crypto";
import { verifyTotpCode } from "@/server/auth/mfa";
import {
  clearPendingMfaChallenge,
  createUserSession,
  readPendingMfaChallenge,
} from "@/server/auth/session";
import { checkRateLimit, extractClientIp, recordSecurityEvent } from "@/server/auth/rate-limit";
import { assertSameOrigin } from "@/server/rbac/guards";

const schema = z.object({
  code: z.string().trim().min(6).max(20),
});

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = extractClientIp(request.headers);
  const rl = checkRateLimit(`mfa:${ip}`, 10, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many MFA attempts" }, { status: 429 });
  }

  const userId = await readPendingMfaChallenge();
  if (!userId) {
    return NextResponse.json({ error: "MFA challenge expired. Please sign in again." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid 6-digit code or recovery code" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { roles: true, store: { select: { id: true } } },
  });

  if (!user || !user.mfaEnabled || !user.mfaSecretEncrypted) {
    return NextResponse.json({ error: "MFA is not configured" }, { status: 400 });
  }

  const secret = decryptSensitive(user.mfaSecretEncrypted);
  const codeInput = parsed.data.code.toUpperCase();
  let verified = verifyTotpCode(secret, codeInput);

  if (!verified) {
    const codeHash = sha256Hex(codeInput);
    if (user.mfaRecoveryHashes.includes(codeHash)) {
      verified = true;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          mfaRecoveryHashes: user.mfaRecoveryHashes.filter((h) => h !== codeHash),
        },
      });
    }
  }

  if (!verified) {
    await recordSecurityEvent({
      userId: user.id,
      eventType: "MFA_LOGIN_FAILED",
      severity: "WARN",
      ip,
      userAgent: request.headers.get("user-agent"),
    });
    return NextResponse.json({ error: "Invalid verification code" }, { status: 401 });
  }

  const roleList = user.roles.map((r) => r.role);
  const isPrivileged = roleList.includes("ADMIN") || roleList.includes("SUPER_ADMIN");

  await clearPendingMfaChallenge();
  await createUserSession({
    userId: user.id,
    isPrivileged,
    mfaVerified: true,
  });

  if (isPrivileged) {
    await recordSecurityEvent({
      userId: user.id,
      eventType: "PRIVILEGED_ADMIN_LOGIN",
      severity: "INFO",
      ip,
      userAgent: request.headers.get("user-agent"),
    });
  }

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      roles: roleList,
      hasStore: Boolean(user.store),
    },
  });
}
