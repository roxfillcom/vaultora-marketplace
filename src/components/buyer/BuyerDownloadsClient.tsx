"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Download, ShieldCheck } from "lucide-react";
import { formatBytes, formatDateShort } from "@/lib/format";

type DownloadEntitlementItem = {
  id: string;
  downloadCount: number;
  maxDownloads: number;
  revokedAt: string | null;
  orderNumber: string;
  paidAt: string | null;
  productTitle: string;
  productSlug: string;
  storeName: string;
  coverUrl: string;
  files: {
    id: string;
    originalFilename: string;
    fileSizeBytes: number;
    detectedExtension: string;
    sha256Checksum: string;
  }[];
};

export function BuyerDownloadsClient({
  items,
}: {
  items: DownloadEntitlementItem[];
}) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function triggerDownload(downloadId: string, fileId: string) {
    setBusyKey(`${downloadId}:${fileId}`);
    setError(null);
    try {
      const res = await fetch("/api/downloads/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ downloadId, fileId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Download authorization failed");
        return;
      }
      window.location.assign(data.downloadUrl);
    } catch {
      setError("Network error requesting signed download link");
    } finally {
      setBusyKey(null);
    }
  }

  if (items.length === 0) {
    return (
      <div className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-8 text-center space-y-3">
        <p className="text-sm text-[#94A3B8]">
          No unlocked digital downloads yet. Purchased items appear here once payment is verified.
        </p>
        <Link
          href="/explore"
          className="inline-block px-5 py-2.5 rounded-lg bg-[#2563EB] text-white text-sm font-semibold"
        >
          Explore Digital Products
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {items.map((item) => {
        const exhausted = item.downloadCount >= item.maxDownloads || Boolean(item.revokedAt);
        return (
          <div
            key={item.id}
            className="bg-[#101A2B] border border-[#1E293B] rounded-xl p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Image
                  src={item.coverUrl}
                  alt={item.productTitle}
                  width={68}
                  height={51}
                  className="w-17 h-13 rounded-lg object-cover border border-[#1E293B]"
                />
                <div>
                  <Link
                    href={`/product/${item.productSlug}`}
                    className="text-base font-semibold text-white hover:text-[#60A5FA]"
                  >
                    {item.productTitle}
                  </Link>
                  <p className="text-xs text-[#94A3B8]">
                    {item.storeName} · Order {item.orderNumber} ·{" "}
                    {item.paidAt ? formatDateShort(item.paidAt) : "Paid"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Entitlement Verified
                </span>
                <span className="px-2.5 py-1 rounded-md bg-[#0B1220] border border-[#1E293B] text-[#94A3B8]">
                  {item.downloadCount} / {item.maxDownloads} used
                </span>
              </div>
            </div>

            <div className="space-y-2 border-t border-[#1E293B] pt-3">
              {item.files.map((f) => {
                const key = `${item.id}:${f.id}`;
                return (
                  <div
                    key={f.id}
                    className="bg-[#0B1220] border border-[#1E293B] rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-sm font-medium text-white truncate">
                        {f.originalFilename}
                      </p>
                      <p className="text-[11px] font-mono text-[#64748B] truncate">
                        {f.detectedExtension.toUpperCase()} · {formatBytes(f.fileSizeBytes)} · SHA256: {f.sha256Checksum.slice(0, 16)}…
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={exhausted || busyKey === key}
                      onClick={() => triggerDownload(item.id, f.id)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {busyKey === key
                        ? "Signing..."
                        : exhausted
                          ? "Limit Reached"
                          : "Download File"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
