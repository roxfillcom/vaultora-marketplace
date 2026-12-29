import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireAdminMfa } from "@/server/rbac/guards";
import { logAdminAudit } from "@/server/audit/logger";
import { extractClientIp } from "@/server/auth/rate-limit";

const securitySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("RESOLVE_EVENT"),
    eventId: z.string().min(1),
  }),
  z.object({
    action: z.literal("RESOLVE_ALL_HIGH"),
  }),
  z.object({
    action: z.literal("REVOKE_USER_SESSIONS"),
    userId: z.string().min(1),
  }),
]);

export async function PATCH(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAdminMfa();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = securitySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid security action" }, { status: 400 });
  }

  const data = parsed.data;
  const ip = extractClientIp(request.headers);

  if (data.action === "RESOLVE_EVENT") {
    await prisma.securityEvent.update({
      where: { id: data.eventId },
      data: { resolvedAt: new Date() },
    });
    await logAdminAudit({
      actorId: auth.user.id,
      action: "RESOLVE_SECURITY_EVENT",
      targetType: "SECURITY_EVENT",
      targetId: data.eventId,
      ip,
    });
    return NextResponse.json({ ok: true });
  }

  if (data.action === "RESOLVE_ALL_HIGH") {
    const res = await prisma.securityEvent.updateMany({
      where: { resolvedAt: null },
      data: { resolvedAt: new Date() },
    });
    await logAdminAudit({
      actorId: auth.user.id,
      action: "RESOLVE_ALL_SECURITY_EVENTS",
      targetType: "SECURITY_EVENT",
      targetId: "batch",
      ip,
      metadata: { count: res.count },
    });
    return NextResponse.json({ ok: true, resolvedCount: res.count });
  }

  if (data.action === "REVOKE_USER_SESSIONS") {
    if (data.userId === auth.user.id) {
      return NextResponse.json({ error: "Cannot revoke your own active admin session" }, { status: 400 });
    }
    const res = await prisma.userSession.updateMany({
      where: { userId: data.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await logAdminAudit({
      actorId: auth.user.id,
      action: "FORCE_REVOKE_USER_SESSIONS",
      targetType: "USER",
      targetId: data.userId,
      ip,
      metadata: { revokedCount: res.count },
    });
    return NextResponse.json({ ok: true, revokedCount: res.count });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
