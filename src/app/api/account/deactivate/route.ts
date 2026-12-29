import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { verifyPassword } from "@/server/auth/crypto";
import { clearSessionCookie } from "@/server/auth/session";
import { recordSecurityEvent } from "@/server/auth/rate-limit";
import { assertSameOrigin, requireAuth } from "@/server/rbac/guards";

const schema = z.object({
  confirmText: z.literal("DEACTIVATE"),
  password: z.string().optional(),
});

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Type DEACTIVATE to confirm account deactivation" }, { status: 400 });
  }

  const dbUser = await prisma.user.findUnique({ where: { id: auth.user.id } });
  if (!dbUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (dbUser.passwordHash) {
    if (!parsed.data.password || !(await verifyPassword(dbUser.passwordHash, parsed.data.password))) {
      return NextResponse.json({ error: "Current password verification failed" }, { status: 401 });
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: auth.user.id },
      data: {
        status: "DEACTIVATED",
        deletedAt: new Date(),
      },
    });
    await tx.userSession.updateMany({
      where: { userId: auth.user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  });

  await clearSessionCookie();
  await recordSecurityEvent({
    userId: auth.user.id,
    eventType: "ACCOUNT_DEACTIVATED",
    severity: "WARN",
  });

  return NextResponse.json({ ok: true, message: "Account deactivated." });
}
