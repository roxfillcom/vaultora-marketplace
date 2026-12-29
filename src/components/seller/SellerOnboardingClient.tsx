"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, CheckCircle2, ShieldCheck, Store } from "lucide-react";
import { slugify } from "@/lib/format";

export function SellerOnboardingClient({
  defaultEmail,
  categories,
}: {
  defaultEmail: string;
  categories: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [storeName, setStoreName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [slugStatus, setSlugStatus] = useState<{ checked: boolean; available: boolean; reason?: string | null } | null>(null);
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id || "");
  const [contactEmail, setContactEmail] = useState(defaultEmail);
  const [contactPhone, setContactPhone] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessAddress, setBusinessAddress] = useState("");
  const [gstin, setGstin] = useState("");
  const [agreementAccepted, setAgreementAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function checkSlug(candidate: string) {
    if (candidate.length < 3) {
      setSlugStatus(null);
      return;
    }
    const res = await fetch(`/api/seller/onboarding?slug=${encodeURIComponent(candidate)}`);
    const d = await res.json();
    setSlugStatus({ checked: true, available: d.available, reason: d.reason });
  }

  function handleNameChange(val: string) {
    setStoreName(val);
    if (!slugEdited) {
      const next = slugify(val);
      setSlug(next);
      void checkSlug(next);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/seller/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeName,
          slug,
          description,
          categoryId,
          contactEmail,
          contactPhone,
          businessName,
          businessAddress,
          gstin,
          agreementAccepted,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "Onboarding failed");
        return;
      }
      router.push("/seller/dashboard");
      router.refresh();
    } catch {
      setError("Network error while activating seller store");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-[#101A2B] border border-[#1E293B] rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#2563EB]/20 border border-[#2563EB]/30 flex items-center justify-center">
            <Store className="w-5 h-5 text-[#60A5FA]" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#60A5FA]">
              Seller Welcome
            </p>
            <h1 className="text-2xl font-bold text-white">
              Activate Your Creator Store on Your Existing Account
            </h1>
          </div>
        </div>
        <p className="text-sm text-[#94A3B8]">
          Your unified Vaultora account keeps your exact User ID, past
          purchases, and downloads intact. Completing onboarding adds Seller
          permissions and opens your storefront builder.
        </p>
        <div className="grid sm:grid-cols-3 gap-3 text-xs text-[#94A3B8] pt-1">
          <div className="flex items-center gap-2 bg-[#0B1220] border border-[#1E293B] rounded-lg p-3">
            <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
            <span>Buyer history preserved</span>
          </div>
          <div className="flex items-center gap-2 bg-[#0B1220] border border-[#1E293B] rounded-lg p-3">
            <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
            <span>Private signed file vault</span>
          </div>
          <div className="flex items-center gap-2 bg-[#0B1220] border border-[#1E293B] rounded-lg p-3">
            <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
            <span>Razorpay + affiliate ledger</span>
          </div>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-[#101A2B] border border-[#1E293B] rounded-2xl p-6 sm:p-8 space-y-5"
      >
        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]"
          >
            {error}
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Store Name *
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={storeName}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. PixelCraft Studio"
              className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Unique Store URL Slug *
            </label>
            <div className="flex items-center rounded-lg bg-[#0B1220] border border-[#1E293B] overflow-hidden">
              <span className="px-2.5 text-xs text-[#64748B] border-r border-[#1E293B] bg-[#070B14] h-10 flex items-center">
                /store/
              </span>
              <input
                type="text"
                required
                minLength={3}
                value={slug}
                onChange={(e) => {
                  setSlugEdited(true);
                  const clean = slugify(e.target.value);
                  setSlug(clean);
                  void checkSlug(clean);
                }}
                placeholder="pixelcraft-studio"
                className="flex-1 h-10 px-3 bg-transparent text-sm text-white focus:outline-none"
              />
            </div>
            {slugStatus?.checked && (
              <p
                className={`text-xs mt-1 ${
                  slugStatus.available ? "text-[#22C55E]" : "text-[#EF4444]"
                }`}
              >
                {slugStatus.available
                  ? `Available: /store/${slug}`
                  : slugStatus.reason || "Slug unavailable"}
              </p>
            )}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Primary Category *
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#0B1220]">
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Support / Contact Email *
            </label>
            <input
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
            Store Description * (min 20 characters)
          </label>
          <textarea
            required
            rows={3}
            minLength={20}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the digital products, expertise, and value your store delivers..."
            className="w-full p-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
          />
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1.5">
              Business / Legal Name (Optional)
            </label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1.5">
              Contact Phone (Optional)
            </label>
            <input
              type="text"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1.5">
              GSTIN (Optional)
            </label>
            <input
              type="text"
              value={gstin}
              onChange={(e) => setGstin(e.target.value)}
              placeholder="22AAAAA0000A1Z5"
              className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-[#94A3B8] mb-1.5">
            Business / Billing Address (Optional)
          </label>
          <input
            type="text"
            value={businessAddress}
            onChange={(e) => setBusinessAddress(e.target.value)}
            className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
          />
        </div>

        <label className="flex items-start gap-2.5 text-xs text-[#94A3B8] bg-[#0B1220] border border-[#1E293B] rounded-xl p-4 cursor-pointer">
          <input
            type="checkbox"
            required
            checked={agreementAccepted}
            onChange={(e) => setAgreementAccepted(e.target.checked)}
            className="mt-0.5 accent-[#2563EB]"
          />
          <span>
            I accept the{" "}
            <Link href="/legal/seller-agreement" className="text-[#60A5FA] underline">
              Seller Agreement
            </Link>{" "}
            and{" "}
            <Link href="/legal/acceptable-use-policy" className="text-[#60A5FA] underline">
              Acceptable Use Policy
            </Link>
            , confirm ownership/rights to all digital assets I upload, and
            understand that ledger balances reflect verified sales subject to
            platform hold & payout review rules.
          </span>
        </label>

        <div className="flex items-center justify-between gap-4 pt-2">
          <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
            <ShieldCheck className="w-4 h-4 text-[#22C55E]" />
            <span>Same user account · Zero data loss</span>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 rounded-xl bg-[#2563EB] hover:bg-[#3B82F6] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {loading ? "Creating Store..." : "Create Store & Continue"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
