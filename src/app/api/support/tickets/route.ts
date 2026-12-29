import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { assertSameOrigin, requireAuth } from "@/server/rbac/guards";

const ticketSchema = z.object({
  category: z.enum([
    "ORDER_PAYMENT",
    "DOWNLOAD_ACCESS",
    "SELLER_STORE",
    "AFFILIATE",
    "PAYOUT",
    "SECURITY",
    "OTHER",
  ]),
  subject: z.string().trim().min(4).max(160),
  message: z.string().trim().min(10).max(3000),
  orderId: z.string().optional().nullable(),
});

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const tickets = await prisma.supportTicket.findMany({
    where: { userId: auth.user.id },
    include: {
      messages: {
        orderBy: { createdAt: "asc" },
        include: { sender: { select: { name: true } } },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ tickets });
}

export async function POST(request: Request) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = ticketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues.map((i) => i.message).join("; ") }, { status: 400 });
  }

  const ticketNumber = `TKT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

  const ticket = await prisma.supportTicket.create({
    data: {
      ticketNumber,
      userId: auth.user.id,
      category: parsed.data.category,
      subject: parsed.data.subject,
      orderId: parsed.data.orderId || null,
      messages: {
        create: {
          senderId: auth.user.id,
          isAdminReply: false,
          message: parsed.data.message,
        },
      },
    },
    include: {
      messages: { include: { sender: { select: { name: true } } } },
    },
  });

  return NextResponse.json({ ticket }, { status: 201 });
}
