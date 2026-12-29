import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { hashPassword, verifyPassword } from "@/server/auth/crypto";
import { rotateUserSession } from "@/server/auth/session";
import { recordSecurityEvent } from "@/server/auth/rate-limit";
import { assertSameOrigin, requireAuth } from "@/server/rbac/guards";
import { formatZodError, passwordSchema } from "@/lib/validation";

const schema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema,
});

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }

  const dbUser = await prisma.user.findUnique({ where: { id: auth.user.id } });
  if (!dbUser?.passwordHash) {
    return NextResponse.json(
      { error: "Password authentication is not configured for this OAuth account" },
      { status: 400 }
    );
  }

  const ok = await verifyPassword(dbUser.passwordHash, parsed.data.currentPassword);
  if (!ok) {
    return NextResponse.json({ error: "Current password is incorrect" }, { status: 401 });
  }

  const newHash = await hashPassword(parsed.data.newPassword);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: auth.user.id },
      data: { passwordHash: newHash },
    });
    await tx.userSession.updateMany({
      where: { userId: auth.user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  });

  const isPrivileged =
    auth.user.roles.includes("ADMIN") || auth.user.roles.includes("SUPER_ADMIN");
  await rotateUserSession({
    userId: auth.user.id,
    isPrivileged,
    mfaVerified: Boolean(auth.user.mfaVerifiedAt),
  });

  await recordSecurityEvent({
    userId: auth.user.id,
    eventType: "PASSWORD_CHANGED",
    severity: "INFO",
  });

  return NextResponse.json({ ok: true, message: "Password updated and other sessions revoked." });
}
