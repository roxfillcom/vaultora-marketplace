import { redirect } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { getCurrentUser } from "@/server/rbac/guards";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { SellerProductsClient } from "@/components/seller/SellerProductsClient";

export const dynamic = "force-dynamic";

export default async function SellerProductsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/seller/products");
  if (!user.store) redirect("/seller/onboarding");

  const [headerUser, products, bundles, categories] = await Promise.all([
    getHeaderUserSummary(),
    prisma.product.findMany({
      where: { storeId: user.store.id, deletedAt: null },
      include: {
        images: { where: { isCover: true }, take: 1 },
        files: {
          select: {
            id: true,
            originalFilename: true,
            detectedExtension: true,
            fileSizeBytes: true,
            scanStatus: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.productBundle.findMany({
      where: { storeId: user.store.id },
      include: {
        items: {
          include: { product: { select: { id: true, title: true, pricePaise: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.productCategory.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <DashboardShell
      user={headerUser!}
      title="Products, Features & Bundles"
      subtitle="Configure digital product features, thumbnails, bundles, and upload verified files into private storage."
    >
      <SellerProductsClient
        initialProducts={products.map((p) => ({
          ...p,
          coverUrl: p.images[0]?.storageKey || "/images/product-ui-kit.jpg",
        }))}
        initialBundles={bundles}
        categories={categories}
      />
    </DashboardShell>
  );
}
