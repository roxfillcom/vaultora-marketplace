import Link from "next/link";
import { ArrowRight, CheckCircle2, Lock, ShoppingBag, Store, TrendingUp } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { getHeaderUserSummary } from "@/server/auth/header-user";

export const dynamic = "force-dynamic";

export default async function HowItWorksPage() {
  const user = await getHeaderUserSummary();
  const sellerHref = !user
    ? "/login?next=/seller/onboarding"
    : user.hasStore
      ? "/seller/dashboard"
      : "/seller/onboarding";

  return (
    <div className="min-h-screen flex flex-col bg-[#070B14]">
      <SiteHeader user={user} />
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-14 space-y-12">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#60A5FA]">
            How Vaultora Works
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-white">
            One Platform for Buyers, Digital Creators & Affiliates
          </h1>
          <p className="text-base text-[#94A3B8]">
            Designed around unified accounts, strict server-side entitlement
            verification, Razorpay checkout, and append-only ledger integrity.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-6 space-y-3">
            <ShoppingBag className="w-6 h-6 text-[#60A5FA]" />
            <h2 className="text-lg font-semibold text-white">1. Buy & Download Safely</h2>
            <p className="text-sm text-[#94A3B8]">
              Discover verified digital products, pay via UPI, cards, or net
              banking on Razorpay, and unlock private signed-URL downloads in My
              Downloads.
            </p>
          </div>
          <div id="creators" className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-6 space-y-3">
            <Store className="w-6 h-6 text-[#60A5FA]" />
            <h2 className="text-lg font-semibold text-white">2. Activate Your Store</h2>
            <p className="text-sm text-[#94A3B8]">
              Click Sell Your Product anytime to launch your own store on your
              existing account—customizing branding, uploading files, and issuing
              coupons.
            </p>
          </div>
          <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-6 space-y-3">
            <TrendingUp className="w-6 h-6 text-[#60A5FA]" />
            <h2 className="text-lg font-semibold text-white">3. Earn via Affiliates</h2>
            <p className="text-sm text-[#94A3B8]">
              Join eligible creator programs, share unique tracking URLs, and
              receive ledger-tracked commissions after the clearance hold window.
            </p>
          </div>
        </div>

        <div className="bg-[#0B1220] border border-[#1E293B] rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2 text-[#22C55E] text-sm font-semibold">
            <Lock className="w-4 h-4" />
            Security & Financial Safeguards
          </div>
          <div className="grid sm:grid-cols-2 gap-3 text-sm text-[#94A3B8]">
            {[
              "Argon2id passwords & HttpOnly SameSite sessions",
              "Zero client-trusted prices, balances, or roles",
              "Raw-body HMAC-SHA256 Razorpay webhook verification",
              "Magic-byte validated private file uploads outside public/",
            ].map((item) => (
              <div key={item} className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>
          <div className="pt-2">
            <Link
              href={sellerHref}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#3B82F6] text-white text-sm font-semibold"
            >
              {user?.hasStore ? "Open Your Store" : "Start Selling Now"}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter user={user} />
    </div>
  );
}
