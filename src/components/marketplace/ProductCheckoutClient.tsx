"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  Gift,
  Lock,
  ShieldCheck,
  Sparkles,
  Tag,
} from "lucide-react";
import { formatCurrency } from "@/lib/format";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (resp: unknown) => void) => void;
    };
  }
}

export function ProductCheckoutClient({
  productId,
  productSlug,
  storeSlug,
  basePricePaise,
  taxRatePct,
  isFree = false,
  isAuthenticated,
  alreadyPurchased,
  referralCode,
  expressBuy = false,
  ctaLabel = "Buy Now with Razorpay",
}: {
  productId: string;
  productSlug: string;
  storeSlug: string;
  basePricePaise: number;
  taxRatePct: number;
  isFree?: boolean;
  isAuthenticated: boolean;
  alreadyPurchased: boolean;
  referralCode?: string;
  expressBuy?: boolean;
  ctaLabel?: string;
}) {
  const router = useRouter();
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [quote, setQuote] = useState({
    basePricePaise: isFree ? 0 : basePricePaise,
    discountPaise: 0,
    netSubtotalPaise: isFree ? 0 : basePricePaise,
    taxPaise: isFree ? 0 : Math.round((basePricePaise * taxRatePct) / 100),
    totalPaise: isFree
      ? 0
      : basePricePaise + Math.round((basePricePaise * taxRatePct) / 100),
  });
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Guest Free Lead Form
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestUnlocked, setGuestUnlocked] = useState(false);

  // Record affiliate referral click server-side when ?ref= is present
  useEffect(() => {
    if (!referralCode) return;
    fetch("/api/affiliate/track-click", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, refCode: referralCode }),
    }).catch(() => {});
  }, [productId, referralCode]);

  async function applyCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!isAuthenticated) {
      router.push(`/login?next=/product/${productSlug}`);
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    const res = await fetch("/api/checkout/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, couponCode }),
    });
    const d = await res.json();
    if (!res.ok) {
      setErrorMsg(d.error || "Invalid coupon code");
      return;
    }
    setQuote(d.pricing);
    setAppliedCoupon(d.pricing.couponCode);
    setStatusMsg(`Coupon ${d.pricing.couponCode} applied.`);
  }

  async function claimFreeLoggedIn() {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/checkout/claim-free", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      const d = await res.json();
      if (!res.ok) {
        setErrorMsg(d.error || "Could not unlock free drop");
        return;
      }
      router.push("/account/downloads");
      router.refresh();
    } catch {
      setErrorMsg("Network error unlocking free product.");
    } finally {
      setBusy(false);
    }
  }

  async function claimFreeGuestLead(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/store/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeSlug,
          productId,
          name: guestName,
          email: guestEmail,
          source: "FREE_PRODUCT",
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setErrorMsg(d.error || "Could not submit request");
        return;
      }
      setGuestUnlocked(true);
      setStatusMsg("Saved to creator vault! Sign in with this email or create an account to download anytime.");
    } catch {
      setErrorMsg("Network error submitting free drop.");
    } finally {
      setBusy(false);
    }
  }

  function loadRazorpayScript(): Promise<boolean> {
    return new Promise((resolve) => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }

  async function startRazorpayCheckout() {
    if (!isAuthenticated) {
      router.push(`/login?next=/product/${productSlug}`);
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const orderRes = await fetch("/api/checkout/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, couponCode: appliedCoupon }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        setErrorMsg(orderData.error || "Could not create checkout order");
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setErrorMsg("Failed to load Razorpay Checkout SDK. Check network connection.");
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: orderData.currency,
        name: "Vaultora",
        description: orderData.productTitle,
        order_id: orderData.razorpayOrderId,
        prefill: {
          name: orderData.buyerName,
          email: orderData.buyerEmail,
        },
        theme: { color: "#2563EB" },
        handler: async (resp: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch("/api/checkout/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              orderId: orderData.orderId,
              razorpay_order_id: resp.razorpay_order_id,
              razorpay_payment_id: resp.razorpay_payment_id,
              razorpay_signature: resp.razorpay_signature,
            }),
          });
          const verifyData = await verifyRes.json();
          if (!verifyRes.ok) {
            setErrorMsg(verifyData.error || "Payment verification failed");
            return;
          }
          if (verifyData.pending) {
            setStatusMsg(verifyData.message);
            return;
          }
          router.push("/account/downloads");
          router.refresh();
        },
        modal: {
          ondismiss: () => {
            setStatusMsg("Checkout cancelled before payment completion.");
          },
        },
      });

      rzp.on("payment.failed", () => {
        setErrorMsg("Payment failed inside Razorpay. You may retry safely.");
      });

      rzp.open();
    } catch {
      setErrorMsg("Network error initializing Razorpay checkout.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={`saas-panel border rounded-2xl p-6 space-y-5 sticky top-24 ${
        expressBuy ? "border-[#2563EB] ring-2 ring-[#2563EB]/30" : "border-[#1E293B]"
      }`}
    >
      {expressBuy && !alreadyPurchased && (
        <div className="text-xs font-semibold text-[#60A5FA] bg-[#2563EB]/15 border border-[#2563EB]/30 rounded-lg px-3 py-2 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          Express Checkout Ready
        </div>
      )}

      {isFree ? (
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30">
            <Gift className="w-3 h-3" />
            Free Creator Lead Magnet
          </span>
          <p className="text-3xl font-bold text-white pt-1">₹0 Free</p>
        </div>
      ) : (
        <div className="space-y-1">
          <p className="text-xs text-[#94A3B8]">Total Payable (incl. {taxRatePct}% GST)</p>
          <p className="text-3xl font-bold text-white">
            {formatCurrency(quote.totalPaise)}
          </p>
        </div>
      )}

      {/* Order Summary */}
      {!isFree && (
        <div className="bg-[#0B1220] border border-[#1E293B] rounded-xl p-4 space-y-2 text-xs">
          <div className="flex justify-between text-[#94A3B8]">
            <span>Product Price</span>
            <span className="text-white">{formatCurrency(quote.basePricePaise)}</span>
          </div>
          {quote.discountPaise > 0 && (
            <div className="flex justify-between text-[#22C55E]">
              <span>Coupon ({appliedCoupon})</span>
              <span>-{formatCurrency(quote.discountPaise)}</span>
            </div>
          )}
          <div className="flex justify-between text-[#94A3B8]">
            <span>GST ({taxRatePct}%)</span>
            <span className="text-white">{formatCurrency(quote.taxPaise)}</span>
          </div>
          <div className="flex justify-between font-semibold text-white pt-2 border-t border-[#1E293B] text-sm">
            <span>Final Amount</span>
            <span>{formatCurrency(quote.totalPaise)}</span>
          </div>
        </div>
      )}

      {/* Coupon Form */}
      {!isFree && (
        <form onSubmit={applyCoupon} className="flex gap-2">
          <div className="relative flex-1">
            <Tag className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-3" />
            <input
              type="text"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="Coupon code"
              className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-xs font-mono text-white"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 h-9 rounded-lg bg-[#0B1220] hover:bg-[#142136] border border-[#1E293B] text-xs font-semibold text-white cursor-pointer"
          >
            Apply
          </button>
        </form>
      )}

      {statusMsg && (
        <div className="p-3 rounded-lg bg-[#22C55E]/10 border border-[#22C55E]/30 text-xs text-[#22C55E]">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#EF4444]">
          {errorMsg}
        </div>
      )}

      {alreadyPurchased ? (
        <button
          type="button"
          onClick={() => router.push("/account/downloads")}
          className="btn-shimmer w-full h-11 rounded-xl bg-[#22C55E] text-[#070B14] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          Unlocked — Open My Downloads
        </button>
      ) : isFree ? (
        isAuthenticated ? (
          <button
            type="button"
            disabled={busy}
            onClick={claimFreeLoggedIn}
            className="btn-shimmer w-full h-11 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#070B14] font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <Gift className="w-4 h-4" />
            {busy ? "Unlocking Free Drop..." : "Unlock Free Drop Instantly"}
          </button>
        ) : guestUnlocked ? (
          <button
            type="button"
            onClick={() => router.push(`/signup?next=/product/${productSlug}`)}
            className="btn-shimmer w-full h-11 rounded-xl bg-[#2563EB] hover:bg-[#3B82F6] text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            Create Account to Download Now
          </button>
        ) : (
          <form onSubmit={claimFreeGuestLead} className="space-y-2.5">
            <input
              type="text"
              required
              minLength={2}
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Your name"
              className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-xs text-white"
            />
            <input
              type="email"
              required
              value={guestEmail}
              onChange={(e) => setGuestEmail(e.target.value)}
              placeholder="Email to receive free access"
              className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-xs text-white"
            />
            <button
              type="submit"
              disabled={busy}
              className="btn-shimmer w-full h-11 rounded-xl bg-[#22C55E] text-[#070B14] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Gift className="w-4 h-4" />
              {busy ? "Submitting..." : "Get Free Drop (₹0)"}
            </button>
            <button
              type="button"
              onClick={() => router.push(`/login?next=/product/${productSlug}`)}
              className="w-full text-center text-xs text-[#60A5FA] hover:underline pt-1 cursor-pointer"
            >
              Already have an account? Sign in to unlock
            </button>
          </form>
        )
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={startRazorpayCheckout}
          className="btn-shimmer w-full h-11 rounded-xl bg-[#2563EB] hover:bg-[#3B82F6] text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
        >
          <CreditCard className="w-4 h-4" />
          {busy
            ? "Preparing Checkout..."
            : isAuthenticated
              ? ctaLabel
              : "Sign In to Buy Now"}
        </button>
      )}

      <div className="space-y-1.5 text-[11px] text-[#94A3B8] pt-1">
        <p className="flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-[#60A5FA]" />
          {isFree
            ? "No card or Razorpay payment required for ₹0 drops"
            : "Razorpay supports UPI, Debit/Credit Cards, Netbanking & Wallets"}
        </p>
        <p className="flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#22C55E]" />
          Instant entitlement & signed private delivery upon verification
        </p>
      </div>
    </div>
  );
}
