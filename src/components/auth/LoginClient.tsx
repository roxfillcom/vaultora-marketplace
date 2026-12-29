"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ArrowRight, Lock, Mail, ShieldCheck } from "lucide-react";

function LoginFormInner({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/account";
  const safeNext = nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/account";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mfaStep, setMfaStep] = useState(searchParams.get("mfa") === "1");
  const [mfaCode, setMfaCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(searchParams.get("error"));

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed");
        return;
      }
      if (data.mfaRequired) {
        setMfaStep(true);
        return;
      }
      if (data.mfaSetupRequired) {
        router.push("/account/settings?mfaSetup=1");
        router.refresh();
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

  async function handleMfaSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/mfa/verify-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: mfaCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid verification code");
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
          {mfaStep ? "Two-Factor Verification" : "Sign in to Vaultora"}
        </h1>
        <p className="text-sm text-[#94A3B8]">
          {mfaStep
            ? "Enter the 6-digit code from your authenticator app or a recovery code."
            : "Access your purchases, downloads, store builder, and affiliate dashboard."}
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

      {!mfaStep ? (
        <form onSubmit={handleLogin} className="space-y-4">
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
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-[#94A3B8]">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs text-[#60A5FA] hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-3" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-10 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading ? "Signing in..." : "Sign In"}
            <ArrowRight className="w-4 h-4" />
          </button>

          {googleEnabled && (
            <a
              href={`/api/auth/google?next=${encodeURIComponent(safeNext)}`}
              className="w-full h-10 rounded-lg bg-[#0B1220] hover:bg-[#142136] border border-[#1E293B] text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors"
            >
              Continue with Google
            </a>
          )}
        </form>
      ) : (
        <form onSubmit={handleMfaSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Authenticator or Recovery Code
            </label>
            <div className="relative">
              <ShieldCheck className="w-4 h-4 text-[#60A5FA] absolute left-3 top-3" />
              <input
                type="text"
                required
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                placeholder="123456"
                className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm font-mono text-white placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full h-10 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] text-white font-semibold text-sm transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading ? "Verifying..." : "Verify & Continue"}
          </button>
        </form>
      )}

      <p className="text-sm text-[#94A3B8] text-center pt-2 border-t border-[#1E293B]">
        New to Vaultora?{" "}
        <Link
          href={`/signup?next=${encodeURIComponent(safeNext)}`}
          className="text-[#60A5FA] font-medium hover:underline"
        >
          Create a Buyer account
        </Link>
      </p>
    </div>
  );
}

export function LoginClient({ googleEnabled }: { googleEnabled: boolean }) {
  return (
    <Suspense fallback={<div className="text-sm text-[#94A3B8]">Loading...</div>}>
      <LoginFormInner googleEnabled={googleEnabled} />
    </Suspense>
  );
}
