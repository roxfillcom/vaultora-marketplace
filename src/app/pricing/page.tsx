import Link from "next/link";
import { Check, ShieldCheck, Store, TrendingUp } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { prisma } from "@/server/db/prisma";
import { formatCurrency } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return {
    title: "Pricing & Platform Fees",
    description: "Compare Starter, Creator Pro, and Studio Business plans on Vaultora.",
  };
}

export default async function PricingPage() {
  const [user, plans] = await Promise.all([
    getHeaderUserSummary(),
    prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      orderBy: { monthlyPricePaise: "asc" },
    }),
  ]);

  const sellerHref = !user
    ? "/login?next=/seller/onboarding"
    : user.hasStore
      ? "/seller/dashboard"
      : "/seller/onboarding";

  return (
    <div className="min-h-screen flex flex-col bg-[#070B14]">
      <SiteHeader user={user} />
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-14 space-y-12">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#60A5FA]">
            Subscription Plans
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-white">
            Start Free. Upgrade Only When Your Store Grows.
          </h1>
          <p className="text-base text-[#94A3B8]">
            Plan limits and transaction fees are enforced transparently on the
            server. Switch plans anytime as your digital catalog scales.
          </p>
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
                className={`rounded-2xl p-6 border flex flex-col justify-between gap-6 ${
                  highlight
                    ? "bg-[#101A2B] border-[#2563EB]"
                    : "bg-[#0B1220] border-[#1E293B]"
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xl font-bold text-white">{plan.name}</h2>
                    <span className="text-xs font-mono text-[#60A5FA]">
                      {(plan.platformFeeBps / 100).toFixed(1)}% fee
                    </span>
                  </div>
                  <p className="text-3xl font-bold text-white">
                    {plan.monthlyPricePaise === 0
                      ? "₹0"
                      : formatCurrency(plan.monthlyPricePaise)}
                    <span className="text-sm font-normal text-[#94A3B8]">
                      /mo
                    </span>
                  </p>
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
                  href={sellerHref}
                  className="text-center py-2.5 px-4 rounded-xl bg-[#2563EB] hover:bg-[#3B82F6] text-white text-sm font-semibold transition-colors"
                >
                  Choose {plan.name}
                </Link>
              </div>
            );
          })}
        </div>

        <div className="grid md:grid-cols-3 gap-6 pt-4">
          <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-2">
            <Store className="w-5 h-5 text-[#60A5FA]" />
            <h3 className="font-semibold text-white">Unified Account</h3>
            <p className="text-sm text-[#94A3B8]">
              Keep one login for buying, selling, and affiliate promotions.
            </p>
          </div>
          <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-2">
            <TrendingUp className="w-5 h-5 text-[#60A5FA]" />
            <h3 className="font-semibold text-white">Built-in Affiliates</h3>
            <p className="text-sm text-[#94A3B8]">
              Let creators promote your products and pay only on verified sales.
            </p>
          </div>
          <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-2">
            <ShieldCheck className="w-5 h-5 text-[#60A5FA]" />
            <h3 className="font-semibold text-white">Razorpay Settlement Ledger</h3>
            <p className="text-sm text-[#94A3B8]">
              Every fee, tax, and commission is recorded in an auditable ledger.
            </p>
          </div>
        </div>
      </main>
      <SiteFooter user={user} />
    </div>
  );
}
