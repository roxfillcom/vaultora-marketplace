import Link from "next/link";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { getHeaderUserSummary } from "@/server/auth/header-user";
import { FaqAccordion } from "@/components/marketplace/FaqAccordion";

export const dynamic = "force-dynamic";

export default async function SupportCenterPage() {
  const user = await getHeaderUserSummary();

  return (
    <div className="min-h-screen flex flex-col bg-[#070B14]">
      <SiteHeader user={user} />
      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-14 space-y-10">
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#60A5FA]">
            Support Center
          </p>
          <h1 className="text-3xl font-bold text-white">Help Center & Contact</h1>
          <p className="text-sm text-[#94A3B8]">
            Need assistance with a Razorpay order, download limit, store verification, or payout?
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              href={user ? "/account/support" : "/login?next=/account/support"}
              className="px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#3B82F6] text-white text-sm font-semibold"
            >
              {user ? "Open My Support Tickets" : "Sign In to Open a Ticket"}
            </Link>
            <a
              href="mailto:support@vaultora.local"
              className="px-5 py-2.5 rounded-xl bg-[#101A2B] border border-[#1E293B] text-white text-sm font-medium"
            >
              support@vaultora.local
            </a>
          </div>
        </div>
        <FaqAccordion />
      </main>
      <SiteFooter user={user} />
    </div>
  );
}
