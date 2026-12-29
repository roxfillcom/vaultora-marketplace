import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import {
  BadgeCheck,
  CalendarClock,
  Check,
  FileText,
  HelpCircle,
  MessageSquareHeart,
  Star,
  Store,
  Users,
} from "lucide-react";
import { prisma } from "@/server/db/prisma";
import { getCurrentUser } from "@/server/rbac/guards";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { ProductCheckoutClient } from "@/components/marketplace/ProductCheckoutClient";
import { ProductReviewsClient } from "@/components/marketplace/ProductReviewsClient";
import { formatCurrency } from "@/lib/format";
import { PRODUCT_TYPE_ACTION_LABELS, PRODUCT_TYPE_LABELS } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await prisma.product.findUnique({
    where: { slug },
    select: { title: true, summary: true },
  });
  if (!product) return { title: "Product Not Found" };
  return {
    title: product.title,
    description: product.summary,
  };
}

type OfferingJson = {
  scheduleText?: string;
  durationMinutes?: number;
  platformName?: string;
  seatsLabel?: string;
  faqItems?: { q: string; a: string }[];
};

export default async function ProductDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ref?: string; buy?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;

  const [headerUser, currentUser, settings, product] = await Promise.all([
    getHeaderUserSummary(),
    getCurrentUser(),
    prisma.platformSettings.findUnique({ where: { id: "singleton" } }),
    prisma.product.findFirst({
      where: { slug, status: "PUBLISHED", deletedAt: null },
      include: {
        category: true,
        store: {
          select: { id: true, name: true, slug: true, status: true, verifiedBadge: true },
        },
        images: { orderBy: { sortOrder: "asc" } },
        reviews: {
          where: { status: "PUBLISHED" },
          include: { user: { select: { name: true } } },
          orderBy: { createdAt: "desc" },
          take: 20,
        },
      },
    }),
  ]);

  if (!product || product.store.status !== "ACTIVE") notFound();

  prisma.product
    .update({ where: { id: product.id }, data: { viewsCount: { increment: 1 } } })
    .catch(() => {});

  const [paidOrder, relatedProducts] = await Promise.all([
    currentUser
      ? prisma.order.findFirst({
          where: {
            buyerId: currentUser.id,
            status: "PAID",
            items: { some: { productId: product.id } },
          },
          select: { id: true },
        })
      : Promise.resolve(null),
    prisma.product.findMany({
      where: {
        categoryId: product.categoryId,
        id: { not: product.id },
        status: "PUBLISHED",
        deletedAt: null,
      },
      include: {
        store: { select: { name: true } },
        images: { where: { isCover: true }, take: 1 },
      },
      take: 3,
    }),
  ]);

  const cover = product.images[0]?.storageKey || "/images/product-ui-kit.jpg";
  const effectivePrice = product.discountPricePaise ?? product.pricePaise;
  const taxRatePct = Math.round((settings?.gstTaxBps ?? 1800) / 100);
  const isFree = product.isFree || product.pricePaise === 0;
  const offering = (product.offeringDetails as OfferingJson | null) || {};
  const actionVerb = PRODUCT_TYPE_ACTION_LABELS[product.productType] || "Buy";
  const ctaLabel = `${actionVerb} Now with Razorpay`;

  return (
    <div className="min-h-screen flex flex-col bg-[#070B14]">
      <SiteHeader user={headerUser} />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-10 space-y-12">
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Left: Product & Cosmofeed Offering Details */}
          <div className="lg:col-span-8 space-y-7 animate-fade-up">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                <Link href={`/explore?category=${product.category.slug}`} className="hover:text-white">
                  {product.category.name}
                </Link>
                <span>/</span>
                <span className="text-[#60A5FA]">
                  {PRODUCT_TYPE_LABELS[product.productType] || product.productType}
                </span>
                {isFree && (
                  <span className="px-2 py-0.5 rounded-full bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30 font-semibold">
                    FREE LEAD MAGNET
                  </span>
                )}
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold text-white">{product.title}</h1>
              <div className="flex flex-wrap items-center gap-4 text-sm text-[#94A3B8]">
                <Link
                  href={`/store/${product.store.slug}`}
                  className="inline-flex items-center gap-1.5 text-white hover:text-[#60A5FA]"
                >
                  <Store className="w-4 h-4 text-[#60A5FA]" />
                  {product.store.name}
                  {product.store.verifiedBadge && (
                    <BadgeCheck className="w-4 h-4 text-[#3B82F6]" />
                  )}
                </Link>
                <span className="flex items-center gap-1 text-[#F59E0B]">
                  <Star className="w-4 h-4 fill-current" />
                  {product.averageRating.toFixed(1)} ({product.reviewsCount} reviews)
                </span>
                <span>{product.salesCount} claims</span>
              </div>
            </div>

            {/* Cosmofeed Event / 1:1 / Community Schedule Telemetry Strip */}
            {(offering.scheduleText || offering.durationMinutes || offering.platformName || offering.seatsLabel) && (
              <div className="saas-panel border border-[#2563EB]/30 rounded-2xl p-4 grid sm:grid-cols-3 gap-3 text-xs">
                {offering.scheduleText && (
                  <div className="bg-[#0B1220] border border-[#1E293B] rounded-xl p-3 flex items-start gap-2.5">
                    <CalendarClock className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[#94A3B8]">Schedule & Time</p>
                      <p className="text-white font-semibold mt-0.5">{offering.scheduleText}</p>
                    </div>
                  </div>
                )}
                {offering.platformName && (
                  <div className="bg-[#0B1220] border border-[#1E293B] rounded-xl p-3 flex items-start gap-2.5">
                    <MessageSquareHeart className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[#94A3B8]">Access Platform</p>
                      <p className="text-white font-semibold mt-0.5">
                        {offering.platformName}
                        {offering.durationMinutes ? ` · ${offering.durationMinutes} min` : ""}
                      </p>
                    </div>
                  </div>
                )}
                {offering.seatsLabel && (
                  <div className="bg-[#0B1220] border border-[#1E293B] rounded-xl p-3 flex items-start gap-2.5">
                    <Users className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[#94A3B8]">Availability</p>
                      <p className="text-white font-semibold mt-0.5">{offering.seatsLabel}</p>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="aspect-[16/10] saas-panel border border-[#1E293B] rounded-2xl overflow-hidden">
              <Image
                src={cover}
                alt={product.title}
                width={960}
                height={600}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="saas-panel border border-[#1E293B] rounded-2xl p-6 space-y-5">
              <h2 className="text-lg font-bold text-white">About This Offering</h2>
              <p className="text-sm sm:text-base text-[#94A3B8] whitespace-pre-line leading-relaxed">
                {product.description}
              </p>

              {product.featuresList.length > 0 && (
                <div className="pt-4 border-t border-[#1E293B] space-y-2.5">
                  <h3 className="text-sm font-semibold text-white">What Is Included</h3>
                  <ul className="grid sm:grid-cols-2 gap-2.5">
                    {product.featuresList.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm text-[#94A3B8]">
                        <Check className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {(product.previewUrl || product.previewNote) && (
                <div className="p-4 rounded-xl bg-[#0B1220] border border-[#2563EB]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 text-xs">
                    <p className="font-semibold text-[#60A5FA]">Digital Preview & Sample</p>
                    {product.previewNote && (
                      <p className="text-[#94A3B8]">{product.previewNote}</p>
                    )}
                  </div>
                  {product.previewUrl && (
                    <a
                      href={product.previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-shimmer px-3.5 py-2 rounded-lg bg-[#2563EB]/20 border border-[#2563EB]/40 text-xs font-semibold text-white shrink-0 w-fit"
                    >
                      Open Live Preview →
                    </a>
                  )}
                </div>
              )}

              {Array.isArray(offering.faqItems) && offering.faqItems.length > 0 && (
                <div className="pt-4 border-t border-[#1E293B] space-y-3">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
                    <HelpCircle className="w-4 h-4 text-[#60A5FA]" />
                    Offering FAQs
                  </h3>
                  <div className="space-y-2.5">
                    {offering.faqItems.map((faq) => (
                      <div
                        key={faq.q}
                        className="bg-[#0B1220] border border-[#1E293B] rounded-xl p-3.5 space-y-1 text-xs"
                      >
                        <p className="font-semibold text-white">{faq.q}</p>
                        <p className="text-[#94A3B8]">{faq.a}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-[#1E293B] grid sm:grid-cols-2 gap-4 text-xs text-[#94A3B8]">
                <div className="bg-[#0B1220] border border-[#1E293B] rounded-xl p-3.5 space-y-1">
                  <p className="font-semibold text-white flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#60A5FA]" />
                    License Terms
                  </p>
                  <p>{product.licenseInfo}</p>
                </div>
                <div className="bg-[#0B1220] border border-[#1E293B] rounded-xl p-3.5 space-y-1">
                  <p className="font-semibold text-white">Refund Eligibility</p>
                  <p>{product.refundPolicy}</p>
                </div>
              </div>
            </div>

            <ProductReviewsClient
              productId={product.id}
              isAuthenticated={Boolean(currentUser)}
              canReview={Boolean(paidOrder)}
              initialReviews={product.reviews.map((r) => ({
                id: r.id,
                rating: r.rating,
                title: r.title,
                body: r.body,
                isVerifiedPurchase: r.isVerifiedPurchase,
                createdAt: r.createdAt.toISOString(),
                userName: r.user.name,
              }))}
            />
          </div>

          {/* Right: Checkout Box */}
          <div className="lg:col-span-4">
            <ProductCheckoutClient
              productId={product.id}
              productSlug={product.slug}
              storeSlug={product.store.slug}
              basePricePaise={effectivePrice}
              taxRatePct={taxRatePct}
              isFree={isFree}
              isAuthenticated={Boolean(currentUser)}
              alreadyPurchased={Boolean(paidOrder)}
              referralCode={sp.ref}
              expressBuy={sp.buy === "1"}
              ctaLabel={ctaLabel}
            />
          </div>
        </div>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section className="space-y-4 pt-6 border-t border-[#1E293B]">
            <h2 className="text-xl font-bold text-white">Related Digital Offerings</h2>
            <div className="grid sm:grid-cols-3 gap-6">
              {relatedProducts.map((rp) => (
                <Link
                  key={rp.id}
                  href={`/product/${rp.slug}`}
                  className="saas-panel saas-card-interactive border border-[#1E293B] hover:border-[#3B82F6]/60 rounded-xl overflow-hidden"
                >
                  <Image
                    src={rp.images[0]?.storageKey || "/images/product-ui-kit.jpg"}
                    alt={rp.title}
                    width={480}
                    height={320}
                    className="w-full h-40 object-cover border-b border-[#1E293B]"
                  />
                  <div className="p-4 space-y-1">
                    <p className="text-sm font-semibold text-white truncate">{rp.title}</p>
                    <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                      <span>{rp.store.name}</span>
                      <span className="font-bold text-white">
                        {rp.isFree || rp.pricePaise === 0
                          ? "FREE"
                          : formatCurrency(rp.discountPricePaise ?? rp.pricePaise)}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      <SiteFooter user={headerUser} />
    </div>
  );
}
