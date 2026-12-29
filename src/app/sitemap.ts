import type { MetadataRoute } from "next";
import { prisma } from "@/server/db/prisma";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.APP_URL || "http://localhost:3000";

  const [products, stores] = await Promise.all([
    prisma.product.findMany({
      where: { status: "PUBLISHED", deletedAt: null },
      select: { slug: true, updatedAt: true },
      take: 500,
    }),
    prisma.store.findMany({
      where: { status: "ACTIVE" },
      select: { slug: true, updatedAt: true },
      take: 200,
    }),
  ]);

  const staticRoutes = [
    "",
    "/explore",
    "/stores",
    "/pricing",
    "/how-it-works",
    "/affiliate-program",
    "/support",
    "/legal/terms-of-service",
    "/legal/privacy-policy",
    "/legal/refund-policy",
  ].map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: new Date(),
  }));

  const storeRoutes = stores.map((s) => ({
    url: `${baseUrl}/store/${s.slug}`,
    lastModified: s.updatedAt,
  }));

  const productRoutes = products.map((p) => ({
    url: `${baseUrl}/product/${p.slug}`,
    lastModified: p.updatedAt,
  }));

  return [...staticRoutes, ...storeRoutes, ...productRoutes];
}
