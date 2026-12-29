import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireAuth } from "@/server/rbac/guards";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const sessions = await prisma.userSession.findMany({
    where: {
      userId: auth.user.id,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { lastSeenAt: "desc" },
    select: {
      id: true,
      deviceLabel: true,
      userAgent: true,
      lastSeenAt: true,
      createdAt: true,
      expiresAt: true,
      mfaVerifiedAt: true,
    },
  });

  return NextResponse.json({
    sessions: sessions.map((s) => ({
      ...s,
      isCurrent: s.id === auth.user.sessionId,
    })),
  });
}

const revokeSchema = z.object({
  sessionId: z.string().optional(),
  revokeAllOthers: z.boolean().optional(),
});

export async function DELETE(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = revokeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (parsed.data.revokeAllOthers) {
    await prisma.userSession.updateMany({
      where: {
        userId: auth.user.id,
        id: { not: auth.user.sessionId },
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });
    return NextResponse.json({ ok: true, message: "All other active sessions revoked." });
  }

  if (parsed.data.sessionId) {
    await prisma.userSession.updateMany({
      where: {
        id: parsed.data.sessionId,
        userId: auth.user.id,
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });
    return NextResponse.json({ ok: true, message: "Session revoked." });
  }

  return NextResponse.json({ error: "Provide sessionId or revokeAllOthers" }, { status: 400 });
}
