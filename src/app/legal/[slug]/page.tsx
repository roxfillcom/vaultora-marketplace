import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { getHeaderUserSummary } from "@/server/auth/header-user";

const LEGAL_DOCS: Record<
  string,
  { title: string; updated: string; sections: { heading: string; body: string }[] }
> = {
  "terms-of-service": {
    title: "Terms of Service",
    updated: "December 2026",
    sections: [
      {
        heading: "1. Unified Marketplace Accounts",
        body: "Vaultora provides a multi-vendor digital products marketplace where one user account may hold Buyer, Seller, and Affiliate capabilities subject to onboarding and compliance verification.",
      },
      {
        heading: "2. Digital Delivery & Licensing",
        body: "Purchases grant a non-transferable digital access entitlement according to each product's stated license terms. Unauthorized redistribution or sharing of signed download links is prohibited.",
      },
      {
        heading: "3. Taxes, Invoices & Indian Compliance",
        body: "Applicable GST and platform service charges are computed transparently prior to payment confirmation via Razorpay. Sellers remain responsible for statutory business registrations where applicable.",
      },
    ],
  },
  "privacy-policy": {
    title: "Privacy Policy",
    updated: "December 2026",
    sections: [
      {
        heading: "1. Data Collected",
        body: "We collect only information necessary to operate user accounts, process orders via Razorpay, verify purchase entitlements, maintain financial ledgers, and prevent fraud.",
      },
      {
        heading: "2. Payment Credentials",
        body: "Vaultora never stores raw card numbers, CVVs, or UPI PINs. All payment instruments are handled directly by Razorpay.",
      },
      {
        heading: "3. Security Controls & Retention",
        body: "Passwords are hashed using Argon2id, sessions are stored as SHA-256 token hashes in HttpOnly cookies, and users can revoke sessions or request account deactivation anytime.",
      },
    ],
  },
  "refund-policy": {
    title: "Refund Policy",
    updated: "December 2026",
    sections: [
      {
        heading: "1. Digital Product Eligibility",
        body: "Because digital files can be downloaded immediately upon purchase, refunds are evaluated for verified technical defects, corrupted files, duplicate charges, or misrepresented deliverables.",
      },
      {
        heading: "2. Refund Processing & Ledger Reversals",
        body: "Approved refunds are issued through Razorpay back to the original payment method. When an order is refunded, associated download entitlements are revoked and pending/eligible affiliate commissions are reversed.",
      },
    ],
  },
  "seller-agreement": {
    title: "Seller Agreement",
    updated: "December 2026",
    sections: [
      {
        heading: "1. Store Ownership & Content Rights",
        body: "Sellers represent that they own or hold valid distribution rights for every uploaded digital asset and agree never to upload malware, executables intended for unauthorized system access, or infringing material.",
      },
      {
        heading: "2. Settlement & Ledger Balances",
        body: "Internal ledger balances track pending and available seller proceeds accurately and do not represent funds held inside Razorpay until cleared and settled via admin-reviewed payout workflows.",
      },
    ],
  },
  "affiliate-agreement": {
    title: "Affiliate Agreement",
    updated: "December 2026",
    sections: [
      {
        heading: "1. Eligible Promotion & Disclosures",
        body: "Affiliates must clearly disclose referral relationships in accordance with applicable advertising guidelines and must never engage in spam, misleading claims, or trademark bidding.",
      },
      {
        heading: "2. Self-Referrals & Reversals",
        body: "Self-referrals, synthetic click loops, and duplicate conversions are automatically blocked or flagged. Commissions remain pending during the configurable hold window and are reversed if the qualifying order is refunded.",
      },
    ],
  },
  "cookie-policy": {
    title: "Cookie Policy",
    updated: "December 2026",
    sections: [
      {
        heading: "1. Strictly Necessary Session Cookies",
        body: "Vaultora sets HttpOnly authentication cookies to maintain secure login sessions and short-lived affiliate attribution cookies (?ref=code) for commission eligibility.",
      },
    ],
  },
  "acceptable-use-policy": {
    title: "Acceptable Use Policy",
    updated: "December 2026",
    sections: [
      {
        heading: "1. Prohibited Assets & Behavior",
        body: "Malware, pirated content, stolen credentials, harassment, fake reviews, and automated scraping or abuse of rate-limited endpoints are strictly forbidden and lead to immediate suspension.",
      },
    ],
  },
  "intellectual-property-policy": {
    title: "Intellectual Property Policy",
    updated: "December 2026",
    sections: [
      {
        heading: "1. Copyright & Takedown Requests",
        body: "Rights holders may report suspected infringement via our Support Center with supporting ownership evidence for prompt moderation review.",
      },
    ],
  },
};

export default async function LegalDocPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const doc = LEGAL_DOCS[slug];
  if (!doc) notFound();

  const user = await getHeaderUserSummary();

  return (
    <div className="min-h-screen flex flex-col bg-[#070B14]">
      <SiteHeader user={user} />
      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-12 space-y-8">
        <div className="space-y-2 border-b border-[#1E293B] pb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#60A5FA]">
            Legal & Compliance
          </p>
          <h1 className="text-3xl font-bold text-white">{doc.title}</h1>
          <p className="text-xs text-[#94A3B8]">Last updated: {doc.updated}</p>
        </div>

        <div className="space-y-6">
          {doc.sections.map((s) => (
            <section
              key={s.heading}
              className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-6 space-y-2"
            >
              <h2 className="text-lg font-semibold text-white">{s.heading}</h2>
              <p className="text-sm text-[#94A3B8] leading-relaxed">{s.body}</p>
            </section>
          ))}
        </div>

        <div className="flex flex-wrap gap-3 text-xs text-[#94A3B8] pt-4">
          {Object.entries(LEGAL_DOCS).map(([k, v]) => (
            <Link
              key={k}
              href={`/legal/${k}`}
              className={`px-3 py-1.5 rounded-lg border ${
                k === slug
                  ? "bg-[#2563EB]/20 border-[#2563EB] text-white"
                  : "bg-[#0B1220] border-[#1E293B] hover:text-white"
              }`}
            >
              {v.title}
            </Link>
          ))}
        </div>
      </main>
      <SiteFooter user={user} />
    </div>
  );
}
