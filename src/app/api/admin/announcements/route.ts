import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireAdminMfa } from "@/server/rbac/guards";
import { logAdminAudit } from "@/server/audit/logger";
import { extractClientIp } from "@/server/auth/rate-limit";

const broadcastSchema = z.object({
  audience: z.enum(["ALL_USERS", "ALL_SELLERS", "ALL_AFFILIATES"]),
  title: z.string().trim().min(4).max(100),
  body: z.string().trim().min(10).max(500),
  actionUrl: z.string().trim().max(200).optional().or(z.literal("")),
});

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAdminMfa();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = broadcastSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join("; ") },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const users = await prisma.user.findMany({
    where: {
      status: "ACTIVE",
      deletedAt: null,
      ...(data.audience === "ALL_SELLERS"
        ? { roles: { some: { role: "SELLER" } } }
        : data.audience === "ALL_AFFILIATES"
          ? { roles: { some: { role: "AFFILIATE" } } }
          : {}),
    },
    select: { id: true },
    take: 5000,
  });

  if (users.length > 0) {
    await prisma.notification.createMany({
      data: users.map((u) => ({
        userId: u.id,
        type: "PLATFORM_BROADCAST",
        title: data.title,
        body: data.body,
        actionUrl: data.actionUrl || null,
      })),
    });
  }

  await logAdminAudit({
    actorId: auth.user.id,
    action: "SEND_PLATFORM_BROADCAST",
    targetType: "NOTIFICATION_BATCH",
    targetId: data.audience,
    ip: extractClientIp(request.headers),
    metadata: { recipientCount: users.length, title: data.title },
  });

  return NextResponse.json({ ok: true, recipientCount: users.length });
}
