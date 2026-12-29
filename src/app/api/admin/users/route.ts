import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireAdminMfa } from "@/server/rbac/guards";
import { verifyAdminStepUpMfa } from "@/server/rbac/admin-stepup";
import { logAdminAudit } from "@/server/audit/logger";
import { extractClientIp } from "@/server/auth/rate-limit";

export async function GET(request: Request) {
  const auth = await requireAdminMfa();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || "";

  const users = await prisma.user.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    select: {
      id: true,
      name: true,
      email: true,
      status: true,
      emailVerifiedAt: true,
      mfaEnabled: true,
      createdAt: true,
      roles: { select: { role: true } },
      store: { select: { id: true, name: true, slug: true, status: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return NextResponse.json({ users });
}

const patchSchema = z.object({
  userId: z.string().min(1),
  action: z.enum(["SET_STATUS", "GRANT_ROLE", "REVOKE_ROLE"]),
  status: z.enum(["ACTIVE", "SUSPENDED", "BANNED"]).optional(),
  role: z.enum(["BUYER", "SELLER", "AFFILIATE", "ADMIN"]).optional(),
  totpCode: z.string().optional(),
});

export async function PATCH(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAdminMfa();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { userId, action, status, role, totpCode } = parsed.data;
  const ip = extractClientIp(request.headers);

  if (action === "GRANT_ROLE" || action === "REVOKE_ROLE") {
    const stepUpErr = await verifyAdminStepUpMfa(auth.user.id, totpCode);
    if (stepUpErr) return stepUpErr;

    if (role === "ADMIN" && !auth.user.roles.includes("SUPER_ADMIN")) {
      return NextResponse.json(
        { error: "Only SUPER_ADMIN may grant or revoke ADMIN roles" },
        { status: 403 }
      );
    }
    if (!role) return NextResponse.json({ error: "Role is required" }, { status: 400 });

    if (action === "GRANT_ROLE") {
      await prisma.userRole.upsert({
        where: { userId_role: { userId, role } },
        update: {},
        create: { userId, role, grantedBy: auth.user.id },
      });
    } else {
      if (role === "BUYER") {
        return NextResponse.json({ error: "Default BUYER role cannot be revoked" }, { status: 400 });
      }
      await prisma.userRole.deleteMany({ where: { userId, role } });
    }

    await logAdminAudit({
      actorId: auth.user.id,
      action: `${action}_${role}`,
      targetType: "USER",
      targetId: userId,
      ip,
    });

    return NextResponse.json({ ok: true });
  }

  if (action === "SET_STATUS" && status) {
    if (userId === auth.user.id) {
      return NextResponse.json({ error: "Cannot change your own admin status" }, { status: 400 });
    }
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { status } });
      if (status !== "ACTIVE") {
        await tx.userSession.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
    });

    await logAdminAudit({
      actorId: auth.user.id,
      action: `USER_STATUS_${status}`,
      targetType: "USER",
      targetId: userId,
      ip,
    });

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
