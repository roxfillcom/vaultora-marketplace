import { notFound } from "next/navigation";
import { prisma } from "@/server/db/prisma";
import { STORE_COLOR_PRESETS } from "@/lib/constants";
import { StorefrontClient } from "@/components/storefront/StorefrontClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const store = await prisma.store.findUnique({
    where: { slug },
    select: { name: true, description: true },
  });
  if (!store) return { title: "Store Not Found" };
  return {
    title: store.name,
    description: store.description.slice(0, 155),
  };
}

type BioLinkItem = {
  label: string;
  url: string;
  badge?: string;
};

type SocialJson = {
  website?: string;
  twitter?: string;
  youtube?: string;
  instagram?: string;
  telegram?: string;
  whatsapp?: string;
  announcementText?: string;
  bioLinks?: BioLinkItem[];
};

export default async function PublicStorefrontPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const store = await prisma.store.findUnique({
    where: { slug },
    include: {
      category: true,
      settings: true,
      products: {
        where: { status: "PUBLISHED", deletedAt: null },
        include: {
          category: { select: { name: true, slug: true } },
          images: { where: { isCover: true }, take: 1 },
        },
        orderBy: [{ isFeatured: "desc" }, { salesCount: "desc" }],
      },
      bundles: {
        where: { isActive: true },
        include: {
          items: {
            include: {
              product: { select: { title: true, slug: true, pricePaise: true } },
            },
          },
        },
      },
    },
  });

  if (!store || store.status !== "ACTIVE") notFound();

  prisma.store
    .update({ where: { id: store.id }, data: { viewsCount: { increment: 1 } } })
    .catch(() => {});

  const color =
    STORE_COLOR_PRESETS.find((c) => c.id === store.settings?.brandColorPreset) ||
    STORE_COLOR_PRESETS[0];

  const social = (store.settings?.socialLinksJson as SocialJson | null) || {};
  const initialLightMode = store.settings?.themePreset === "LIGHT";
  const totalSalesCount = store.products.reduce((s, p) => s + p.salesCount, 0);

  return (
    <StorefrontClient
      accentHex={color.hex}
      initialLightMode={initialLightMode}
      store={{
        name: store.name,
        slug: store.slug,
        tagline: store.tagline,
        verifiedBadge: store.verifiedBadge,
        description: store.description,
        categoryName: store.category?.name || "Digital Storefront",
        logoKey: store.logoKey,
        bannerKey: store.bannerKey,
        websiteUrl: social.website || null,
        twitterHandle: social.twitter || null,
        instagramHandle: social.instagram || null,
        youtubeHandle: social.youtube || null,
        telegramUrl: social.telegram || null,
        announcementText: social.announcementText || null,
        bioLinks: Array.isArray(social.bioLinks) ? social.bioLinks : [],
        totalSalesCount,
        viewsCount: store.viewsCount,
        customDomainVerified:
          store.settings?.customDomain && store.settings.domainVerifiedAt
            ? store.settings.customDomain
            : null,
      }}
      products={store.products.map((p) => ({
        id: p.id,
        title: p.title,
        slug: p.slug,
        summary: p.summary,
        productType: p.productType,
        isFree: p.isFree || p.pricePaise === 0,
        pricePaise: p.pricePaise,
        discountPricePaise: p.discountPricePaise,
        salesCount: p.salesCount,
        averageRating: p.averageRating,
        isFeatured: p.isFeatured,
        categoryName: p.category.name,
        categorySlug: p.category.slug,
        coverUrl: p.images[0]?.storageKey || "/images/product-ui-kit.jpg",
        featuresList: p.featuresList,
        offeringDetails: (p.offeringDetails as Record<string, unknown> | null) || {},
      }))}
      bundles={store.bundles.map((b) => ({
        id: b.id,
        title: b.title,
        slug: b.slug,
        description: b.description,
        bundlePricePaise: b.bundlePricePaise,
        items: b.items.map((i) => ({
          title: i.product.title,
          slug: i.product.slug,
          pricePaise: i.product.pricePaise,
        })),
      }))}
    />
  );
}
