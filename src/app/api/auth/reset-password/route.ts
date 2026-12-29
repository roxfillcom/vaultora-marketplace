import { NextResponse } from "next/server";
import { prisma } from "@/server/db/prisma";
import { hashPassword, sha256Hex } from "@/server/auth/crypto";
import { extractClientIp, recordSecurityEvent } from "@/server/auth/rate-limit";
import { assertSameOrigin } from "@/server/rbac/guards";
import { formatZodError, resetPasswordSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const body = await request.json().catch(() => null);
  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }

  const tokenHash = sha256Hex(parsed.data.token);
  const record = await prisma.verificationToken.findUnique({ where: { tokenHash } });

  if (!record || record.type !== "PASSWORD_RESET" || record.consumedAt || record.expiresAt <= new Date()) {
    return NextResponse.json({ error: "Reset token is invalid or expired" }, { status: 400 });
  }

  const newHash = await hashPassword(parsed.data.password);

  await prisma.$transaction(async (tx) => {
    await tx.verificationToken.update({
      where: { id: record.id },
      data: { consumedAt: new Date() },
    });

    await tx.user.update({
      where: { id: record.userId },
      data: { passwordHash: newHash },
    });

    // Revoke all active sessions on password reset
    await tx.userSession.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  });

  await recordSecurityEvent({
    userId: record.userId,
    eventType: "PASSWORD_RESET_COMPLETED",
    severity: "WARN",
    ip: extractClientIp(request.headers),
    userAgent: request.headers.get("user-agent"),
  });

  return NextResponse.json({ ok: true, message: "Password updated. You may now log in." });
}
