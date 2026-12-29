"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, TrendingUp } from "lucide-react";

export function AffiliateOnboardingClient() {
  const router = useRouter();
  const [bio, setBio] = useState("");
  const [promotionalChannels, setPromotionalChannels] = useState("");
  const [agreementAccepted, setAgreementAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/affiliate/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bio, promotionalChannels, agreementAccepted }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "Could not enroll");
        return;
      }
      router.push("/affiliate/dashboard");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-[#101A2B] border border-[#1E293B] rounded-2xl p-6 sm:p-8 max-w-2xl space-y-5"
    >
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/30 flex items-center justify-center">
          <TrendingUp className="w-5 h-5 text-[#22C55E]" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-white">Join Affiliate Partner Program</h2>
          <p className="text-xs text-[#94A3B8]">
            Adds Affiliate capabilities to your existing Buyer/Seller account.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      <div>
        <label className="block text-xs text-[#94A3B8] mb-1.5">
          Primary Promotional Channels *
        </label>
        <input
          type="text"
          required
          value={promotionalChannels}
          onChange={(e) => setPromotionalChannels(e.target.value)}
          placeholder="YouTube, Technical Blog, Newsletter, X"
          className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
        />
      </div>

      <div>
        <label className="block text-xs text-[#94A3B8] mb-1.5">
          How will you promote Vaultora products? *
        </label>
        <textarea
          required
          rows={3}
          minLength={10}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Describe your audience and content format..."
          className="w-full p-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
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
          <Link href="/legal/affiliate-agreement" className="text-[#60A5FA] underline">
            Affiliate Agreement
          </Link>{" "}
          and understand self-referrals are prohibited and refunded orders reverse
          pending commissions.
        </span>
      </label>

      <button
        type="submit"
        disabled={loading}
        className="px-6 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#3B82F6] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
      >
        {loading ? "Activating..." : "Activate Affiliate Account"}
        <ArrowRight className="w-4 h-4" />
      </button>
    </form>
  );
}
