import Link from "next/link";
import { ArrowRight, Award, CheckCircle2, Link2, ShieldCheck, TrendingUp } from "lucide-react";
import { prisma } from "@/server/db/prisma";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { formatCurrency } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AffiliateProgramPage() {
  const [user, eligibleProducts, leaderboardRaw] = await Promise.all([
    getHeaderUserSummary(),
    prisma.product.findMany({
      where: { status: "PUBLISHED", affiliateEnabled: true, deletedAt: null },
      include: { store: { select: { name: true } } },
      orderBy: { affiliateCommissionBps: "desc" },
      take: 6,
    }),
    prisma.commission.groupBy({
      by: ["affiliateId"],
      where: { status: { in: ["PENDING", "APPROVED", "AVAILABLE", "PAID"] } },
      _sum: { amountPaise: true },
      _count: { id: true },
      orderBy: { _sum: { amountPaise: "desc" } },
      take: 5,
    }),
  ]);

  const affiliateIds = leaderboardRaw.map((r) => r.affiliateId);
  const affiliates =
    affiliateIds.length > 0
      ? await prisma.affiliate.findMany({
          where: { id: { in: affiliateIds } },
          include: { user: { select: { name: true } } },
        })
      : [];
  const affMap = new Map(affiliates.map((a) => [a.id, a]));

  const ctaHref = !user
    ? "/login?next=/affiliate/onboarding"
    : user.isAffiliate
      ? "/affiliate/dashboard"
      : "/affiliate/onboarding";

  return (
    <div className="min-h-screen flex flex-col bg-[#070B14]">
      <SiteHeader user={user} />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-14 space-y-14">
        <section className="max-w-3xl space-y-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#22C55E]">
            Vaultora Partner Network
          </p>
          <h1 className="text-3xl sm:text-5xl font-bold text-white leading-tight">
            Promote High-Craft Digital Products. Earn Verified Commissions.
          </h1>
          <p className="text-base text-[#94A3B8]">
            Use your existing Vaultora account to join eligible seller programs,
            generate tracked referral links, and earn transparent commissions
            recorded in our server-side ledger.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href={ctaHref}
              className="px-6 py-3 rounded-xl bg-[#2563EB] hover:bg-[#3B82F6] text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              {user?.isAffiliate ? "Open Affiliate Dashboard" : "Join Affiliate Program"}
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/affiliate/products"
              className="px-6 py-3 rounded-xl bg-[#101A2B] border border-[#1E293B] text-white text-sm font-semibold"
            >
              Browse Affiliate Products
            </Link>
          </div>
        </section>

        {/* Commission Breakdown Example */}
        <section
          id="commissions"
          className="bg-[#101A2B] border border-[#1E293B] rounded-2xl p-6 sm:p-8 grid md:grid-cols-3 gap-6"
        >
          <div className="space-y-2">
            <Link2 className="w-5 h-5 text-[#60A5FA]" />
            <h2 className="text-lg font-semibold text-white">Last-Click Attribution</h2>
            <p className="text-sm text-[#94A3B8]">
              Unique tracking URLs (<code className="text-[#60A5FA]">?ref=code</code>) set a
              server-validated 30-day attribution window with duplicate-conversion protection.
            </p>
          </div>
          <div className="space-y-2">
            <TrendingUp className="w-5 h-5 text-[#22C55E]" />
            <h2 className="text-lg font-semibold text-white">Clear Commission Math</h2>
            <p className="text-sm text-[#94A3B8]">
              Example: On a ₹1,000 net product sale with a 30% affiliate rate,
              ₹300 is credited to your Pending Commission and clears after the 7-day refund window.
            </p>
          </div>
          <div className="space-y-2">
            <ShieldCheck className="w-5 h-5 text-[#60A5FA]" />
            <h2 className="text-lg font-semibold text-white">Built-In Fraud Protection</h2>
            <p className="text-sm text-[#94A3B8]">
              Self-referrals are automatically blocked, click spikes are flagged,
              and refunded orders reverse pending commissions cleanly.
            </p>
          </div>
        </section>

        {/* Top Commission Opportunities */}
        <section className="space-y-5">
          <h2 className="text-2xl font-bold text-white">
            High-Commission Digital Products
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {eligibleProducts.map((p) => {
              const price = p.discountPricePaise ?? p.pricePaise;
              const estComm = Math.round((price * p.affiliateCommissionBps) / 10000);
              return (
                <div
                  key={p.id}
                  className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-3"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#94A3B8]">{p.store.name}</span>
                    <span className="px-2 py-0.5 rounded bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30 font-semibold">
                      {(p.affiliateCommissionBps / 100).toFixed(0)}% Commission
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-white">{p.title}</h3>
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-[#1E293B]">
                    <span className="text-[#94A3B8]">
                      Price: <strong className="text-white">{formatCurrency(price)}</strong>
                    </span>
                    <span className="text-[#22C55E] font-semibold">
                      Est. {formatCurrency(estComm)} / sale
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Verified Leaderboard */}
        <section className="bg-[#101A2B] border border-[#1E293B] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-[#F59E0B]" />
            <h2 className="text-lg font-bold text-white">Verified Affiliate Leaderboard</h2>
          </div>
          {leaderboardRaw.length === 0 ? (
            <p className="text-sm text-[#94A3B8] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#60A5FA]" />
              Leaderboard rankings populate automatically from verified, non-refunded affiliate conversions.
            </p>
          ) : (
            <div className="divide-y divide-[#1E293B]">
              {leaderboardRaw.map((row, idx) => {
                const aff = affMap.get(row.affiliateId);
                return (
                  <div key={row.affiliateId} className="py-3 flex items-center justify-between text-sm">
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-full bg-[#0B1220] border border-[#1E293B] flex items-center justify-center text-xs font-bold text-[#60A5FA]">
                        #{idx + 1}
                      </span>
                      <span className="text-white font-medium">
                        {aff?.user.name || "Verified Partner"}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="font-semibold text-[#22C55E]">
                        {formatCurrency(row._sum.amountPaise || 0)}
                      </span>
                      <span className="text-xs text-[#94A3B8] ml-2">
                        ({row._count.id} sales)
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <SiteFooter user={user} />
    </div>
  );
}
