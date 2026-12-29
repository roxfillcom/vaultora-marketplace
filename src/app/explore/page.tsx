import Link from "next/link";
import Image from "next/image";
import { Search, Star } from "lucide-react";
import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { formatCurrency } from "@/lib/format";
import { PRODUCT_TYPE_LABELS } from "@/lib/constants";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Explore Digital Products",
  description: "Search and filter verified digital products, templates, courses, e-books, and software on Vaultora.",
};

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    category?: string;
    price?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  const sp = await searchParams;
  const q = sp.q?.trim() || "";
  const categorySlug = sp.category?.trim() || "";
  const priceBand = sp.price || "all";
  const sort = sp.sort || "popular";
  const page = Math.max(1, Number(sp.page || 1) || 1);
  const perPage = 9;

  const where: Prisma.ProductWhereInput = {
    status: "PUBLISHED",
    deletedAt: null,
    store: { status: "ACTIVE" },
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { summary: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(categorySlug ? { category: { slug: categorySlug } } : {}),
    ...(priceBand === "under1000"
      ? { pricePaise: { lte: 100000 } }
      : priceBand === "1000to2500"
        ? { pricePaise: { gt: 100000, lte: 250000 } }
        : priceBand === "above2500"
          ? { pricePaise: { gt: 250000 } }
          : {}),
  };

  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    sort === "newest"
      ? [{ createdAt: "desc" }]
      : sort === "price_asc"
        ? [{ pricePaise: "asc" }]
        : sort === "price_desc"
          ? [{ pricePaise: "desc" }]
          : sort === "rating"
            ? [{ averageRating: "desc" }, { salesCount: "desc" }]
            : [{ isFeatured: "desc" }, { salesCount: "desc" }];

  const [user, categories, products, totalCount] = await Promise.all([
    getHeaderUserSummary(),
    prisma.productCategory.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.product.findMany({
      where,
      include: {
        store: { select: { name: true, slug: true } },
        category: { select: { name: true, slug: true } },
        images: { where: { isCover: true }, take: 1 },
      },
      orderBy,
      skip: (page - 1) * perPage,
      take: perPage,
    }),
    prisma.product.count({ where }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / perPage));

  return (
    <div className="min-h-screen flex flex-col bg-[#070B14]">
      <SiteHeader user={user} />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-10 space-y-8">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-white">Explore Digital Products</h1>
          <p className="text-sm text-[#94A3B8]">
            {totalCount} verified digital product{totalCount === 1 ? "" : "s"} from independent creator storefronts
          </p>
        </div>

        {/* Search & Filter Form */}
        <form
          method="GET"
          action="/explore"
          className="bg-[#101A2B] border border-[#1E293B] rounded-2xl p-4 grid sm:grid-cols-2 lg:grid-cols-5 gap-3"
        >
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-3" />
            <input
              type="text"
              name="q"
              defaultValue={q}
              placeholder="Search templates, e-books, courses, audio..."
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            />
          </div>

          <select
            name="category"
            defaultValue={categorySlug}
            className="h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug} className="bg-[#0B1220]">
                {c.name}
              </option>
            ))}
          </select>

          <select
            name="price"
            defaultValue={priceBand}
            className="h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
          >
            <option value="all">Any Price</option>
            <option value="under1000">Up to ₹1,000</option>
            <option value="1000to2500">₹1,000 – ₹2,500</option>
            <option value="above2500">Above ₹2,500</option>
          </select>

          <div className="flex gap-2">
            <select
              name="sort"
              defaultValue={sort}
              className="flex-1 h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            >
              <option value="popular">Popular</option>
              <option value="newest">New Arrivals</option>
              <option value="rating">Top Rated</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
            <button
              type="submit"
              className="px-4 h-10 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] text-white text-sm font-semibold cursor-pointer"
            >
              Apply
            </button>
          </div>
        </form>

        {/* Product Grid */}
        {products.length === 0 ? (
          <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-10 text-center space-y-3">
            <p className="text-base font-semibold text-white">No matching products found</p>
            <p className="text-sm text-[#94A3B8]">
              Try clearing filters or browsing another category.
            </p>
            <Link
              href="/explore"
              className="inline-block px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold"
            >
              Reset Filters
            </Link>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product) => {
              const cover = product.images[0]?.storageKey || "/images/product-ui-kit.jpg";
              const effectivePrice = product.discountPricePaise ?? product.pricePaise;
              const isFree = product.isFree || product.pricePaise === 0;
              return (
                <Link
                  key={product.id}
                  href={`/product/${product.slug}`}
                  className="group saas-panel saas-card-interactive border border-[#1E293B] hover:border-[#3B82F6]/60 rounded-2xl overflow-hidden flex flex-col"
                >
                  <div className="relative aspect-[4/3] bg-[#0B1220] border-b border-[#1E293B] overflow-hidden">
                    <Image
                      src={cover}
                      alt={product.title}
                      width={640}
                      height={480}
                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                    />
                    {isFree && (
                      <span className="absolute top-3 left-3 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#22C55E] text-[#070B14]">
                        FREE DROP
                      </span>
                    )}
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                        <span>{product.category.name}</span>
                        <span className="text-[#60A5FA]">
                          {PRODUCT_TYPE_LABELS[product.productType] || product.productType}
                        </span>
                      </div>
                      <h2 className="text-base font-semibold text-white group-hover:text-[#60A5FA] line-clamp-1">
                        {product.title}
                      </h2>
                      <p className="text-sm text-[#94A3B8] line-clamp-2">
                        {product.summary}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-[#1E293B] flex items-center justify-between">
                      <div>
                        <p className="text-xs text-[#94A3B8]">{product.store.name}</p>
                        <p className="text-xs text-[#F59E0B] flex items-center gap-1 mt-0.5">
                          <Star className="w-3.5 h-3.5 fill-current" />
                          {product.averageRating.toFixed(1)} · {product.salesCount} claims
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-base font-bold text-white">
                          {isFree ? "FREE" : formatCurrency(effectivePrice)}
                        </span>
                        {!isFree && product.discountPricePaise && (
                          <p className="text-xs text-[#64748B] line-through">
                            {formatCurrency(product.pricePaise)}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-4">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <Link
                key={p}
                href={`/explore?q=${encodeURIComponent(q)}&category=${encodeURIComponent(categorySlug)}&price=${priceBand}&sort=${sort}&page=${p}`}
                className={`w-9 h-9 rounded-lg flex items-center justify-center text-sm font-medium border ${
                  p === page
                    ? "bg-[#2563EB] border-[#2563EB] text-white"
                    : "bg-[#101A2B] border-[#1E293B] text-[#94A3B8] hover:text-white"
                }`}
              >
                {p}
              </Link>
            ))}
          </div>
        )}
      </main>

      <SiteFooter user={user} />
    </div>
  );
}
