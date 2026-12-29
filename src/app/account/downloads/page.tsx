import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentUser } from "@/server/rbac/guards";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { BuyerDownloadsClient } from "@/components/buyer/BuyerDownloadsClient";

export const dynamic = "force-dynamic";

export default async function BuyerDownloadsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account/downloads");
  const headerUser = (await getHeaderUserSummary())!;

  const downloads = await prisma.download.findMany({
    where: {
      userId: user.id,
      order: { status: "PAID" },
    },
    include: {
      order: { select: { orderNumber: true, paidAt: true } },
      product: {
        select: {
          title: true,
          slug: true,
          store: { select: { name: true } },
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

  const serialized = downloads.map((d) => ({
    id: d.id,
    downloadCount: d.downloadCount,
    maxDownloads: d.maxDownloads,
    revokedAt: d.revokedAt ? d.revokedAt.toISOString() : null,
    orderNumber: d.order.orderNumber,
    paidAt: d.order.paidAt ? d.order.paidAt.toISOString() : null,
    productTitle: d.product.title,
    productSlug: d.product.slug,
    storeName: d.product.store.name,
    coverUrl: d.product.images[0]?.storageKey || "/images/product-ui-kit.jpg",
    files: d.product.files,
  }));

  return (
    <DashboardShell
      user={headerUser}
      title="My Downloads"
      subtitle="Every download link is uniquely authorized and time-limited on the server."
    >
      <BuyerDownloadsClient items={serialized} />
    </DashboardShell>
  );
}
