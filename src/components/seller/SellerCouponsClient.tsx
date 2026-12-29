"use client";

import { useState } from "react";
import { Plus, Tag } from "lucide-react";

type CouponRow = {
  id: string;
  code: string;
  discountType: string;
  discountValue: number;
  usedCount: number;
  usageLimit: number | null;
  firstTimeCustomerOnly: boolean;
  isActive: boolean;
  product: { id: string; title: string } | null;
};

export function SellerCouponsClient({
  initialCoupons,
  products,
}: {
  initialCoupons: CouponRow[];
  products: { id: string; title: string }[];
}) {
  const [coupons, setCoupons] = useState(initialCoupons);
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENTAGE" | "FIXED">("PERCENTAGE");
  const [valueInput, setValueInput] = useState("20");
  const [productId, setProductId] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [firstTimeOnly, setFirstTimeOnly] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function createCoupon(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    const discountValue =
      discountType === "PERCENTAGE"
        ? Math.round(Number(valueInput) * 100)
        : Math.round(Number(valueInput) * 100);

    const res = await fetch("/api/seller/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        discountType,
        discountValue,
        productId: productId || null,
        usageLimit: usageLimit ? Number(usageLimit) : null,
        firstTimeCustomerOnly: firstTimeOnly,
      }),
    });
    const d = await res.json();
    if (!res.ok) setErr(d.error || "Failed to create coupon");
    else {
      setCoupons((prev) => [{ ...d.coupon, product: null }, ...prev]);
      setCode("");
    }
  }

  async function toggleCoupon(c: CouponRow) {
    const res = await fetch("/api/seller/coupons", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: c.id, isActive: !c.isActive }),
    });
    if (res.ok) {
      setCoupons((prev) =>
        prev.map((row) => (row.id === c.id ? { ...row, isActive: !row.isActive } : row))
      );
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <form
        onSubmit={createCoupon}
        className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-white font-semibold">
          <Tag className="w-4 h-4 text-[#60A5FA]" />
          <h2>Create Discount Coupon</h2>
        </div>

        {err && (
          <div className="p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
            {err}
          </div>
        )}

        <div className="grid sm:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="LAUNCH20"
            className="h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm font-mono text-white"
          />
          <select
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value as "PERCENTAGE" | "FIXED")}
            className="h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
          >
            <option value="PERCENTAGE">Percentage (%)</option>
            <option value="FIXED">Fixed Amount (₹)</option>
          </select>
          <input
            type="number"
            required
            min={1}
            value={valueInput}
            onChange={(e) => setValueInput(e.target.value)}
            placeholder={discountType === "PERCENTAGE" ? "20" : "200"}
            className="h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
          />
          <input
            type="number"
            min={1}
            value={usageLimit}
            onChange={(e) => setUsageLimit(e.target.value)}
            placeholder="Max uses (optional)"
            className="h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="h-9 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-xs text-white"
          >
            <option value="">All store products</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-2 text-xs text-[#94A3B8]">
            <input
              type="checkbox"
              checked={firstTimeOnly}
              onChange={(e) => setFirstTimeOnly(e.target.checked)}
              className="accent-[#2563EB]"
            />
            First-time customer offer only
          </label>

          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Coupon
          </button>
        </div>
      </form>

      <div className="space-y-2.5">
        {coupons.map((c) => (
          <div
            key={c.id}
            className="bg-[#101A2B] border border-[#1E293B] rounded-xl px-5 py-3.5 flex items-center justify-between gap-3"
          >
            <div>
              <p className="font-mono font-semibold text-white">{c.code}</p>
              <p className="text-xs text-[#94A3B8]">
                {c.discountType === "PERCENTAGE"
                  ? `${(c.discountValue / 100).toFixed(0)}% off`
                  : `₹${(c.discountValue / 100).toFixed(0)} off`}{" "}
                · Used {c.usedCount}
                {c.usageLimit ? ` / ${c.usageLimit}` : ""}
                {c.firstTimeCustomerOnly ? " · First-time buyers" : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={() => toggleCoupon(c)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                c.isActive
                  ? "bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/30"
                  : "bg-[#0B1220] text-[#94A3B8] border-[#1E293B]"
              }`}
            >
              {c.isActive ? "Active" : "Inactive"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
