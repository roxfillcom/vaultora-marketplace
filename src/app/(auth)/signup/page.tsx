"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ArrowRight, Lock, Mail, User } from "lucide-react";

function SignupFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/account";
  const safeNext = nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/account";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          consentAccepted,
          marketingConsent,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create account");
        return;
      }
      router.push(safeNext);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-[#101A2B] border border-[#1E293B] rounded-2xl p-6 sm:p-8 w-full max-w-md space-y-6">
      <div className="space-y-1.5">
        <Link href="/" className="text-sm font-semibold text-[#60A5FA]">
          ← Back to Vaultora
        </Link>
        <h1 className="text-2xl font-bold text-white pt-1">
          Create your Vaultora account
        </h1>
        <p className="text-sm text-[#94A3B8]">
          Start with Buyer access to purchase & download digital products. You
          can activate your Seller store or Affiliate profile anytime using the
          same account.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
            Full Name
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-[#64748B] absolute left-3 top-3" />
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Aarav Sharma"
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
            Email Address
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[#64748B] absolute left-3 top-3" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
            Password (min 8 chars, upper, lower, number)
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-3" />
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="StrongPass123"
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
            />
          </div>
        </div>

        <label className="flex items-start gap-2.5 text-xs text-[#94A3B8] cursor-pointer">
          <input
            type="checkbox"
            required
            checked={consentAccepted}
            onChange={(e) => setConsentAccepted(e.target.checked)}
            className="mt-0.5 accent-[#2563EB]"
          />
          <span>
            I agree to the{" "}
            <Link href="/legal/terms-of-service" className="text-[#60A5FA] underline">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/legal/privacy-policy" className="text-[#60A5FA] underline">
              Privacy Policy
            </Link>
            .
          </span>
        </label>

        <label className="flex items-start gap-2.5 text-xs text-[#94A3B8] cursor-pointer">
          <input
            type="checkbox"
            checked={marketingConsent}
            onChange={(e) => setMarketingConsent(e.target.checked)}
            className="mt-0.5 accent-[#2563EB]"
          />
          <span>
            Send me optional product launch updates and abandoned-checkout reminders.
          </span>
        </label>

        <button
          type="submit"
          disabled={loading}
          className="w-full h-10 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
        >
          {loading ? "Creating account..." : "Create Account"}
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      <p className="text-sm text-[#94A3B8] text-center pt-2 border-t border-[#1E293B]">
        Already have an account?{" "}
        <Link
          href={`/login?next=${encodeURIComponent(safeNext)}`}
          className="text-[#60A5FA] font-medium hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}

export default function SignupPage() {
  return (
    <div className="min-h-screen bg-[#070B14] flex items-center justify-center px-4 py-12">
      <Suspense fallback={<div className="text-sm text-[#94A3B8]">Loading...</div>}>
        <SignupFormInner />
      </Suspense>
    </div>
  );
}
