"use client";

import { useState } from "react";
import { Check, Copy, Link2, LogOut } from "lucide-react";
import { formatCurrency } from "@/lib/format";

type OfferProduct = {
  id: string;
  title: string;
  slug: string;
  storeName: string;
  pricePaise: number;
  commissionBps: number;
  autoApprove: boolean;
  isOwnProduct: boolean;
  enrolledStatus: string | null;
  applicationStatus: string | null;
};

export function AffiliateProductsClient({
  offers,
  affiliateCode,
  appUrl,
}: {
  offers: OfferProduct[];
  affiliateCode: string;
  appUrl: string;
}) {
  const [items, setItems] = useState(offers);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function joinProduct(productId: string) {
    setErr(null);
    const res = await fetch("/api/affiliate/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId }),
    });
    const d = await res.json();
    if (!res.ok) {
      setErr(d.error || "Could not join");
      return;
    }
    setItems((prev) =>
      prev.map((item) =>
        item.id === productId
          ? {
              ...item,
              enrolledStatus: d.status === "ENROLLED" ? "ACTIVE" : item.enrolledStatus,
              applicationStatus: d.status === "APPLIED" ? "PENDING" : item.applicationStatus,
            }
          : item
      )
    );
  }

  async function leaveProduct(productId: string) {
    const res = await fetch("/api/affiliate/products", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId }),
    });
    if (res.ok) {
      setItems((prev) =>
        prev.map((item) =>
          item.id === productId ? { ...item, enrolledStatus: "LEFT" } : item
        )
      );
    }
  }

  function copyLink(productSlug: string, productId: string) {
    const url = `${appUrl}/product/${productSlug}?ref=${encodeURIComponent(affiliateCode)}`;
    navigator.clipboard.writeText(url);
    setCopiedId(productId);
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <div className="space-y-4">
      {err && (
        <div className="p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
          {err}
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        {items.map((item) => {
          const est = Math.round((item.pricePaise * item.commissionBps) / 10000);
          const active = item.enrolledStatus === "ACTIVE";
          const linkUrl = `${appUrl}/product/${item.slug}?ref=${affiliateCode}`;
          return (
            <div
              key={item.id}
              className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-[#94A3B8]">{item.storeName}</p>
                  <h3 className="text-base font-semibold text-white">{item.title}</h3>
                </div>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30">
                  {(item.commissionBps / 100).toFixed(0)}%
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                <span>Price: {formatCurrency(item.pricePaise)}</span>
                <span className="text-[#22C55E] font-medium">Est. {formatCurrency(est)} / sale</span>
                <span>{item.autoApprove ? "Auto-approved" : "Approval required"}</span>
              </div>

              {item.isOwnProduct ? (
                <p className="text-xs text-[#64748B]">Your own store product (self-promotion blocked)</p>
              ) : active ? (
                <div className="space-y-2 pt-2 border-t border-[#1E293B]">
                  <div className="flex items-center gap-2 bg-[#0B1220] border border-[#1E293B] rounded-lg px-3 py-2 text-xs font-mono text-[#60A5FA] overflow-x-auto">
                    <Link2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{linkUrl}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => copyLink(item.slug, item.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedId === item.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedId === item.id ? "Copied" : "Copy Tracking Link"}
                    </button>
                    <button
                      type="button"
                      onClick={() => leaveProduct(item.id)}
                      className="text-xs text-[#94A3B8] hover:text-[#EF4444] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Leave
                    </button>
                  </div>
                </div>
              ) : item.applicationStatus === "PENDING" ? (
                <p className="text-xs text-[#F59E0B]">Application pending review</p>
              ) : (
                <button
                  type="button"
                  onClick={() => joinProduct(item.id)}
                  className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] text-white text-xs font-semibold cursor-pointer"
                >
                  {item.autoApprove ? "Join Program & Get Link" : "Apply to Promote"}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
