"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { CheckCircle2, AlertCircle } from "lucide-react";

function VerifyEmailInner() {
  const params = useSearchParams();
  const token = params.get("token");
  const [status, setStatus] = useState<"loading" | "ok" | "err">(token ? "loading" : "err");
  const [msg, setMsg] = useState(token ? "Verifying your email..." : "Missing verification token.");

  useEffect(() => {
    if (!token) return;
    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (r) => {
        const d = await r.json();
        if (r.ok) {
          setStatus("ok");
          setMsg(d.message || "Email verified.");
        } else {
          setStatus("err");
          setMsg(d.error || "Invalid or expired verification token.");
        }
      })
      .catch(() => {
        setStatus("err");
        setMsg("Verification failed due to a network error.");
      });
  }, [token]);

  return (
    <div className="bg-[#101A2B] border border-[#1E293B] rounded-2xl p-8 max-w-md w-full text-center space-y-4">
      {status === "ok" ? (
        <CheckCircle2 className="w-10 h-10 text-[#22C55E] mx-auto" />
      ) : (
        <AlertCircle className="w-10 h-10 text-[#60A5FA] mx-auto" />
      )}
      <h1 className="text-xl font-bold text-white">Email Verification</h1>
      <p className="text-sm text-[#94A3B8]">{msg}</p>
      <Link
        href="/account"
        className="inline-block px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] text-white text-sm font-semibold"
      >
        Go to My Account
      </Link>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="min-h-screen bg-[#070B14] flex items-center justify-center px-4">
      <Suspense fallback={<div className="text-sm text-[#94A3B8]">Loading...</div>}>
        <VerifyEmailInner />
      </Suspense>
    </div>
  );
}
