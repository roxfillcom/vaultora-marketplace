"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Gift,
  Layers,
  Lock,
  MessageSquareHeart,
  Sparkles,
  TrendingUp,
  Users,
  Video,
} from "lucide-react";

export function Reveal({
  children,
  delayMs = 0,
  className = "",
}: {
  children: ReactNode;
  delayMs?: number;
  className?: string;
}) {
  return (
    <div
      className={`animate-fade-up ${className}`}
      style={{ animationDelay: `${delayMs}ms` }}
    >
      {children}
    </div>
  );
}

export function AnimatedCounter({
  value,
  prefix = "",
  suffix = "",
  indianFormat = true,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  indianFormat?: boolean;
}) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || value <= 0) {
      return;
    }

    const start = Math.round(value * 0.72);
    const duration = 620;
    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(start + (value - start) * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value]);

  const formatted = indianFormat
    ? display.toLocaleString("en-IN")
    : display.toLocaleString("en-US");

  return (
    <span className="tabular-nums">
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

const CAPABILITY_ITEMS = [
  "SuperProfile Link-in-Bio Storefronts",
  "₹0 Free Lead Magnets & Email CRM",
  "Locked Telegram & VIP Communities",
  "1:1 Coaching & Strategy Bookings",
  "Live Paid Webinars & Workshops",
  "Razorpay Instant UPI & Card Split",
  "Private 60s Signed Asset Delivery",
  "Built-In Affiliate Commission Ledger",
  "One-Click Discount Product Bundles",
];

export function CapabilityMarquee() {
  return (
    <div className="w-full overflow-hidden border-y border-[#1E293B] bg-[#0B1220]/70 py-3">
      <div className="flex w-max animate-marquee gap-8 whitespace-nowrap">
        {[...CAPABILITY_ITEMS, ...CAPABILITY_ITEMS].map((item, idx) => (
          <span
            key={`${item}-${idx}`}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#94A3B8]"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#3B82F6]" />
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

const SUITE_MODULES = [
  {
    id: "superprofile",
    badge: "SuperProfile Engine",
    title: "Link-in-Bio + Instant Buy Storefront",
    description:
      "Convert social bio visitors with one mobile-first storefront: Light & Dark toggle, quick links, promo drops, and one-tap Buy + Page cards.",
    icon: Layers,
    highlights: [
      "Side-by-side Buy & Page pill CTAs tuned for mobile checkout",
      "Custom highlight links, social handles & scannable QR card",
      "Live search bar, trending tab & horizontal category strip",
    ],
    previewHeader: "aarav-ui-studio · SuperProfile Live",
    previewStats: [
      { label: "Bio Link CTR", value: "38.4%" },
      { label: "Avg. Order Time", value: "19 sec" },
    ],
    ctaHref: "/store/aarav-ui-studio",
    ctaLabel: "Open Live Storefront",
  },
  {
    id: "community",
    badge: "Cosmofeed Communities",
    title: "Locked Telegram VIP & Cohorts",
    description:
      "Monetize paid creator groups and cohorts seamlessly. Entitlements unlock private invite credentials inside buyer dashboards post-verification.",
    icon: MessageSquareHeart,
    highlights: [
      "Instant invite pass delivery only after verified payment",
      "Pair Telegram groups with downloadable PDF playbooks",
      "Automated customer directory for repeat cohort upsells",
    ],
    previewHeader: "Design Founders VIP · Telegram Pass",
    previewStats: [
      { label: "Active VIP Members", value: "285+" },
      { label: "Delivery SLA", value: "Instant" },
    ],
    ctaHref: "/product/design-founders-vip-telegram",
    ctaLabel: "View Community Pass",
  },
  {
    id: "bookings",
    badge: "1:1 Calls & Events",
    title: "Coaching Sessions & Paid Webinars",
    description:
      "Sell 45-minute 1:1 mentoring calls or weekend live workshops with duration specs, meeting platforms, remaining slots, and instant replay vault.",
    icon: CalendarClock,
    highlights: [
      "Built-in schedule windows, Zoom/Meet badges & seat caps",
      "Replay archive protected inside private signed storage",
      "GST-compliant receipts generated automatically per seat",
    ],
    previewHeader: "Framer & AI SaaS Masterclass",
    previewStats: [
      { label: "Workshop Seats Filled", value: "340" },
      { label: "Rating Score", value: "4.9 / 5" },
    ],
    ctaHref: "/product/framer-ai-saas-ui-webinar",
    ctaLabel: "Inspect Event Page",
  },
  {
    id: "leadmagnet",
    badge: "Growth Funnel & Affiliates",
    title: "₹0 Lead Magnets + Affiliate Partner Flywheel",
    description:
      "Offer zero-rupee cheatsheets to capture email leads directly into your Creator CRM while paying up to 70% tracked affiliate commission on paid packs.",
    icon: Gift,
    highlights: [
      "One-click ₹0 unlock bypasses payment gateway friction",
      "Every storefront opt-in syncs into Seller Lead CRM + CSV",
      "30-day attribution cookies & double-entry hold clearing",
    ],
    previewHeader: "SaaS Design Tokens Cheatsheet (₹0)",
    previewStats: [
      { label: "Free Claims", value: "620+" },
      { label: "Lead Opt-In Cost", value: "₹0" },
    ],
    ctaHref: "/product/saas-design-tokens-cheatsheet-free",
    ctaLabel: "Try ₹0 Lead Magnet",
  },
];

export function CreatorToolkitShowcase() {
  const [activeId, setActiveId] = useState(SUITE_MODULES[0].id);
  const current =
    SUITE_MODULES.find((m) => m.id === activeId) || SUITE_MODULES[0];
  const Icon = current.icon;

  return (
    <div className="saas-panel border border-[#1E293B] rounded-2xl p-5 sm:p-8 space-y-6">
      {/* Module Switcher Pills */}
      <div className="flex flex-wrap gap-2">
        {SUITE_MODULES.map((m) => {
          const TabIcon = m.icon;
          const active = m.id === activeId;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setActiveId(m.id)}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 border transition-all duration-200 cursor-pointer ${
                active
                  ? "bg-[#2563EB] border-[#3B82F6] text-white shadow-lg shadow-[#2563EB]/25 scale-[1.01]"
                  : "bg-[#0B1220] border-[#1E293B] text-[#94A3B8] hover:text-white hover:border-[#334155]"
              }`}
            >
              <TabIcon className="w-4 h-4" />
              {m.badge}
            </button>
          );
        })}
      </div>

      {/* Animated Split Showcase */}
      <div
        key={current.id}
        className="grid lg:grid-cols-12 gap-6 items-center animate-fade-up"
      >
        <div className="lg:col-span-7 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#2563EB]/15 border border-[#2563EB]/30 text-xs font-semibold text-[#60A5FA]">
            <Sparkles className="w-3.5 h-3.5" />
            {current.badge}
          </div>
          <h3 className="text-xl sm:text-2xl font-bold text-white">
            {current.title}
          </h3>
          <p className="text-sm sm:text-base text-[#94A3B8] leading-relaxed">
            {current.description}
          </p>
          <ul className="space-y-2.5 pt-1">
            {current.highlights.map((h) => (
              <li key={h} className="flex items-start gap-2.5 text-sm text-[#E2E8F0]">
                <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
                <span>{h}</span>
              </li>
            ))}
          </ul>
          <div className="pt-2">
            <Link
              href={current.ctaHref}
              className="btn-shimmer inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#3B82F6] text-white text-sm font-semibold"
            >
              {current.ctaLabel}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Live Telemetry Card */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl bg-[#070B14] border border-[#1E293B] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#1E293B]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#2563EB]/20 border border-[#2563EB]/40 flex items-center justify-center text-[#60A5FA]">
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-white">
                    {current.previewHeader}
                  </p>
                  <p className="text-[11px] text-[#22C55E] flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse-ring" />
                    Production Ready
                  </p>
                </div>
              </div>
              <Lock className="w-4 h-4 text-[#64748B]" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              {current.previewStats.map((st) => (
                <div
                  key={st.label}
                  className="bg-[#0B1220] border border-[#1E293B] rounded-xl p-3.5"
                >
                  <p className="text-[11px] text-[#94A3B8]">{st.label}</p>
                  <p className="text-lg font-bold text-white mt-0.5">{st.value}</p>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between text-xs text-[#94A3B8] bg-[#101A2B] border border-[#1E293B] rounded-xl px-3.5 py-2.5">
              <span className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#60A5FA]" />
                Unified Buyer + Creator CRM
              </span>
              <span className="flex items-center gap-1 text-[#22C55E] font-semibold">
                <TrendingUp className="w-3.5 h-3.5" />
                Live
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-[11px] text-center text-[#94A3B8]">
              <span className="py-1.5 rounded-lg bg-[#0B1220] border border-[#1E293B] inline-flex items-center justify-center gap-1">
                <Video className="w-3 h-3 text-[#60A5FA]" /> Webinars
              </span>
              <span className="py-1.5 rounded-lg bg-[#0B1220] border border-[#1E293B] inline-flex items-center justify-center gap-1">
                <Lock className="w-3 h-3 text-[#22C55E]" /> Signed Vault
              </span>
              <span className="py-1.5 rounded-lg bg-[#0B1220] border border-[#1E293B] inline-flex items-center justify-center gap-1">
                <Gift className="w-3 h-3 text-[#F59E0B]" /> ₹0 Freebies
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
