"use client";

import { useState } from "react";
import { Copy, Plus } from "lucide-react";

type CouponRow = {
  id: string;
  code: string;
  discountValue: number;
  usedCount: number;
  product: { title: string; slug: string } | null;
};

export function AffiliateLinksClient({
  activeLinks,
  initialCoupons,
  affiliateCode,
  appUrl,
}: {
  activeLinks: { productId: string; title: string; slug: string; trackingCode: string }[];
  initialCoupons: CouponRow[];
  affiliateCode: string;
  appUrl: string;
}) {
  const [coupons, setCoupons] = useState(initialCoupons);
  const [productId, setProductId] = useState(activeLinks[0]?.productId || "");
  const [code, setCode] = useState("");
  const [discountPct, setDiscountPct] = useState("10");
  const [err, setErr] = useState<string | null>(null);

  async function createCoupon(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    const res = await fetch("/api/affiliate/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId,
        code,
        discountPct: Number(discountPct),
      }),
    });
    const d = await res.json();
    if (!res.ok) setErr(d.error || "Could not create affiliate coupon");
    else {
      setCoupons((prev) => [{ ...d.coupon, product: null }, ...prev]);
      setCode("");
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-6 space-y-3">
        <h2 className="text-base font-semibold text-white">Active Tracking URLs</h2>
        {activeLinks.length === 0 ? (
          <p className="text-sm text-[#94A3B8]">Enroll in products first to generate tracking links.</p>
        ) : (
          <div className="space-y-2.5">
            {activeLinks.map((l) => {
              const url = `${appUrl}/product/${l.slug}?ref=${affiliateCode}`;
              return (
                <div
                  key={l.productId}
                  className="bg-[#0B1220] border border-[#1E293B] rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-medium text-white">{l.title}</p>
                    <p className="text-xs font-mono text-[#60A5FA] break-all">{url}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(url)}
                    className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold inline-flex items-center gap-1.5 w-fit cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {activeLinks.length > 0 && (
        <form
          onSubmit={createCoupon}
          className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-white">
            Create Attributed Affiliate Coupon Code
          </h2>
          {err && (
            <div className="p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#EF4444]">
              {err}
            </div>
          )}
          <div className="grid sm:grid-cols-3 gap-3">
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            >
              {activeLinks.map((l) => (
                <option key={l.productId} value={l.productId}>
                  {l.title}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="PARTNER10"
              className="h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm font-mono text-white"
            />
            <input
              type="number"
              required
              min={5}
              max={30}
              value={discountPct}
              onChange={(e) => setDiscountPct(e.target.value)}
              placeholder="Discount %"
              className="h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Generate Partner Coupon
          </button>

          {coupons.length > 0 && (
            <div className="pt-3 border-t border-[#1E293B] space-y-2">
              {coupons.map((c) => (
                <div
                  key={c.id}
                  className="bg-[#0B1220] border border-[#1E293B] rounded-lg px-3.5 py-2.5 flex items-center justify-between text-xs"
                >
                  <span className="font-mono text-white font-semibold">{c.code}</span>
                  <span className="text-[#94A3B8]">
                    {(c.discountValue / 100).toFixed(0)}% off · {c.usedCount} redemptions
                  </span>
                </div>
              ))}
            </div>
          )}
        </form>
      )}
    </div>
  );
}
