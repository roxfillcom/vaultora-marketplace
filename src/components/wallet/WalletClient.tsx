"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowDownToLine, Info } from "lucide-react";
import { formatCurrency, formatDateTime } from "@/lib/format";

type LedgerEntryRow = {
  id: string;
  direction: string;
  amountPaise: number;
  balanceAfterPaise: number;
  referenceType: string;
  description: string;
  createdAt: string;
};

type WithdrawalRow = {
  id: string;
  amountPaise: number;
  payoutMethod: string;
  payoutDestinationMasked: string;
  status: string;
  rejectionReason: string | null;
  createdAt: string;
  externalReference: string | null;
};

export function WalletClient({
  scope,
  balances,
  minWithdrawalPaise,
  payoutScheduleText,
  entries,
  withdrawals,
}: {
  scope: "SELLER" | "AFFILIATE";
  balances: {
    totalEarningsPaise: number;
    pendingPaise: number;
    availablePaise: number;
    withdrawnPaise: number;
  };
  minWithdrawalPaise: number;
  payoutScheduleText: string;
  entries: LedgerEntryRow[];
  withdrawals: WithdrawalRow[];
}) {
  const router = useRouter();
  const [amountRupees, setAmountRupees] = useState(
    String(Math.max(Math.round(minWithdrawalPaise / 100), Math.floor(balances.availablePaise / 100)))
  );
  const [payoutMethod, setPayoutMethod] = useState<"UPI" | "BANK_TRANSFER">("UPI");
  const [destination, setDestination] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function submitWithdrawal(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const amountPaise = Math.round(Number(amountRupees) * 100);
      const res = await fetch("/api/wallet/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope,
          amountPaise,
          payoutMethod,
          payoutDestination: destination,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setErr(d.error || "Withdrawal failed");
        return;
      }
      setMsg("Withdrawal request submitted and funds reserved for admin verification.");
      setDestination("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Ledger Disclosure */}
      <div className="bg-[#0B1220] border border-[#1E293B] rounded-xl p-4 flex items-start gap-3 text-xs text-[#94A3B8]">
        <Info className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5" />
        <p>
          Internal ledger balances accurately reflect server-verified gross sales, fees, holds,
          and payouts. They represent internal platform accounting—not funds held inside a Razorpay wallet.
          Schedule: <strong className="text-white">{payoutScheduleText}</strong>.
        </p>
      </div>

      {/* Balance Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-4">
          <p className="text-xs text-[#94A3B8]">Total Net Earnings</p>
          <p className="text-2xl font-bold text-white mt-1">
            {formatCurrency(balances.totalEarningsPaise)}
          </p>
        </div>
        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-4">
          <p className="text-xs text-[#94A3B8]">Pending (Hold Window)</p>
          <p className="text-2xl font-bold text-[#F59E0B] mt-1">
            {formatCurrency(balances.pendingPaise)}
          </p>
        </div>
        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-4">
          <p className="text-xs text-[#94A3B8]">Available to Withdraw</p>
          <p className="text-2xl font-bold text-[#22C55E] mt-1">
            {formatCurrency(balances.availablePaise)}
          </p>
        </div>
        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-4">
          <p className="text-xs text-[#94A3B8]">Total Withdrawn</p>
          <p className="text-2xl font-bold text-white mt-1">
            {formatCurrency(balances.withdrawnPaise)}
          </p>
        </div>
      </div>

      {/* Withdrawal Form */}
      <form
        onSubmit={submitWithdrawal}
        className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-6 space-y-4 max-w-3xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <ArrowDownToLine className="w-4 h-4 text-[#60A5FA]" />
            Request Withdrawal
          </h2>
          <span className="text-xs text-[#94A3B8]">
            Min withdrawal: {formatCurrency(minWithdrawalPaise)}
          </span>
        </div>

        {msg && (
          <div className="p-3 rounded-lg bg-[#22C55E]/10 border border-[#22C55E]/30 text-xs text-[#22C55E]">
            {msg}
          </div>
        )}
        {err && (
          <div className="p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#EF4444] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{err}</span>
          </div>
        )}

        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">Amount (INR ₹)</label>
            <input
              type="number"
              required
              min={Math.round(minWithdrawalPaise / 100)}
              value={amountRupees}
              onChange={(e) => setAmountRupees(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">Payout Method</label>
            <select
              value={payoutMethod}
              onChange={(e) => setPayoutMethod(e.target.value as "UPI" | "BANK_TRANSFER")}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            >
              <option value="UPI">UPI ID</option>
              <option value="BANK_TRANSFER">Bank Transfer (IMPS/NEFT)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">
              {payoutMethod === "UPI" ? "UPI VPA" : "Account & IFSC"}
            </label>
            <input
              type="text"
              required
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder={payoutMethod === "UPI" ? "name@okaxis" : "ACCT123456 / HDFC0001"}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={busy || balances.availablePaise < minWithdrawalPaise}
          className="px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
        >
          {busy ? "Submitting..." : "Submit Withdrawal Request"}
        </button>
      </form>

      {/* Withdrawal History & Ledger Entries */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-3">
          <h2 className="text-base font-semibold text-white">Withdrawal Requests</h2>
          {withdrawals.length === 0 ? (
            <p className="text-sm text-[#94A3B8]">No withdrawal requests submitted yet.</p>
          ) : (
            <div className="divide-y divide-[#1E293B]">
              {withdrawals.map((w) => (
                <div key={w.id} className="py-3 text-sm space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">
                      {formatCurrency(w.amountPaise)} · {w.payoutMethod}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded bg-[#0B1220] border border-[#1E293B] text-[#60A5FA]">
                      {w.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#94A3B8]">
                    {w.payoutDestinationMasked} · {formatDateTime(w.createdAt)}
                  </p>
                  {w.externalReference && (
                    <p className="text-xs text-[#22C55E] font-mono">
                      Settlement Ref: {w.externalReference}
                    </p>
                  )}
                  {w.rejectionReason && (
                    <p className="text-xs text-[#EF4444]">Reason: {w.rejectionReason}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-3">
          <h2 className="text-base font-semibold text-white">Append-Only Ledger History</h2>
          {entries.length === 0 ? (
            <p className="text-sm text-[#94A3B8]">No ledger entries recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#1E293B]">
              {entries.map((e) => (
                <div key={e.id} className="py-2.5 flex items-center justify-between text-xs gap-3">
                  <div>
                    <p className="text-sm text-white font-medium">{e.description}</p>
                    <p className="text-[#94A3B8]">
                      {e.referenceType} · {formatDateTime(e.createdAt)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`font-semibold text-sm ${
                        e.direction === "CREDIT" ? "text-[#22C55E]" : "text-[#F59E0B]"
                      }`}
                    >
                      {e.direction === "CREDIT" ? "+" : "-"}
                      {formatCurrency(e.amountPaise)}
                    </p>
                    <p className="text-[#64748B]">Bal: {formatCurrency(e.balanceAfterPaise)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
