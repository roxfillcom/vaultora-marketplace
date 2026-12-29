"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Lock } from "lucide-react";

function ResetFormInner() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Reset failed");
      else setMessage(data.message);
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-[#101A2B] border border-[#1E293B] rounded-2xl p-6 sm:p-8 w-full max-w-md space-y-5">
      <h1 className="text-2xl font-bold text-white">Choose a New Password</h1>
      {message && (
        <div className="p-3.5 rounded-lg bg-[#22C55E]/10 border border-[#22C55E]/30 text-sm text-[#22C55E] space-y-2">
          <p>{message}</p>
          <Link href="/login" className="underline font-semibold inline-block">
            Continue to Login →
          </Link>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {!message && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-3" />
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="New strong password"
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !token}
            className="w-full h-10 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] text-white font-semibold text-sm cursor-pointer disabled:opacity-50"
          >
            {loading ? "Updating..." : "Update Password"}
          </button>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-[#070B14] flex items-center justify-center px-4 py-12">
      <Suspense fallback={<div className="text-sm text-[#94A3B8]">Loading...</div>}>
        <ResetFormInner />
      </Suspense>
    </div>
  );
}
