import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireAuth } from "@/server/rbac/guards";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { id } = await context.params;

  const ticket = await prisma.supportTicket.findUnique({ where: { id } });
  if (!ticket) {
    return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  }

  const isAdmin = auth.user.roles.includes("ADMIN") || auth.user.roles.includes("SUPER_ADMIN");
  if (ticket.userId !== auth.user.id && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = z.object({ message: z.string().trim().min(2).max(3000) }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Reply message is required" }, { status: 400 });
  }

  const reply = await prisma.$transaction(async (tx) => {
    const msg = await tx.supportMessage.create({
      data: {
        ticketId: ticket.id,
        senderId: auth.user.id,
        isAdminReply: isAdmin && ticket.userId !== auth.user.id,
        message: parsed.data.message,
      },
      include: { sender: { select: { name: true } } },
    });

    await tx.supportTicket.update({
      where: { id: ticket.id },
      data: {
        status: isAdmin && ticket.userId !== auth.user.id ? "WAITING_ON_USER" : "OPEN",
      },
    });

    return msg;
  });

  return NextResponse.json({ message: reply }, { status: 201 });
}
