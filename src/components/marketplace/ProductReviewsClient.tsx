"use client";

import { useState } from "react";
import { Flag, Star } from "lucide-react";
import { formatDateShort } from "@/lib/format";

type ReviewItem = {
  id: string;
  rating: number;
  title: string | null;
  body: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
  userName: string;
};

export function ProductReviewsClient({
  productId,
  initialReviews,
  canReview,
  isAuthenticated,
}: {
  productId: string;
  initialReviews: ReviewItem[];
  canReview: boolean;
  isAuthenticated: boolean;
}) {
  const [reviews, setReviews] = useState(initialReviews);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    const res = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, rating, title, body }),
    });
    const d = await res.json();
    if (!res.ok) setErr(d.error || "Failed to post review");
    else {
      setMsg("Verified review published.");
      setReviews((prev) => [
        {
          id: d.review.id,
          rating: d.review.rating,
          title: d.review.title,
          body: d.review.body,
          isVerifiedPurchase: true,
          createdAt: new Date().toISOString(),
          userName: "You",
        },
        ...prev.filter((r) => r.id !== d.review.id),
      ]);
      setTitle("");
      setBody("");
    }
  }

  async function reportReview(reviewId: string) {
    const reason = window.prompt("Why are you reporting this review?");
    if (!reason || reason.trim().length < 5) return;
    const res = await fetch("/api/reviews/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reviewId, reason }),
    });
    if (res.ok) {
      setMsg("Review reported for admin moderation.");
    }
  }

  return (
    <section className="space-y-5">
      <h2 className="text-xl font-bold text-white">
        Verified Customer Reviews ({reviews.length})
      </h2>

      {msg && (
        <div className="p-3 rounded-lg bg-[#22C55E]/10 border border-[#22C55E]/30 text-xs text-[#22C55E]">
          {msg}
        </div>
      )}
      {err && (
        <div className="p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#EF4444]">
          {err}
        </div>
      )}

      {canReview && (
        <form
          onSubmit={submitReview}
          className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-3"
        >
          <p className="text-sm font-semibold text-white">Write a Verified Purchase Review</p>
          <div className="flex items-center gap-3">
            <label className="text-xs text-[#94A3B8]">Rating:</label>
            <select
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="h-9 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-xs text-white"
            >
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} Star{n > 1 ? "s" : ""}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Review headline (optional)"
              className="flex-1 h-9 px-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-xs text-white"
            />
          </div>
          <textarea
            required
            rows={3}
            minLength={10}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Share how this product worked for you..."
            className="w-full p-3 rounded-lg bg-[#0B1220] border border-[#1E293B] text-sm text-white"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
          >
            Submit Review
          </button>
        </form>
      )}

      {reviews.length === 0 ? (
        <p className="text-sm text-[#94A3B8]">No reviews yet.</p>
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <div
              key={r.id}
              className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-white">{r.userName}</span>
                  {r.isVerifiedPurchase && (
                    <span className="text-[11px] px-2 py-0.5 rounded bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30">
                      Verified Purchase
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-[#F59E0B] flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 fill-current" />
                    {r.rating}.0
                  </span>
                  {isAuthenticated && (
                    <button
                      type="button"
                      onClick={() => reportReview(r.id)}
                      className="text-xs text-[#64748B] hover:text-[#EF4444] cursor-pointer"
                      aria-label="Report review"
                    >
                      <Flag className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              {r.title && <p className="text-sm font-medium text-white">{r.title}</p>}
              <p className="text-sm text-[#94A3B8]">{r.body}</p>
              <p className="text-[11px] text-[#64748B]">{formatDateShort(r.createdAt)}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
