import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireAdminMfa } from "@/server/rbac/guards";
import { logAdminAudit } from "@/server/audit/logger";
import { extractClientIp } from "@/server/auth/rate-limit";

const supportPatchSchema = z.object({
  ticketId: z.string().min(1),
  status: z.enum(["OPEN", "IN_PROGRESS", "WAITING_ON_USER", "RESOLVED", "CLOSED"]).optional(),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional(),
  replyMessage: z.string().trim().min(2).max(2000).optional(),
});

export async function PATCH(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAdminMfa();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = supportPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid support triage request" }, { status: 400 });
  }

  const data = parsed.data;
  const ticket = await prisma.supportTicket.findUnique({ where: { id: data.ticketId } });
  if (!ticket) {
    return NextResponse.json({ error: "Support ticket not found" }, { status: 404 });
  }

  await prisma.$transaction(async (tx) => {
    await tx.supportTicket.update({
      where: { id: ticket.id },
      data: {
        assignedAdminId: auth.user.id,
        ...(data.status ? { status: data.status } : {}),
        ...(data.priority ? { priority: data.priority } : {}),
      },
    });

    if (data.replyMessage) {
      await tx.supportMessage.create({
        data: {
          ticketId: ticket.id,
          senderId: auth.user.id,
          isAdminReply: true,
          message: data.replyMessage,
        },
      });

      await tx.notification.create({
        data: {
          userId: ticket.userId,
          type: "SUPPORT_REPLY",
          title: `Update on Ticket ${ticket.ticketNumber}`,
          body: data.replyMessage.slice(0, 140),
          actionUrl: "/account/support",
        },
      });
    }
  });

  await logAdminAudit({
    actorId: auth.user.id,
    action: "TRIAGE_SUPPORT_TICKET",
    targetType: "SUPPORT_TICKET",
    targetId: ticket.id,
    ip: extractClientIp(request.headers),
    metadata: { status: data.status, priority: data.priority, hasReply: Boolean(data.replyMessage) },
  });

  return NextResponse.json({ ok: true });
}
