import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  Check,
  CreditCard,
  FileDown,
  Gift,
  Layers,
  MessageSquareHeart,
  Sparkles,
  Star,
  Store,
  TrendingUp,
  Zap,
  ShieldCheck,
} from "lucide-react";
import { prisma } from "@/server/db/prisma";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { FaqAccordion } from "@/components/marketplace/FaqAccordion";
import {
  AnimatedCounter,
  CapabilityMarquee,
  CreatorToolkitShowcase,
  Reveal,
} from "@/components/ui/MotionPrimitives";
import { formatCurrency } from "@/lib/format";
import { PRODUCT_TYPE_LABELS } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [user, categories, featuredProducts, popularStores, plans, counts] =
    await Promise.all([
      getHeaderUserSummary(),
      prisma.productCategory.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        take: 10,
      }),
      prisma.product.findMany({
        where: { status: "PUBLISHED", deletedAt: null },
        include: {
          store: { select: { name: true, slug: true, verifiedBadge: true } },
          category: { select: { name: true, slug: true } },
          images: { where: { isCover: true }, take: 1 },
        },
        orderBy: [{ isFeatured: "desc" }, { salesCount: "desc" }],
        take: 6,
      }),
      prisma.store.findMany({
        where: { status: "ACTIVE" },
        include: {
          category: { select: { name: true } },
          _count: { select: { products: { where: { status: "PUBLISHED" } } } },
        },
        orderBy: [{ isFeatured: "desc" }, { viewsCount: "desc" }],
        take: 6,
      }),
      prisma.subscriptionPlan.findMany({
        where: { isActive: true },
        orderBy: { monthlyPricePaise: "asc" },
      }),
      Promise.all([
        prisma.store.count({ where: { status: "ACTIVE" } }),
        prisma.product.count({ where: { status: "PUBLISHED", deletedAt: null } }),
        prisma.product.aggregate({
          where: { status: "PUBLISHED", deletedAt: null },
          _sum: { salesCount: true },
        }),
      ]),
    ]);

  const [activeStoreCount, activeProductCount, salesSum] = counts;
  const totalSalesDeliveries = salesSum._sum.salesCount ?? 0;

  const createStoreHref = !user
    ? "/login?next=/seller/onboarding"
    : user.hasStore
      ? "/seller/dashboard"
      : "/seller/onboarding";

  const createStoreLabel = user?.hasStore ? "Open Your Store" : "Create Your Store";

  return (
    <div className="min-h-screen flex flex-col bg-[#070B14]">
      <SiteHeader user={user} />

      <main className="flex-1">
        {/* 1. Hero Section with Atmospheric Lighting & Kinetic Previews */}
        <section className="saas-hero-glow border-b border-[#1E293B] relative overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-20 grid lg:grid-cols-12 gap-10 items-center">
            <Reveal className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#101A2B] border border-[#1E293B] text-xs font-semibold text-[#60A5FA]">
                <Sparkles className="w-3.5 h-3.5" />
                Creator Commerce · SuperProfile · Affiliate OS
              </div>
              <h1 className="text-3xl sm:text-5xl font-bold text-white leading-[1.1] tracking-tight">
                Create Your Store. Sell Digital Products. Earn More.
              </h1>
              <p className="text-base sm:text-lg text-[#94A3B8] max-w-xl leading-relaxed">
                Launch a high-converting SuperProfile storefront, monetize locked Telegram
                communities, 1:1 calls, paid webinars, and ₹0 lead magnets with Razorpay &
                automated affiliate splits.
              </p>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <Link
                  href={createStoreHref}
                  className="btn-shimmer inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#2563EB] hover:bg-[#3B82F6] text-white font-semibold text-sm shadow-lg shadow-[#2563EB]/30"
                >
                  {createStoreLabel}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/store/aarav-ui-studio"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#101A2B] hover:bg-[#142136] border border-[#1E293B] hover:border-[#3B82F6]/50 text-white font-semibold text-sm transition-all"
                >
                  Preview Creator Store
                </Link>
                <Link
                  href="/explore"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-transparent hover:bg-[#0B1220] border border-[#1E293B] text-[#94A3B8] hover:text-white font-semibold text-sm transition-colors"
                >
                  Explore Catalog
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-5 border-t border-[#1E293B] text-xs sm:text-sm">
                <div>
                  <p className="text-lg sm:text-xl font-bold text-white">
                    <AnimatedCounter value={activeStoreCount} suffix="+" />
                  </p>
                  <p className="text-[#94A3B8]">Verified Creator Stores</p>
                </div>
                <div>
                  <p className="text-lg sm:text-xl font-bold text-white">
                    <AnimatedCounter value={activeProductCount} />
                  </p>
                  <p className="text-[#94A3B8]">Published Drops & Calls</p>
                </div>
                <div>
                  <p className="text-lg sm:text-xl font-bold text-[#22C55E]">
                    <AnimatedCounter value={totalSalesDeliveries} suffix="+" />
                  </p>
                  <p className="text-[#94A3B8]">Verified Deliveries</p>
                </div>
              </div>
            </Reveal>

            <Reveal delayMs={120} className="lg:col-span-6">
              <div className="relative">
                <div className="saas-panel border border-[#1E293B] rounded-2xl p-2.5 shadow-2xl animate-float-slow">
                  <Image
                    src="/images/hero-dashboard.jpg"
                    alt="Vaultora creator analytics and digital storefront dashboard preview"
                    width={1280}
                    height={720}
                    priority
                    className="w-full h-auto rounded-xl border border-[#1E293B]"
                  />
                </div>

                {/* Tactile Floating Feature Strip */}
                <div className="mt-4 grid grid-cols-3 gap-2.5 text-xs">
                  <div className="saas-panel border border-[#1E293B] rounded-xl px-3 py-2.5 flex items-center gap-2">
                    <MessageSquareHeart className="w-4 h-4 text-[#60A5FA] shrink-0" />
                    <span className="text-white font-medium truncate">Telegram VIP</span>
                  </div>
                  <div className="saas-panel border border-[#1E293B] rounded-xl px-3 py-2.5 flex items-center gap-2">
                    <CalendarClock className="w-4 h-4 text-[#22C55E] shrink-0" />
                    <span className="text-white font-medium truncate">1:1 & Webinars</span>
                  </div>
                  <div className="saas-panel border border-[#1E293B] rounded-xl px-3 py-2.5 flex items-center gap-2">
                    <Gift className="w-4 h-4 text-[#F59E0B] shrink-0" />
                    <span className="text-white font-medium truncate">₹0 Lead Drops</span>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Continuous Marquee Ribbon */}
        <CapabilityMarquee />

        {/* 2. Interactive Cosmofeed & SuperProfile Suite Showcase */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-b border-[#1E293B]">
          <Reveal className="max-w-2xl mb-8 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#60A5FA]">
              SuperProfile & Cosmofeed Creator Stack
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              Monetize Everything From Digital Kits to Live Cohorts
            </h2>
            <p className="text-sm text-[#94A3B8]">
              Switch modules below to inspect how creators sell links, communities, 1:1 bookings, and free lead magnets out of one unified storefront.
            </p>
          </Reveal>
          <CreatorToolkitShowcase />
        </section>

        {/* 3. How It Works */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-b border-[#1E293B]">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#60A5FA] mb-2">
              How It Works
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              From Unified Buyer to SuperProfile Owner in Minutes
            </h2>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                step: "01",
                icon: Store,
                title: "Register One Unified Account",
                desc: "Every visitor starts with a streamlined Buyer dashboard and can unlock Creator Store & Affiliate partner tools on the same login.",
              },
              {
                step: "02",
                icon: Layers,
                title: "Build Link-in-Bio + Offerings",
                desc: "Customize Light/Dark mode, add bio links, upload digital files, configure locked Telegram VIP groups, 1:1 calls, webinars, and ₹0 lead magnets.",
              },
              {
                step: "03",
                icon: TrendingUp,
                title: "Collect Razorpay & Scale via Affiliates",
                desc: "Automated UPI/Card checkout calculates GST, platform fee, and tracked affiliate splits directly inside an immutable double-entry ledger.",
              },
            ].map((s, idx) => {
              const Icon = s.icon;
              return (
                <Reveal
                  key={s.step}
                  delayMs={idx * 80}
                  className="saas-panel saas-card-interactive border border-[#1E293B] rounded-xl p-6 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-semibold text-[#60A5FA] bg-[#2563EB]/15 px-2.5 py-1 rounded-md border border-[#2563EB]/30">
                      STEP {s.step}
                    </span>
                    <Icon className="w-4 h-4 text-[#60A5FA]" />
                  </div>
                  <h3 className="text-lg font-semibold text-white">{s.title}</h3>
                  <p className="text-sm text-[#94A3B8]">{s.desc}</p>
                </Reveal>
              );
            })}
          </div>
        </section>

        {/* 4. Featured Digital Products & Offerings */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-b border-[#1E293B]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#60A5FA] mb-1">
                Marketplace Catalog
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">
                Trending Digital Products & Creator Passes
              </h2>
            </div>
            <Link
              href="/explore"
              className="text-sm font-medium text-[#60A5FA] hover:text-white inline-flex items-center gap-1.5"
            >
              Browse all products
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredProducts.map((product, idx) => {
              const cover =
                product.images[0]?.storageKey || "/images/product-ui-kit.jpg";
              const effectivePrice =
                product.discountPricePaise ?? product.pricePaise;
              const isFree = product.isFree || product.pricePaise === 0;
              return (
                <Reveal key={product.id} delayMs={idx * 60}>
                  <Link
                    href={`/product/${product.slug}`}
                    className="group saas-panel saas-card-interactive border border-[#1E293B] hover:border-[#3B82F6]/60 rounded-2xl overflow-hidden flex flex-col h-full"
                  >
                    <div className="relative aspect-[4/3] bg-[#0B1220] overflow-hidden border-b border-[#1E293B]">
                      <Image
                        src={cover}
                        alt={product.title}
                        width={640}
                        height={480}
                        className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                      />
                      {isFree ? (
                        <span className="absolute top-3 left-3 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#22C55E] text-[#070B14]">
                          FREE DROP
                        </span>
                      ) : product.discountPricePaise &&
                        product.pricePaise > product.discountPricePaise ? (
                        <span className="absolute top-3 left-3 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#2563EB] text-white">
                          -{Math.round(((product.pricePaise - product.discountPricePaise) / product.pricePaise) * 100)}%
                        </span>
                      ) : null}
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
                          <span>{product.category.name}</span>
                          <span className="px-2 py-0.5 rounded bg-[#0B1220] border border-[#1E293B] text-[#60A5FA]">
                            {PRODUCT_TYPE_LABELS[product.productType] ||
                              product.productType}
                          </span>
                        </div>
                        <h3 className="text-base font-semibold text-white group-hover:text-[#60A5FA] transition-colors line-clamp-1">
                          {product.title}
                        </h3>
                        <p className="text-sm text-[#94A3B8] line-clamp-2">
                          {product.summary}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#1E293B] flex items-center justify-between">
                        <div>
                          <p className="text-xs text-[#94A3B8] inline-flex items-center gap-1">
                            by {product.store.name}
                            {product.store.verifiedBadge && (
                              <BadgeCheck className="w-3.5 h-3.5 text-[#3B82F6]" />
                            )}
                          </p>
                          <div className="flex items-center gap-1 text-xs text-[#F59E0B] mt-0.5">
                            <Star className="w-3.5 h-3.5 fill-current" />
                            <span>{product.averageRating.toFixed(1)}</span>
                            <span className="text-[#64748B]">
                              ({product.salesCount} claims)
                            </span>
                          </div>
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
                </Reveal>
              );
            })}
          </div>
        </section>

        {/* 5. Popular Creator SuperProfiles */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-b border-[#1E293B]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#60A5FA] mb-1">
                Verified Creator Storefronts
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">
                Popular Stores & Link-in-Bio Hubs
              </h2>
            </div>
            <Link
              href="/stores"
              className="text-sm font-medium text-[#60A5FA] hover:text-white inline-flex items-center gap-1.5"
            >
              Discover all stores
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {popularStores.map((store, idx) => (
              <Reveal key={store.id} delayMs={idx * 70}>
                <Link
                  href={`/store/${store.slug}`}
                  className="block saas-panel saas-card-interactive border border-[#1E293B] hover:border-[#3B82F6]/60 rounded-2xl p-6 space-y-4 h-full"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="w-11 h-11 rounded-xl bg-[#2563EB]/20 border border-[#2563EB]/30 flex items-center justify-center text-[#60A5FA] font-bold text-base shrink-0">
                      {store.name.slice(0, 2).toUpperCase()}
                    </div>
                    <span className="text-xs text-[#94A3B8] bg-[#0B1220] border border-[#1E293B] px-2.5 py-1 rounded-full">
                      {store._count.products} offerings
                    </span>
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-white inline-flex items-center gap-1.5">
                      {store.name}
                      {store.verifiedBadge && (
                        <BadgeCheck className="w-4 h-4 text-[#3B82F6]" />
                      )}
                    </h3>
                    <p className="text-xs text-[#60A5FA] mt-0.5">
                      /store/{store.slug}
                    </p>
                    <p className="text-sm text-[#94A3B8] mt-2 line-clamp-2">
                      {store.tagline || store.description}
                    </p>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>

        {/* 6. Explore Categories */}
        <section
          id="categories"
          className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-b border-[#1E293B]"
        >
          <div className="max-w-2xl mb-8">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#60A5FA] mb-1">
              Taxonomy
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              Explore Digital Categories
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/explore?category=${cat.slug}`}
                className="saas-card-interactive bg-[#0B1220] hover:bg-[#101A2B] border border-[#1E293B] hover:border-[#3B82F6]/50 rounded-xl p-4"
              >
                <p className="text-sm font-semibold text-white">{cat.name}</p>
                <p className="text-xs text-[#94A3B8] mt-1 line-clamp-2">
                  {cat.description}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* 7. Start Selling + 8. Affiliate Marketing Introduction */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-b border-[#1E293B]">
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="saas-panel saas-card-interactive border border-[#1E293B] rounded-2xl p-8 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#60A5FA]">
                  For Creators & Builders
                </span>
                <h2 className="text-2xl font-bold text-white">
                  Launch Your Own Storefront Without Starting Over
                </h2>
                <p className="text-sm text-[#94A3B8]">
                  Upgrade your existing Buyer account to Creator Store mode in one step—preserving
                  receipts and downloads while unlocking full SuperProfile bio links, bundles, and coupons.
                </p>
              </div>
              <Link
                href={createStoreHref}
                className="btn-shimmer inline-flex items-center gap-2 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#3B82F6] px-5 py-3 rounded-xl w-fit"
              >
                {user?.hasStore ? "Open Your Store" : "Start Selling Now"}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="saas-panel saas-card-interactive border border-[#1E293B] rounded-2xl p-8 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#22C55E]">
                  Affiliate Marketing Network
                </span>
                <h2 className="text-2xl font-bold text-white">
                  Promote Digital Products & Earn Transparent Commissions
                </h2>
                <p className="text-sm text-[#94A3B8]">
                  Discover high-converting products with seller-configured commission rates (10%–50%+),
                  generate tracked referral links, and monitor ledger payouts in real time.
                </p>
              </div>
              <Link
                href="/affiliate-program"
                className="inline-flex items-center gap-2 text-sm font-semibold text-white bg-[#0B1220] hover:bg-[#142136] border border-[#1E293B] px-5 py-3 rounded-xl w-fit transition-colors"
              >
                Explore Affiliate Program
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* 9. Platform Architecture */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-b border-[#1E293B]">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#60A5FA] mb-1">
              Platform Architecture
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              Built for Financial Accuracy & Security
            </h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: <CreditCard className="w-5 h-5 text-[#60A5FA]" />,
                title: "Razorpay Verification",
                text: "Server-side order creation, HMAC signature verification, and idempotent webhook reconciliation.",
              },
              {
                icon: <FileDown className="w-5 h-5 text-[#60A5FA]" />,
                title: "Signed Private Downloads",
                text: "Files validated by actual binary signature and streamed via short-lived authorized tokens.",
              },
              {
                icon: <Layers className="w-5 h-5 text-[#60A5FA]" />,
                title: "Append-Only Ledger",
                text: "Pending, available, withdrawn, tax, and platform fee balances derived from immutable entries.",
              },
              {
                icon: <ShieldCheck className="w-5 h-5 text-[#60A5FA]" />,
                title: "Defense-in-Depth RBAC",
                text: "Argon2id passwords, TOTP MFA, tenant store isolation, and tamper-evident admin audit logs.",
              },
            ].map((feat) => (
              <div
                key={feat.title}
                className="saas-card-interactive bg-[#0B1220] border border-[#1E293B] rounded-xl p-5 space-y-2.5"
              >
                {feat.icon}
                <h3 className="text-base font-semibold text-white">
                  {feat.title}
                </h3>
                <p className="text-sm text-[#94A3B8]">{feat.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 10. Pricing Plans */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-b border-[#1E293B]">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#60A5FA] mb-1">
              Transparent Pricing
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              Plans Built to Scale With Your Store
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {plans.map((plan) => {
              const features = Array.isArray(plan.featuresJson)
                ? (plan.featuresJson as string[])
                : [];
              const highlight = plan.code === "PRO";
              return (
                <div
                  key={plan.id}
                  className={`saas-card-interactive rounded-2xl p-6 border flex flex-col justify-between gap-6 ${
                    highlight
                      ? "saas-panel border-[#2563EB] shadow-xl shadow-[#2563EB]/10"
                      : "bg-[#0B1220] border-[#1E293B]"
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-bold text-white">
                        {plan.name}
                      </h3>
                      {highlight && (
                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-[#2563EB]/20 text-[#60A5FA] border border-[#2563EB]/40">
                          Most Popular
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="text-3xl font-bold text-white">
                        {plan.monthlyPricePaise === 0
                          ? "₹0"
                          : formatCurrency(plan.monthlyPricePaise)}
                      </span>
                      <span className="text-sm text-[#94A3B8]"> / month</span>
                    </div>
                    <p className="text-sm text-[#94A3B8]">{plan.description}</p>
                    <ul className="space-y-2.5 pt-2">
                      {features.map((f) => (
                        <li
                          key={f}
                          className="flex items-start gap-2 text-sm text-[#94A3B8]"
                        >
                          <Check className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href={createStoreHref}
                    className={`btn-shimmer text-center py-2.5 px-4 rounded-xl text-sm font-semibold ${
                      highlight
                        ? "bg-[#2563EB] hover:bg-[#3B82F6] text-white"
                        : "bg-[#101A2B] hover:bg-[#142136] text-white border border-[#1E293B]"
                    }`}
                  >
                    <Zap className="w-4 h-4 inline mr-1.5" />
                    Get Started with {plan.name}
                  </Link>
                </div>
              );
            })}
          </div>
        </section>

        {/* 11. FAQs */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6 py-16">
          <div className="text-center mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#60A5FA] mb-1">
              Questions & Answers
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              Frequently Asked Questions
            </h2>
          </div>
          <FaqAccordion />
        </section>
      </main>

      {/* 12. Multi-column Footer */}
      <SiteFooter user={user} />
    </div>
  );
}
