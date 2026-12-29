"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Globe, IndianRupee } from "lucide-react";
import type { HeaderUserSummary } from "@/components/layout/SiteHeader";

export function SiteFooter({ user }: { user: HeaderUserSummary }) {
  const [currency, setCurrency] = useState<"INR" | "USD">("INR");
  const [language, setLanguage] = useState<"en" | "hi">("en");

  const sellerHref = !user
    ? "/login?next=/seller/onboarding"
    : user.hasStore
      ? "/seller/dashboard"
      : "/seller/onboarding";

  const sellerButtonLabel = user?.hasStore ? "Open Your Store" : "Start Selling";
  const sellerNavLabel = user?.hasStore ? "Open Your Store" : "Sell Your Product";

  const affiliateHref = !user
    ? "/login?next=/affiliate/onboarding"
    : user.isAffiliate
      ? "/affiliate/dashboard"
      : "/affiliate/onboarding";

  async function updatePreference(nextCurrency: "INR" | "USD", nextLang: "en" | "hi") {
    setCurrency(nextCurrency);
    setLanguage(nextLang);
    if (user) {
      await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          preferredCurrency: nextCurrency,
          preferredLanguage: nextLang,
        }),
      }).catch(() => {});
    }
  }

  return (
    <footer className="bg-[#0B1220] border-t border-[#1E293B] mt-auto pb-16 md:pb-0">
      {/* Prominent Buyer-to-Seller Conversion Banner */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-10">
        <div className="bg-[#101A2B] border border-[#1E293B] rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#60A5FA]">
              Sell Your Product
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              Turn your digital products into income. Create your own store and start selling online.
            </h2>
            <p className="text-sm text-[#94A3B8]">
              {user?.hasStore
                ? "Your store is active on your unified Vaultora account. Jump straight to manage products, payouts, and storefront analytics."
                : "Use your existing Vaultora buyer account—no second account required. Keep all your purchases and downloads intact."}
            </p>
          </div>
          <Link
            href={sellerHref}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#2563EB] hover:bg-[#3B82F6] text-white font-semibold text-sm shrink-0 transition-colors"
          >
            {sellerButtonLabel}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* 5-Column Directory */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-8 pt-12 pb-10 border-b border-[#1E293B]">
          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Platform</h3>
            <ul className="space-y-2.5 text-sm text-[#94A3B8]">
              <li><Link href="/how-it-works" className="hover:text-white">About Us</Link></li>
              <li><Link href="/how-it-works" className="hover:text-white">How It Works</Link></li>
              <li><Link href="/pricing" className="hover:text-white">Pricing</Link></li>
              <li><Link href="/contact" className="hover:text-white">Contact</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Explore</h3>
            <ul className="space-y-2.5 text-sm text-[#94A3B8]">
              <li><Link href="/explore" className="hover:text-white">Marketplace</Link></li>
              <li><Link href="/explore" className="hover:text-white">Digital Products</Link></li>
              <li><Link href="/stores" className="hover:text-white">Popular Stores</Link></li>
              <li><Link href="/explore#categories" className="hover:text-white">Categories</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-4">For Creators</h3>
            <ul className="space-y-2.5 text-sm text-[#94A3B8]">
              <li><Link href={sellerHref} className="hover:text-white">{sellerNavLabel}</Link></li>
              <li><Link href={sellerHref} className="hover:text-white">Start Selling</Link></li>
              <li><Link href="/seller/dashboard" className="hover:text-white">Seller Dashboard</Link></li>
              <li><Link href="/how-it-works#creators" className="hover:text-white">Store Guide</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Affiliate</h3>
            <ul className="space-y-2.5 text-sm text-[#94A3B8]">
              <li><Link href="/affiliate-program" className="hover:text-white">Affiliate Marketing</Link></li>
              <li><Link href="/affiliate/products" className="hover:text-white">Discover Products</Link></li>
              <li><Link href={affiliateHref} className="hover:text-white">Affiliate Dashboard</Link></li>
              <li><Link href="/affiliate-program#commissions" className="hover:text-white">How Commissions Work</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Legal</h3>
            <ul className="space-y-2.5 text-sm text-[#94A3B8]">
              <li><Link href="/legal/terms-of-service" className="hover:text-white">Terms</Link></li>
              <li><Link href="/legal/privacy-policy" className="hover:text-white">Privacy</Link></li>
              <li><Link href="/legal/refund-policy" className="hover:text-white">Refund Policy</Link></li>
              <li><Link href="/legal/cookie-policy" className="hover:text-white">Cookie Policy</Link></li>
            </ul>
          </div>
        </div>

        {/* Bottom Controls */}
        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#94A3B8]">
          <div className="flex flex-wrap items-center gap-4">
            <span>© {new Date().getFullYear()} Vaultora Marketplace. All rights reserved.</span>
            <Link href="/legal/seller-agreement" className="hover:text-white">Seller Agreement</Link>
            <Link href="/legal/affiliate-agreement" className="hover:text-white">Affiliate Agreement</Link>
            <Link href="/support" className="hover:text-white">Support Center</Link>
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 bg-[#101A2B] border border-[#1E293B] rounded-lg px-2.5 py-1.5">
              <Globe className="w-3.5 h-3.5 text-[#60A5FA]" />
              <select
                aria-label="Language selector"
                value={language}
                onChange={(e) => updatePreference(currency, e.target.value as "en" | "hi")}
                className="bg-transparent text-white text-xs focus:outline-none cursor-pointer"
              >
                <option value="en" className="bg-[#0B1220]">English (IN)</option>
                <option value="hi" className="bg-[#0B1220]">Hindi</option>
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 bg-[#101A2B] border border-[#1E293B] rounded-lg px-2.5 py-1.5">
              <IndianRupee className="w-3.5 h-3.5 text-[#60A5FA]" />
              <select
                aria-label="Currency selector"
                value={currency}
                onChange={(e) => updatePreference(e.target.value as "INR" | "USD", language)}
                className="bg-transparent text-white text-xs focus:outline-none cursor-pointer"
              >
                <option value="INR" className="bg-[#0B1220]">INR (₹)</option>
                <option value="USD" className="bg-[#0B1220]">USD ($)</option>
              </select>
            </label>
          </div>
        </div>
      </div>
    </footer>
  );
}
