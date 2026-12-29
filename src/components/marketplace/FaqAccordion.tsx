"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

const FAQS = [
  {
    q: "Do I need a second account to become a seller or affiliate?",
    a: "No. Every Vaultora account starts with Buyer capabilities. When you click Start Selling or Join Affiliate Program, Seller or Affiliate permissions are added to your exact same account while keeping your purchase history and downloads intact.",
  },
  {
    q: "How are digital product files protected against unauthorized sharing?",
    a: "Paid digital files are never placed in public folders. They live in private storage behind server-side entitlement checks and are served via short-lived, cryptographically signed download URLs with configurable download limits.",
  },
  {
    q: "Which payment methods are supported at checkout?",
    a: "Vaultora uses Razorpay Checkout exclusively for launch, supporting UPI, debit/credit cards, net banking, and approved wallets depending on merchant activation, with server-side signature and webhook verification.",
  },
  {
    q: "How do affiliate attribution and commissions work?",
    a: "Approved affiliates generate unique tracking links (?ref=code). Clicks and last-eligible conversions are verified server-side within the attribution window, held during the refund clearance period, and credited in an append-only financial ledger.",
  },
  {
    q: "How do sellers and affiliates withdraw their earnings?",
    a: "Earnings move from Pending to Available balance once the hold period clears. Users submit withdrawal requests from their wallet, which platform admins review and settle with verified payout references.",
  },
];

export function FaqAccordion() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="space-y-3">
      {FAQS.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div
            key={item.q}
            className="bg-[#101A2B] border border-[#1E293B] rounded-xl overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="w-full px-5 py-4 flex items-center justify-between text-left gap-4 cursor-pointer"
            >
              <span className="text-sm sm:text-base font-medium text-white">
                {item.q}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#94A3B8] shrink-0 transition-transform duration-150 ${
                  isOpen ? "rotate-180 text-[#60A5FA]" : ""
                }`}
              />
            </button>
            {isOpen && (
              <div className="px-5 pb-4 text-sm text-[#94A3B8] border-t border-[#1E293B]/60 pt-3">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
