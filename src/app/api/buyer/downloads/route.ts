import { NextResponse } from "next/server";
import { prisma } from "@/server/db/prisma";
import { requireAuth } from "@/server/rbac/guards";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const downloads = await prisma.download.findMany({
    where: {
      userId: auth.user.id,
      order: { status: "PAID" },
    },
    include: {
      order: { select: { orderNumber: true, paidAt: true, status: true } },
      product: {
        select: {
          id: true,
          title: true,
          slug: true,
          productType: true,
          store: { select: { name: true, slug: true } },
          images: { where: { isCover: true }, take: 1 },
          files: {
            where: { isPreview: false, scanStatus: "CLEAN" },
            select: {
              id: true,
              originalFilename: true,
              fileSizeBytes: true,
              detectedExtension: true,
              sha256Checksum: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ downloads });
}
