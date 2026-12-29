import { NextResponse } from "next/server";
import { prisma } from "@/server/db/prisma";
import { requireAuth } from "@/server/rbac/guards";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const orders = await prisma.order.findMany({
    where: { buyerId: auth.user.id },
    include: {
      store: { select: { name: true, slug: true } },
      items: {
        include: {
          product: {
            select: {
              id: true,
              title: true,
              slug: true,
              images: { where: { isCover: true }, take: 1 },
            },
          },
          download: {
            select: {
              id: true,
              downloadCount: true,
              maxDownloads: true,
              revokedAt: true,
            },
          },
        },
      },
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          razorpayOrderId: true,
          razorpayPaymentId: true,
          method: true,
          status: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ orders });
}
