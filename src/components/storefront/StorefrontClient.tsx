"use client";

import Link from "next/link";
import Image from "next/image";
import QRCode from "qrcode";
import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  BadgeCheck,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  Flame,
  Gift,
  Globe,
  Home,
  Layers,
  LayoutGrid,
  Mail,
  MessageSquareHeart,
  Moon,
  QrCode,
  Search,
  Share2,
  Sparkles,
  Star,
  Sun,
  Users,
  X,
} from "lucide-react";
import { formatCurrency } from "@/lib/format";
import { PRODUCT_TYPE_LABELS } from "@/lib/constants";

type StorefrontProduct = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  productType: string;
  isFree: boolean;
  pricePaise: number;
  discountPricePaise: number | null;
  salesCount: number;
  averageRating: number;
  isFeatured: boolean;
  categoryName: string;
  categorySlug: string;
  coverUrl: string;
  featuresList: string[];
  offeringDetails: {
    scheduleText?: string;
    durationMinutes?: number;
    platformName?: string;
    seatsLabel?: string;
  };
};

type StorefrontBundle = {
  id: string;
  title: string;
  slug: string;
  description: string;
  bundlePricePaise: number;
  items: { title: string; slug: string; pricePaise: number }[];
};

type BioLinkItem = {
  label: string;
  url: string;
  badge?: string;
};

export function StorefrontClient({
  store,
  products,
  bundles,
  accentHex,
  initialLightMode,
}: {
  store: {
    name: string;
    slug: string;
    tagline: string | null;
    verifiedBadge: boolean;
    description: string;
    categoryName: string;
    logoKey: string | null;
    bannerKey: string | null;
    websiteUrl: string | null;
    twitterHandle: string | null;
    instagramHandle: string | null;
    youtubeHandle: string | null;
    telegramUrl: string | null;
    announcementText: string | null;
    bioLinks: BioLinkItem[];
    totalSalesCount: number;
    viewsCount: number;
    customDomainVerified: string | null;
  };
  products: StorefrontProduct[];
  bundles: StorefrontBundle[];
  accentHex: string;
  initialLightMode: boolean;
}) {
  const [lightMode, setLightMode] = useState(initialLightMode);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<string>("all");
  const [formatFilter, setFormatFilter] = useState<
    "all" | "free" | "community" | "calls" | "events"
  >("all");
  const [categoriesSheetOpen, setCategoriesSheetOpen] = useState(false);

  // Share & QR Modal
  const [shareOpen, setShareOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Lead Capture Form
  const [leadName, setLeadName] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [leadBusy, setLeadBusy] = useState(false);
  const [leadDone, setLeadDone] = useState(false);
  const [leadErr, setLeadErr] = useState<string | null>(null);

  const uniqueCategories = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of products) {
      if (!map.has(p.categorySlug)) {
        map.set(p.categorySlug, p.categoryName);
      }
    }
    return Array.from(map.entries()).map(([slug, name]) => ({ slug, name }));
  }, [products]);

  const filteredProducts = useMemo(() => {
    let list = [...products];
    if (activeTab === "trending") {
      list = list.sort((a, b) => b.salesCount - a.salesCount);
    } else if (activeTab !== "all" && activeTab !== "bundles") {
      list = list.filter((p) => p.categorySlug === activeTab);
    }

    if (formatFilter === "free") {
      list = list.filter((p) => p.isFree);
    } else if (formatFilter === "community") {
      list = list.filter((p) => p.productType === "COMMUNITY_PASS");
    } else if (formatFilter === "calls") {
      list = list.filter((p) => p.productType === "CONSULTATION");
    } else if (formatFilter === "events") {
      list = list.filter(
        (p) => p.productType === "WEBINAR_EVENT" || p.productType === "COURSE"
      );
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.summary.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q)
      );
    }
    return list;
  }, [products, activeTab, formatFilter, searchQuery]);

  async function openShareModal() {
    setShareOpen(true);
    setCopiedLink(false);
    const storeUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/store/${store.slug}`
        : `https://vaultora.local/store/${store.slug}`;
    try {
      const dataUrl = await QRCode.toDataURL(storeUrl, {
        width: 220,
        margin: 1,
        color: { dark: "#0F172A", light: "#FFFFFF" },
      });
      setQrDataUrl(dataUrl);
    } catch {
      setQrDataUrl(null);
    }
  }

  async function copyStoreLink() {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/store/${store.slug}`
        : `/store/${store.slug}`;
    await navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  async function submitLead(e: React.FormEvent) {
    e.preventDefault();
    setLeadBusy(true);
    setLeadErr(null);
    try {
      const res = await fetch("/api/store/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeSlug: store.slug,
          name: leadName,
          email: leadEmail,
          source: "NEWSLETTER",
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setLeadErr(d.error || "Could not subscribe right now.");
        return;
      }
      setLeadDone(true);
      setLeadName("");
      setLeadEmail("");
    } catch {
      setLeadErr("Network error. Please retry.");
    } finally {
      setLeadBusy(false);
    }
  }

  const surface = lightMode
    ? {
        bg: "bg-[#F8FAFC] text-[#0F172A]",
        headerBg: "bg-white/90 border-[#E2E8F0]",
        inputBg: "bg-[#F1F5F9] border-[#E2E8F0] text-[#0F172A] placeholder-[#64748B]",
        cardBg: "bg-white border-[#E2E8F0] store-card-light",
        staticCardBg: "bg-white border-[#E2E8F0]",
        chipIdle: "bg-white border-[#E2E8F0] text-[#475569] hover:border-[#94A3B8]",
        muted: "text-[#64748B]",
        heading: "text-[#0F172A]",
        tabIdle: "text-[#64748B] hover:text-[#0F172A]",
        bottomBar: "bg-white/95 border-[#E2E8F0] text-[#64748B]",
        pillBg: "bg-[#F1F5F9] border-[#E2E8F0] text-[#0F172A]",
      }
    : {
        bg: "bg-[#070B14] text-white",
        headerBg: "bg-[#070B14]/85 border-[#1E293B]",
        inputBg: "bg-[#0B1220] border-[#1E293B] text-white placeholder-[#64748B]",
        cardBg: "saas-panel saas-card-interactive border-[#1E293B]",
        staticCardBg: "saas-panel border-[#1E293B]",
        chipIdle: "bg-[#0B1220] border-[#1E293B] text-[#94A3B8] hover:text-white",
        muted: "text-[#94A3B8]",
        heading: "text-white",
        tabIdle: "text-[#94A3B8] hover:text-white",
        bottomBar: "bg-[#070B14]/95 border-[#1E293B] text-[#94A3B8]",
        pillBg: "bg-[#0B1220] border-[#1E293B] text-white",
      };

  const featuredBannerProduct = products.find((p) => p.isFeatured) || products[0];

  const hasSpecialFormats = products.some(
    (p) =>
      p.isFree ||
      p.productType === "COMMUNITY_PASS" ||
      p.productType === "CONSULTATION" ||
      p.productType === "WEBINAR_EVENT"
  );

  return (
    <div className={`min-h-screen flex flex-col pb-16 md:pb-0 transition-colors duration-200 ${surface.bg}`}>
      {/* Optional Announcement Strip (Cosmofeed / SuperProfile Promo Ticker) */}
      {store.announcementText && (
        <div
          className="text-white text-[11px] sm:text-xs font-semibold text-center py-1.5 px-3"
          style={{ backgroundColor: accentHex }}
        >
          {store.announcementText}
        </div>
      )}

      {/* Storefront Sticky Top Bar */}
      <header className={`sticky top-0 z-40 border-b backdrop-blur-xl ${surface.headerBg}`}>
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2.5 sm:gap-4">
          {/* Left: Store Logo + Name */}
          <Link href={`/store/${store.slug}`} className="flex items-center gap-2 shrink-0 group">
            {store.logoKey ? (
              <Image
                src={store.logoKey}
                alt={store.name}
                width={36}
                height={36}
                className="w-9 h-9 rounded-full object-cover border border-[#1E293B]/30 group-hover:scale-105 transition-transform"
              />
            ) : (
              <span
                className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-bold text-sm shrink-0 shadow-sm group-hover:scale-105 transition-transform"
                style={{ backgroundColor: accentHex }}
              >
                {store.name.slice(0, 2).toUpperCase()}
              </span>
            )}
            <span className={`font-bold text-sm sm:text-base hidden sm:inline-flex items-center gap-1 truncate max-w-[180px] ${surface.heading}`}>
              {store.name}
              {store.verifiedBadge && (
                <BadgeCheck className="w-4 h-4 shrink-0" style={{ color: accentHex }} />
              )}
            </span>
          </Link>

          {/* Center: Pill Search Input */}
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Search digital products"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search digital products..."
              className={`w-full h-10 pl-10 pr-4 rounded-full border text-sm focus:outline-none transition-shadow focus:ring-2 ${surface.inputBg}`}
            />
          </div>

          {/* Right: Desktop Horizontal Actions (Strictly no hamburger on Desktop site) */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <Link
              href="/explore"
              className={`px-3 py-1.5 rounded-lg text-xs lg:text-sm font-medium whitespace-nowrap ${surface.tabIdle}`}
            >
              Marketplace
            </Link>
            <Link
              href="/account/downloads"
              className={`px-3 py-1.5 rounded-lg text-xs lg:text-sm font-medium whitespace-nowrap ${surface.tabIdle}`}
            >
              My Downloads
            </Link>
            <button
              type="button"
              onClick={openShareModal}
              aria-label="Share storefront QR"
              className={`px-3 py-1.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${surface.pillBg}`}
            >
              <Share2 className="w-3.5 h-3.5" style={{ color: accentHex }} />
              Share
            </button>
            <button
              type="button"
              onClick={() => setLightMode((prev) => !prev)}
              aria-label="Toggle store theme"
              className={`p-2 rounded-full border cursor-pointer transition-transform hover:scale-105 ${surface.staticCardBg}`}
            >
              {lightMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-[#F59E0B]" />}
            </button>
          </div>

          {/* Mobile-Only Dark/Light Icon (matches reference screenshot, hidden on Desktop Site md+) */}
          <button
            type="button"
            onClick={() => setLightMode((prev) => !prev)}
            aria-label="Toggle dark or light mode"
            className={`md:hidden p-2 rounded-full border shrink-0 cursor-pointer ${surface.staticCardBg}`}
          >
            {lightMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-[#F59E0B]" />}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-3 sm:px-6 py-4 sm:py-8 space-y-5 sm:space-y-6">
        {/* Hero Promotional SuperProfile Banner */}
        <section className={`rounded-2xl border overflow-hidden relative animate-fade-up ${surface.staticCardBg}`}>
          {store.bannerKey ? (
            <div className="relative aspect-[16/7] sm:aspect-[21/6] w-full">
              <Image
                src={store.bannerKey}
                alt={`${store.name} banner`}
                fill
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-transparent flex items-end sm:items-center p-4 sm:p-8">
                <div className="max-w-xl space-y-1.5 text-white">
                  <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
                    {store.categoryName}
                  </p>
                  <h1 className="text-xl sm:text-3xl font-bold inline-flex items-center gap-1.5">
                    {store.name}
                    {store.verifiedBadge && <BadgeCheck className="w-5 h-5 text-[#60A5FA]" />}
                  </h1>
                  <p className="text-xs sm:text-sm text-white/85 line-clamp-2">
                    {store.tagline || store.description}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div
              className="p-4 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              style={{
                background: lightMode
                  ? `linear-gradient(135deg, ${accentHex}16 0%, #FFFFFF 65%, ${accentHex}08 100%)`
                  : `linear-gradient(135deg, ${accentHex}24 0%, #0B1220 75%, ${accentHex}12 100%)`,
              }}
            >
              <div className="space-y-2.5 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-white shadow-sm"
                    style={{ backgroundColor: accentHex }}
                  >
                    <Sparkles className="w-3 h-3" />
                    Official Creator Store
                  </span>
                  {store.verifiedBadge && (
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${surface.pillBg}`}>
                      <BadgeCheck className="w-3.5 h-3.5 text-[#2563EB]" />
                      Verified Creator
                    </span>
                  )}
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${surface.pillBg}`}>
                    <Users className="w-3 h-3" style={{ color: accentHex }} />
                    {store.totalSalesCount.toLocaleString("en-IN")}+ Buyers
                  </span>
                  {store.websiteUrl && (
                    <a
                      href={store.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`text-xs inline-flex items-center gap-1 hover:underline ${surface.muted}`}
                    >
                      <Globe className="w-3 h-3" />
                      Website
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={openShareModal}
                    className={`md:hidden text-xs inline-flex items-center gap-1 cursor-pointer ${surface.muted}`}
                  >
                    <QrCode className="w-3.5 h-3.5" style={{ color: accentHex }} />
                    Share QR
                  </button>
                </div>

                <div>
                  <h1 className={`text-xl sm:text-3xl font-bold inline-flex items-center gap-1.5 ${surface.heading}`}>
                    {store.name}
                  </h1>
                  {store.tagline && (
                    <p className="text-xs sm:text-sm font-medium mt-0.5" style={{ color: accentHex }}>
                      {store.tagline}
                    </p>
                  )}
                </div>
                <p className={`text-xs sm:text-sm line-clamp-2 ${surface.muted}`}>
                  {store.description}
                </p>

                {/* SuperProfile Link-in-Bio Quick Action Pills */}
                {store.bioLinks.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {store.bioLinks.map((bl) => (
                      <Link
                        key={bl.label}
                        href={bl.url}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-transform hover:-translate-y-0.5 ${surface.pillBg}`}
                      >
                        {bl.badge && (
                          <span
                            className="px-1.5 py-0.5 rounded-full text-[10px] font-bold text-white"
                            style={{ backgroundColor: accentHex }}
                          >
                            {bl.badge}
                          </span>
                        )}
                        <span>{bl.label}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 opacity-70" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {featuredBannerProduct && (
                <Link
                  href={`/product/${featuredBannerProduct.slug}`}
                  className={`shrink-0 rounded-xl border p-3 flex items-center gap-3 max-w-xs transition-transform hover:-translate-y-0.5 ${surface.staticCardBg}`}
                >
                  <Image
                    src={featuredBannerProduct.coverUrl}
                    alt={featuredBannerProduct.title}
                    width={56}
                    height={56}
                    className="w-14 h-14 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: accentHex }}>
                      Featured Drop
                    </p>
                    <p className={`text-xs font-semibold truncate ${surface.heading}`}>
                      {featuredBannerProduct.title}
                    </p>
                    <p className="text-xs font-bold" style={{ color: accentHex }}>
                      {featuredBannerProduct.isFree
                        ? "FREE"
                        : formatCurrency(
                            featuredBannerProduct.discountPricePaise ??
                              featuredBannerProduct.pricePaise
                          )}
                    </p>
                  </div>
                </Link>
              )}
            </div>
          )}
        </section>

        {/* Horizontal Filter Tabs (Products | Trending | Store Categories | Bundles) */}
        <div className="space-y-3">
          <div className={`border-b flex items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar ${lightMode ? "border-[#E2E8F0]" : "border-[#1E293B]"}`}>
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className={`pb-2.5 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                activeTab === "all"
                  ? `${surface.heading}`
                  : `border-transparent ${surface.tabIdle}`
              }`}
              style={activeTab === "all" ? { borderColor: accentHex, color: accentHex } : undefined}
            >
              Products
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("trending")}
              className={`pb-2.5 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                activeTab === "trending"
                  ? `${surface.heading}`
                  : `border-transparent ${surface.tabIdle}`
              }`}
              style={activeTab === "trending" ? { borderColor: accentHex, color: accentHex } : undefined}
            >
              Trending
            </button>

            {uniqueCategories.map((c) => (
              <button
                key={c.slug}
                type="button"
                onClick={() => setActiveTab(c.slug)}
                className={`pb-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                  activeTab === c.slug
                    ? `${surface.heading}`
                    : `border-transparent ${surface.tabIdle}`
                }`}
                style={activeTab === c.slug ? { borderColor: accentHex, color: accentHex } : undefined}
              >
                {c.name}
              </button>
            ))}

            {bundles.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab("bundles")}
                className={`pb-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                  activeTab === "bundles"
                    ? `${surface.heading}`
                    : `border-transparent ${surface.tabIdle}`
                }`}
                style={activeTab === "bundles" ? { borderColor: accentHex, color: accentHex } : undefined}
              >
                Bundles ({bundles.length})
              </button>
            )}
          </div>

          {/* Cosmofeed Offering Format Filter Pills */}
          {activeTab !== "bundles" && hasSpecialFormats && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {[
                { id: "all", label: "All Offerings" },
                { id: "free", label: "₹0 Free Drops" },
                { id: "community", label: "VIP Communities" },
                { id: "calls", label: "1:1 Calls" },
                { id: "events", label: "Webinars & Courses" },
              ].map((fmt) => {
                const active = formatFilter === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setFormatFilter(fmt.id as typeof formatFilter)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold border whitespace-nowrap transition-all cursor-pointer ${
                      active ? "text-white shadow-sm" : surface.chipIdle
                    }`}
                    style={
                      active
                        ? { backgroundColor: accentHex, borderColor: accentHex }
                        : undefined
                    }
                  >
                    {fmt.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Bundles View OR 2-Col Mobile / 3-4 Col Desktop Product Cards */}
        {activeTab === "bundles" ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {bundles.map((bundle) => {
              const sumPaise = bundle.items.reduce((s, i) => s + i.pricePaise, 0);
              return (
                <div
                  key={bundle.id}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${surface.cardBg}`}
                >
                  <div className="space-y-2">
                    <span
                      className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full text-white"
                      style={{ backgroundColor: accentHex }}
                    >
                      <Layers className="w-3 h-3" />
                      Bundle ({bundle.items.length} products)
                    </span>
                    <h2 className={`text-base font-bold ${surface.heading}`}>{bundle.title}</h2>
                    <p className={`text-xs ${surface.muted}`}>{bundle.description}</p>
                    <ul className={`text-xs space-y-1 pt-1 ${surface.muted}`}>
                      {bundle.items.map((item) => (
                        <li key={item.slug}>• {item.title}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="pt-3 border-t border-inherit flex items-center justify-between">
                    <div>
                      <span className={`text-lg font-bold ${surface.heading}`}>
                        {formatCurrency(bundle.bundlePricePaise)}
                      </span>
                      {sumPaise > bundle.bundlePricePaise && (
                        <span className="text-xs line-through text-[#94A3B8] ml-2">
                          {formatCurrency(sumPaise)}
                        </span>
                      )}
                    </div>
                    {bundle.items[0] && (
                      <Link
                        href={`/product/${bundle.items[0].slug}`}
                        className="btn-shimmer px-4 py-2 rounded-full text-xs font-semibold text-white"
                        style={{ backgroundColor: accentHex }}
                      >
                        Explore
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className={`rounded-2xl border p-10 text-center space-y-2 ${surface.staticCardBg}`}>
            <p className={`text-base font-semibold ${surface.heading}`}>No matching digital products</p>
            <p className={`text-xs ${surface.muted}`}>
              Try clearing your search or switching format tabs.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {filteredProducts.map((product) => {
              const effectivePrice = product.discountPricePaise ?? product.pricePaise;
              const discountPct =
                !product.isFree &&
                product.discountPricePaise &&
                product.pricePaise > product.discountPricePaise
                  ? Math.round(
                      ((product.pricePaise - product.discountPricePaise) / product.pricePaise) *
                        100
                    )
                  : null;

              return (
                <article
                  key={product.id}
                  className={`group rounded-2xl border overflow-hidden flex flex-col justify-between p-2.5 sm:p-3.5 ${surface.cardBg}`}
                >
                  <div>
                    <Link
                      href={`/product/${product.slug}`}
                      className="block relative aspect-square rounded-xl overflow-hidden bg-[#0B1220] mb-2.5"
                    >
                      <Image
                        src={product.coverUrl}
                        alt={product.title}
                        width={420}
                        height={420}
                        className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                      />
                      {product.isFree ? (
                        <span className="absolute top-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#22C55E] text-[#070B14] shadow-sm">
                          FREE
                        </span>
                      ) : (
                        discountPct && (
                          <span
                            className="absolute top-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded-full text-white shadow-sm"
                            style={{ backgroundColor: accentHex }}
                          >
                            -{discountPct}%
                          </span>
                        )
                      )}
                    </Link>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1 text-[10px] font-medium uppercase tracking-wide">
                        <span className={`truncate ${surface.muted}`}>
                          {PRODUCT_TYPE_LABELS[product.productType] || product.productType}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[#F59E0B] shrink-0">
                          <Star className="w-2.5 h-2.5 fill-current" />
                          {product.averageRating.toFixed(1)}
                        </span>
                      </div>

                      <Link href={`/product/${product.slug}`}>
                        <h2
                          className={`text-xs sm:text-sm font-semibold leading-snug line-clamp-2 ${surface.heading}`}
                        >
                          {product.title}
                        </h2>
                      </Link>

                      {product.offeringDetails?.scheduleText ? (
                        <p className={`text-[11px] truncate inline-flex items-center gap-1 ${surface.muted}`}>
                          <CalendarClock className="w-3 h-3 shrink-0" style={{ color: accentHex }} />
                          <span className="truncate">{product.offeringDetails.scheduleText}</span>
                        </p>
                      ) : product.offeringDetails?.platformName ? (
                        <p className={`text-[11px] truncate inline-flex items-center gap-1 ${surface.muted}`}>
                          <MessageSquareHeart className="w-3 h-3 shrink-0" style={{ color: accentHex }} />
                          <span className="truncate">{product.offeringDetails.platformName}</span>
                        </p>
                      ) : product.featuresList[0] ? (
                        <p className={`text-[11px] truncate ${surface.muted}`}>
                          ✓ {product.featuresList[0]}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="pt-2.5 space-y-2.5">
                    <div className="flex items-baseline gap-2">
                      <span className={`text-base sm:text-lg font-bold ${surface.heading}`}>
                        {product.isFree ? "₹0 Free" : formatCurrency(effectivePrice)}
                      </span>
                      {!product.isFree && product.discountPricePaise && (
                        <span className="text-xs text-[#94A3B8] line-through">
                          {formatCurrency(product.pricePaise)}
                        </span>
                      )}
                    </div>

                    {/* Two Side-by-Side Buttons: Buy & Page */}
                    <div className="grid grid-cols-2 gap-2">
                      <Link
                        href={`/product/${product.slug}?buy=1`}
                        className="btn-shimmer h-8 sm:h-9 rounded-full text-xs font-semibold text-white flex items-center justify-center shadow-sm"
                        style={{ backgroundColor: accentHex }}
                      >
                        {product.isFree ? "Free" : "Buy"}
                      </Link>
                      <Link
                        href={`/product/${product.slug}`}
                        className="btn-shimmer h-8 sm:h-9 rounded-full text-xs font-semibold text-white flex items-center justify-center shadow-sm"
                        style={{ backgroundColor: accentHex }}
                      >
                        Page
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* SuperProfile / Cosmofeed Free Resource & Newsletter Opt-In Strip */}
        <section className={`rounded-2xl border p-5 sm:p-7 ${surface.staticCardBg}`}>
          <div className="grid md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-6 space-y-1.5">
              <span
                className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"
                style={{ color: accentHex }}
              >
                <Gift className="w-3.5 h-3.5" />
                Free Creator Drops & Updates
              </span>
              <h2 className={`text-lg sm:text-xl font-bold ${surface.heading}`}>
                Join {store.name}&apos;s Inner Circle
              </h2>
              <p className={`text-xs sm:text-sm ${surface.muted}`}>
                Receive early discounts, workshop reminders, and free digital templates straight from the creator.
              </p>
            </div>

            <div className="md:col-span-6">
              {leadDone ? (
                <div className="rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/10 p-4 flex items-center gap-3 text-xs sm:text-sm text-[#22C55E] font-medium">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>You&apos;re subscribed! Watch your inbox for {store.name}&apos;s next drop.</span>
                </div>
              ) : (
                <form onSubmit={submitLead} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={leadName}
                    onChange={(e) => setLeadName(e.target.value)}
                    placeholder="Your name"
                    className={`h-10 px-3.5 rounded-xl border text-xs sm:text-sm flex-1 ${surface.inputBg}`}
                  />
                  <input
                    type="email"
                    required
                    value={leadEmail}
                    onChange={(e) => setLeadEmail(e.target.value)}
                    placeholder="you@email.com"
                    className={`h-10 px-3.5 rounded-xl border text-xs sm:text-sm flex-1 ${surface.inputBg}`}
                  />
                  <button
                    type="submit"
                    disabled={leadBusy}
                    className="btn-shimmer h-10 px-5 rounded-xl text-xs sm:text-sm font-semibold text-white shrink-0 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    style={{ backgroundColor: accentHex }}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    {leadBusy ? "Joining..." : "Subscribe"}
                  </button>
                </form>
              )}
              {leadErr && (
                <p className="text-xs text-[#EF4444] mt-1.5">{leadErr}</p>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Mobile-Only Bottom Navigation Bar (Strictly hidden on Desktop Site md+) */}
      <nav
        aria-label="Store mobile navigation"
        className={`md:hidden fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur-md grid grid-cols-4 h-14 ${surface.bottomBar}`}
      >
        <button
          type="button"
          onClick={() => {
            setActiveTab("all");
            setFormatFilter("all");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="flex flex-col items-center justify-center text-[11px] gap-0.5 cursor-pointer"
          style={activeTab === "all" ? { color: accentHex } : undefined}
        >
          <Home className="w-4 h-4" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("trending")}
          className="flex flex-col items-center justify-center text-[11px] gap-0.5 cursor-pointer"
          style={activeTab === "trending" ? { color: accentHex } : undefined}
        >
          <Flame className="w-4 h-4" />
          <span>Trending</span>
        </button>

        <button
          type="button"
          onClick={() => setLightMode((prev) => !prev)}
          className="flex flex-col items-center justify-center text-[11px] gap-0.5 cursor-pointer"
        >
          {lightMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-[#F59E0B]" />}
          <span>{lightMode ? "Dark Mode" : "Light Mode"}</span>
        </button>

        <button
          type="button"
          onClick={() => setCategoriesSheetOpen(true)}
          className="flex flex-col items-center justify-center text-[11px] gap-0.5 cursor-pointer"
        >
          <LayoutGrid className="w-4 h-4" />
          <span>Categories</span>
        </button>
      </nav>

      {/* Mobile Categories Drawer Sheet */}
      {categoriesSheetOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-black/60 flex items-end">
          <div className={`animate-sheet-up w-full rounded-t-2xl border-t p-5 space-y-3 ${surface.staticCardBg}`}>
            <div className="flex items-center justify-between">
              <h3 className={`font-bold text-base ${surface.heading}`}>Store Categories</h3>
              <button
                type="button"
                onClick={() => setCategoriesSheetOpen(false)}
                aria-label="Close categories"
                className="p-1.5 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("all");
                  setFormatFilter("all");
                  setCategoriesSheetOpen(false);
                }}
                className="px-3 py-2.5 rounded-xl border border-inherit text-xs font-semibold text-left"
              >
                All Products ({products.length})
              </button>
              {uniqueCategories.map((c) => (
                <button
                  key={c.slug}
                  type="button"
                  onClick={() => {
                    setActiveTab(c.slug);
                    setCategoriesSheetOpen(false);
                  }}
                  className="px-3 py-2.5 rounded-xl border border-inherit text-xs font-semibold text-left"
                >
                  {c.name}
                </button>
              ))}
              {bundles.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("bundles");
                    setCategoriesSheetOpen(false);
                  }}
                  className="px-3 py-2.5 rounded-xl border border-inherit text-xs font-semibold text-left"
                >
                  Bundles ({bundles.length})
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Share Storefront & Local QR Code Modal */}
      {shareOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`animate-sheet-up max-w-sm w-full rounded-2xl border p-6 space-y-4 ${surface.staticCardBg}`}>
            <div className="flex items-center justify-between">
              <h3 className={`font-bold text-base ${surface.heading}`}>
                Share {store.name}
              </h3>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                aria-label="Close share dialog"
                className="p-1.5 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {qrDataUrl && (
              <div className="bg-white rounded-xl p-4 flex justify-center border border-[#E2E8F0]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qrDataUrl} alt={`${store.name} QR Code`} className="w-44 h-44" />
              </div>
            )}
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={`/store/${store.slug}`}
                className={`flex-1 h-9 px-3 rounded-lg border text-xs font-mono ${surface.inputBg}`}
              />
              <button
                type="button"
                onClick={copyStoreLink}
                className="h-9 px-3 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                style={{ backgroundColor: accentHex }}
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLink ? "Copied" : "Copy"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
