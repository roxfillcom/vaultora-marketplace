"use client";

import { useState } from "react";
import { MessageSquarePlus, Send } from "lucide-react";

type Ticket = {
  id: string;
  ticketNumber: string;
  category: string;
  subject: string;
  status: string;
  createdAt: string;
  messages: {
    id: string;
    isAdminReply: boolean;
    message: string;
    createdAt: string;
    sender: { name: string };
  }[];
};

export function SupportClient({
  initialTickets,
  defaultOrderId,
}: {
  initialTickets: Ticket[];
  defaultOrderId?: string;
}) {
  const [tickets, setTickets] = useState(initialTickets);
  const [category, setCategory] = useState("ORDER_PAYMENT");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [replyMap, setReplyMap] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function createTicket(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/support/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          subject,
          message,
          orderId: defaultOrderId || null,
        }),
      });
      const d = await res.json();
      if (!res.ok) setErr(d.error || "Could not create ticket");
      else {
        setTickets((prev) => [d.ticket, ...prev]);
        setSubject("");
        setMessage("");
      }
    } finally {
      setBusy(false);
    }
  }

  async function sendReply(ticketId: string) {
    const text = replyMap[ticketId]?.trim();
    if (!text) return;
    const res = await fetch(`/api/support/tickets/${ticketId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text }),
    });
    const d = await res.json();
    if (res.ok) {
      setTickets((prev) =>
        prev.map((t) =>
          t.id === ticketId
            ? { ...t, messages: [...t.messages, d.message] }
            : t
        )
      );
      setReplyMap((prev) => ({ ...prev, [ticketId]: "" }));
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <form
        onSubmit={createTicket}
        className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-white font-semibold">
          <MessageSquarePlus className="w-5 h-5 text-[#60A5FA]" />
          <h2>Create Support Ticket</h2>
        </div>

        {err && (
          <div className="p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
            {err}
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1.5">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            >
              <option value="ORDER_PAYMENT">Order & Payment</option>
              <option value="DOWNLOAD_ACCESS">Download Access</option>
              <option value="SELLER_STORE">Seller Store</option>
              <option value="AFFILIATE">Affiliate Program</option>
              <option value="PAYOUT">Withdrawals & Payouts</option>
              <option value="SECURITY">Security Alert</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1.5">Subject</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Brief summary of your issue"
              className="w-full h-10 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
            />
          </div>
        </div>

        <textarea
          required
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Describe your request clearly..."
          className="w-full p-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
        />

        <button
          type="submit"
          disabled={busy}
          className="px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
        >
          {busy ? "Submitting..." : "Submit Support Ticket"}
        </button>
      </form>

      <div className="space-y-4">
        {tickets.map((t) => (
          <div
            key={t.id}
            className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-base font-semibold text-white">{t.subject}</p>
                <p className="text-xs text-[#94A3B8]">
                  <span className="font-mono text-[#60A5FA]">{t.ticketNumber}</span> ·{" "}
                  {t.category}
                </p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded bg-[#0B1220] border border-[#1E293B] text-[#60A5FA]">
                {t.status}
              </span>
            </div>

            <div className="space-y-2 border-t border-[#1E293B] pt-3">
              {t.messages.map((m) => (
                <div
                  key={m.id}
                  className={`p-3 rounded-lg text-sm ${
                    m.isAdminReply
                      ? "bg-[#2563EB]/10 border border-[#2563EB]/30"
                      : "bg-[#0B1220] border border-[#1E293B]"
                  }`}
                >
                  <p className="text-xs font-semibold text-[#60A5FA] mb-1">
                    {m.isAdminReply ? `${m.sender.name} (Vaultora Support)` : m.sender.name}
                  </p>
                  <p className="text-white/90">{m.message}</p>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={replyMap[t.id] || ""}
                onChange={(e) =>
                  setReplyMap((prev) => ({ ...prev, [t.id]: e.target.value }))
                }
                placeholder="Write a reply..."
                className="flex-1 h-9 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
              />
              <button
                type="button"
                onClick={() => sendReply(t.id)}
                className="px-3.5 h-9 rounded-lg bg-[#2563EB] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Reply
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
